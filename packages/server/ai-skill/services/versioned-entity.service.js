'use strict';

/**
 * The versioned-entity lifecycle, once.
 *
 * Skills and expertises are two documents with the same versioning contract:
 * major/minor numbering, DRAFT as the only mutable status, one ACTIVE version at
 * a time pointed at by `activeVersion`, the previous one archived on
 * publication. Both services used to implement that state machine in full —
 * `createMinorVersion` was identical to the character between them — so every
 * versioning fix had to be applied twice, and this PR already had to port two
 * of them (schema copy on version creation, minor-version activation modal).
 *
 * `version-helpers.js` factored the READ primitives (findVersion, maxMinorFor,
 * assertDraft…). This factors the WRITE operations, which carry the actual
 * logic. What genuinely differs per entity is passed in:
 *
 *   - `contentFields`: which fields a new version inherits from its source.
 *     Everything else (numbering, status, the blank changelog and release
 *     notes, timestamps) is lifecycle and lives here.
 *   - `activationGate`: extra publication checks. Skills validate their
 *     input/output schemas and template coherence; expertises have none.
 *
 * What stays in each service is what is genuinely its own: listing, document
 * creation and patching, and per-entity extras (expertise facets and activation
 * impact, skill schema defaults).
 */

const createError = require('http-errors');
const ERROR_CODES = require('../../constant/error-codes.js');
const { SkillStatuses, Audiences } = require('../constant/skill-constants.js');
const {
  findVersion,
  findActiveVersion,
  maxMajor,
  maxMinorFor,
  assertDraft,
  laterThan,
  openDraftOf,
  versionLabel,
} = require('./version-helpers.js');
const {
  createDraftWriter,
  plain,
  readAtOf,
  saveIfUnchanged,
} = require('./versioned-draft.js');
const { assertReleaseTexts } = require('./release-texts.js');
const { setAudience, setArchived } = require('./audience-history.js');
const { checkedPitch, assertPitchToOpen } = require('./item-pitch.js');
const { catalogChanged } = require('./catalog-events.js');

/**
 * @param {Object} options
 * @param {import('mongoose').Model} options.model
 * @param {string} options.entityLabel Capitalised, for 404 messages ("Skill")
 * @param {string} options.entityNoun Lowercase, for prose ("skill")
 * @param {string} options.idField Business key field ("skillId")
 * @param {Array<{name: string, default: Function, deep?: boolean}>} options.contentFields
 * @param {(version: Object, doc: Object) => (void|Promise<void>)} [options.activationGate]
 *   Throws (or rejects) to refuse publication; receives the version and the
 *   document it belongs to
 */
function createVersionedEntityService({
  model,
  entityLabel,
  entityNoun,
  idField,
  contentFields,
  activationGate,
}) {
  async function getDoc(id) {
    const doc = await model.findOne({ [idField]: id });
    if (!doc) throw createError(404, `${entityLabel} "${id}" not found`);
    return doc;
  }

  /**
   * A version with every content field at its empty value. Derived from
   * `contentFields`, so adding a field to the model and to that list is enough
   * for the blank seed, all three copy paths and their tests to follow.
   */
  function blankVersionContent() {
    const out = {};
    for (const field of contentFields) out[field.name] = field.default();
    return out;
  }

  /**
   * Copy the content of an existing version. `deep: true` fields are structurally
   * cloned so the new version never shares a reference with its source; a
   * missing or null value falls back to the field's empty value.
   */
  function cloneVersionContent(source) {
    if (!source) return blankVersionContent();
    const out = {};
    for (const field of contentFields) {
      const value = source[field.name];
      if (value === undefined || value === null) {
        out[field.name] = field.default();
      } else if (field.deep) {
        out[field.name] = JSON.parse(JSON.stringify(value));
      } else {
        out[field.name] = value;
      }
    }
    return out;
  }

  // Content fields plus the two release-note fields, which are metadata but are
  // edited in the same form as the content.
  const PATCHABLE_VERSION_FIELDS = [
    ...contentFields.map((f) => f.name),
    'changelog',
    'releaseNotes',
  ];

  // A minor draft on top of the active version. Its changelog and release
  // notes start empty, as a major's: every publication requires both (ADR
  // 0031).
  function minorDraftOf(doc, active, userId) {
    const now = new Date();
    return {
      versionMajor: active.versionMajor,
      versionMinor: maxMinorFor(doc, active.versionMajor) + 1,
      status: 'DRAFT',
      ...cloneVersionContent(active),
      changelog: '',
      releaseNotes: '',
      createdBy: userId,
      createdAt: now,
      updatedBy: userId,
      updatedAt: now,
    };
  }

  // A major draft seeded from `seed`, or blank. Its changelog and release
  // notes are left empty on purpose: the activation gate requires the author
  // to write both before a major can be published.
  function majorDraftOf(doc, seed, userId) {
    const now = new Date();
    return {
      versionMajor: maxMajor(doc) + 1,
      versionMinor: 0,
      status: 'DRAFT',
      ...cloneVersionContent(seed),
      changelog: '',
      releaseNotes: '',
      createdBy: userId,
      createdAt: now,
      updatedBy: userId,
      updatedAt: now,
    };
  }

  /**
   * New minor draft on top of the currently active version. Refuses when there
   * is no active version: a minor release is by definition a correction of
   * something already published.
   */
  async function createMinorVersion(id, userId) {
    const doc = await getDoc(id);
    const active = findActiveVersion(doc);
    if (!active) {
      throw createError(
        400,
        `Cannot create a minor version: no active version on this ${entityNoun}`
      );
    }
    doc.versions.push(minorDraftOf(doc, active, userId));
    await doc.save();
    return doc;
  }

  /**
   * New major draft, seeded from `source` (the "Duplicate" flow) or from the
   * currently active version, falling back to a blank version.
   */
  async function createMajorVersion(id, { source, userId } = {}) {
    const doc = await getDoc(id);
    doc.versions.push(
      majorDraftOf(doc, source || findActiveVersion(doc), userId)
    );
    await doc.save();
    return doc;
  }

  /**
   * A draft version as an import brings it (ADR 0018): its number and content
   * as given, for a document created with it rather than with a blank 1.0.
   */
  function importedDraft(version, userId) {
    const now = new Date();
    return {
      versionMajor: version.versionMajor,
      versionMinor: version.versionMinor,
      status: 'DRAFT',
      ...cloneVersionContent(version),
      changelog: version.changelog || '',
      releaseNotes: version.releaseNotes || '',
      createdBy: userId,
      createdAt: now,
      updatedBy: userId,
      updatedAt: now,
    };
  }

  /**
   * A version published before the active one on the instance a skills
   * export comes from (ADR 0031): archived here, dated by the import, its
   * author by name.
   */
  function importedPast(version, now = new Date()) {
    return {
      versionMajor: version.versionMajor,
      versionMinor: version.versionMinor,
      status: SkillStatuses.ARCHIVED,
      ...cloneVersionContent(version),
      changelog: version.changelog || '',
      releaseNotes: version.releaseNotes || '',
      ...(version.authorName && { authorName: version.authorName }),
      createdAt: now,
      updatedAt: now,
      activatedAt: now,
    };
  }

  // Why a draft cannot be written at `wanted` on the document, as read: it is
  // archived, a draft is open, which an import does not overwrite, or the
  // number is not ahead of the active version, or exists already.
  function assertDraftAt(doc, id, wanted) {
    const params = { id, version: versionLabel(wanted) };
    if (doc.status === SkillStatuses.ARCHIVED) {
      throw createError(409, ERROR_CODES.SKILLS_IMPORT_ARCHIVED, params);
    }
    if (openDraftOf(doc)) {
      throw createError(409, ERROR_CODES.SKILLS_IMPORT_DRAFT_OPEN, params);
    }
    const { versionMajor: major, versionMinor: minor } = wanted;
    const active = findActiveVersion(doc);
    const ahead =
      !active ||
      major > active.versionMajor ||
      (major === active.versionMajor && minor > active.versionMinor);
    if (!ahead || findVersion(doc, major, minor)) {
      throw createError(
        409,
        ERROR_CODES.SKILLS_IMPORT_VERSION_NOT_AHEAD,
        params
      );
    }
  }

  /**
   * New draft at a number given rather than the next one: an imported version
   * keeps the number it has on the instance it comes from (ADR 0018). Only
   * ahead of the active version, and never beside an open draft, which an
   * import does not overwrite. Written, as an assistant's draft is
   * (versioned-draft.js), on the condition that the versions did not change
   * since they were read: of two drafts started at once, one is written.
   *
   * @throws {HttpError} 404, 400 when the model refuses the version, or 409
   *   with an ERROR_CODES `SKILLS_IMPORT_*`
   */
  async function createVersionAt(
    id,
    { major, minor },
    content,
    userId,
    { pastVersions = [] } = {}
  ) {
    const wanted = { versionMajor: major, versionMinor: minor };
    const doc = await getDoc(id);
    assertDraftAt(doc, id, wanted);
    const read = (doc.versions || []).length;
    // The past versions it lacks, archived, before the draft (ADR 0031): one
    // it holds is left as it is.
    const now = new Date();
    pastVersions
      .filter((past) => !findVersion(doc, past.versionMajor, past.versionMinor))
      .forEach((past) => doc.versions.push(importedPast(past, now)));
    // Validated first, as a save would be: the model refuses what it
    // refuses, and derives what it derives (an expertise's sections), which
    // a conditioned update does not run.
    doc.versions.push(importedDraft({ ...content, ...wanted }, userId));
    await doc.validate();
    const written = await model.findOneAndUpdate(
      {
        [idField]: id,
        status: { $ne: SkillStatuses.ARCHIVED },
        versions: { $size: read },
      },
      { $push: { versions: { $each: doc.versions.slice(read).map(plain) } } },
      { new: true }
    );
    if (written) return written;
    // Another write came first: why it leaves no room, when it says.
    assertDraftAt(await getDoc(id), id, wanted);
    throw createError(409, ERROR_CODES.SKILLS_IMPORT_CHANGED, {
      id,
      version: versionLabel(wanted),
    });
  }

  /**
   * A person's change to a draft: `patch.updatedAt`, when given, is the
   * update date of the draft the screen read (readAtOf).
   */
  async function updateVersion(id, { major, minor }, patch, userId) {
    const doc = await getDoc(id);
    const version = findVersion(doc, major, minor);
    assertDraft(version);
    const readAt = readAtOf(version, patch.updatedAt);
    for (const key of PATCHABLE_VERSION_FIELDS) {
      if (patch[key] !== undefined) version[key] = patch[key];
    }
    version.updatedBy = userId;
    version.updatedAt = laterThan(readAt);
    await saveIfUnchanged(doc, version, readAt);
    return doc;
  }

  // The assistant's way to a draft (ADR 0014), one open at a time, each
  // write conditioned on what it read: versioned-draft.js.
  const drafts = createDraftWriter({
    model,
    idField,
    entityNoun,
    getDoc,
    minorDraftOf,
    majorDraftOf,
    patchable: PATCHABLE_VERSION_FIELDS,
  });
  /**
   * Adds the retex a draft addresses to it (ADR 0021), in one write on the
   * version while it is a draft, so that two proposals citing at once both
   * count, and a draft published meanwhile takes no citation. Checked by the
   * caller: only the writing tools of MCP cite, never a version update.
   *
   * @returns {Promise<string[]>} the retex the draft cites now
   * @throws {HttpError} 404 or 409 when the version is no draft
   */
  async function citeRetex(id, { major, minor }, retexIds, userId) {
    const written = await model.findOneAndUpdate(
      {
        [idField]: id,
        versions: {
          $elemMatch: {
            versionMajor: major,
            versionMinor: minor,
            status: SkillStatuses.DRAFT,
          },
        },
      },
      {
        $addToSet: {
          'versions.$.retexIds': { $each: retexIds.map(String) },
        },
        $set: {
          'versions.$.updatedBy': userId,
          'versions.$.updatedAt': new Date(),
        },
      },
      { new: true }
    );
    // Why nothing was written: no such item, version, or draft.
    if (!written) assertDraft(findVersion(await getDoc(id), major, minor));
    return findVersion(written, major, minor).retexIds;
  }

  async function deleteVersion(id, { major, minor }) {
    const doc = await getDoc(id);
    const version = findVersion(doc, major, minor);
    assertDraft(version); // 404 if missing, 409 if not DRAFT
    doc.versions = doc.versions.filter(
      (v) => !(v.versionMajor === major && v.versionMinor === minor)
    );
    await doc.save();
    return doc;
  }

  /**
   * What a publication checks before it writes, at no cost: the version is
   * a draft, as the screen read it (readAtOf), passes the entity's own gate,
   * and has its changelog and release note, minor or major (ADR 0031). Read
   * before the publication guard replays anything (ADR 0019), on a document
   * already read, stored or plain.
   *
   * @returns {Promise<{ version: Object, readAt: Date|null }>}
   */
  async function checkPublishable(doc, { major, minor }, payload = {}) {
    const version = findVersion(doc, major, minor);
    if (!version) throw createError(404, `Version ${major}.${minor} not found`);
    if (version.status !== 'DRAFT') {
      throw createError(409, 'Only DRAFT versions can be activated');
    }
    const readAt = readAtOf(version, payload.updatedAt);

    if (activationGate) await activationGate(version, doc);

    // Every publication, minor or major, says what changes and why (ADR
    // 0031): the texts given, or the draft's own.
    assertReleaseTexts({
      changelog: payload.changelog || version.changelog,
      releaseNotes: payload.releaseNotes || version.releaseNotes,
    });
    // Opened with it, the item needs its pitch: the one given, or its own
    // (ADR 0031).
    const pitch =
      payload.pitch === undefined ? doc.pitch : checkedPitch(payload.pitch);
    if (payload.openToAll === true) {
      assertPitchToOpen({ audience: doc.audience, pitch }, Audiences.ALL);
    }
    return { version, readAt, pitch };
  }

  /**
   * Publish a DRAFT: run the entity's own gate, require its changelog and
   * release note, archive the version it replaces, and move the
   * `activeVersion` pointer. `payload.openToAll` opens the item to every company in the same
   * write (ADR 0013), so a publication never stands half done.
   * `payload.updatedAt`, when given, is the update date of the draft the
   * screen read: a draft written since is not published unread (readAtOf).
   * `payload.keepOnCopy`, on a copy, keeps the item on the copy in the same
   * write (ADR 0019), followed yet or not: the next follow leaves the
   * version published here as it is. `payload.guardRecord`, the decision
   * taken after the publication guard, is kept with the version in the same
   * write too.
   */
  async function activateVersion(id, { major, minor }, payload = {}, userId) {
    const doc = await getDoc(id);
    const { version, readAt, pitch } = await checkPublishable(
      doc,
      { major, minor },
      payload
    );
    if (payload.pitch !== undefined) doc.pitch = pitch;
    if (payload.changelog) version.changelog = payload.changelog;
    if (payload.releaseNotes) version.releaseNotes = payload.releaseNotes;

    const previousActive = findActiveVersion(doc);
    if (previousActive && previousActive !== version) {
      previousActive.status = 'ARCHIVED';
    }

    const now = new Date();
    version.status = 'ACTIVE';
    version.activatedAt = now;
    if (payload.guardRecord) {
      version.guardHistory = [
        ...(version.guardHistory || []),
        payload.guardRecord,
      ];
    }
    version.updatedBy = userId;
    version.updatedAt = laterThan(readAt);
    doc.activeVersion = {
      major: version.versionMajor,
      minor: version.versionMinor,
    };
    // An archived item published again is back for whoever reads it, its
    // return kept in its history (ADR 0031).
    setArchived(doc, false, userId, now);
    // Opened in the same write, its opening dated with the publication.
    if (payload.openToAll === true)
      setAudience(doc, Audiences.ALL, userId, now);
    if (payload.keepOnCopy === true) {
      doc.keptOnCopy = true;
      doc.keptOnCopyAt = now;
      doc._keptOnCopyBy = userId;
    }
    await saveIfUnchanged(doc, version, readAt);
    // A new version for whoever reads it (ADR 0034).
    catalogChanged();
    return doc;
  }

  // `before`, given the item as read, may refuse or record on it what the
  // archive does, saved with it.
  async function archive(id, before, userId) {
    const doc = await getDoc(id);
    if (before) before(doc);
    // Withdrawn from every company that read it, and kept in its history
    // (ADR 0031); archived again, it stays dated by its first archiving.
    setArchived(doc, true, userId);
    await doc.save();
    catalogChanged();
    return doc;
  }

  return {
    getDoc,
    blankVersionContent,
    cloneVersionContent,
    createMinorVersion,
    createMajorVersion,
    openOrStartDraft: drafts.openOrStartDraft,
    writeDraftIfUnchanged: drafts.writeDraftIfUnchanged,
    createVersionAt,
    importedDraft,
    importedPast,
    updateVersion,
    citeRetex,
    deleteVersion,
    checkPublishable,
    activateVersion,
    archive,
    PATCHABLE_VERSION_FIELDS,
  };
}

module.exports = { createVersionedEntityService };
