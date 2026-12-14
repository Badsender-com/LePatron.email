'use strict';

/**
 * The import of a skills export (ADR 0018): what a file would do here, item
 * by item, and the chosen items written, with the versions published before
 * them that this instance lacks, archived (ADR 0031). An item new here
 * arrives published, as it is where it comes from; an update, and a new item
 * that cannot be published here yet, arrive as a draft (ADR 0039). The file
 * is the one skills-export.service.js writes, read by
 * skills-export.format.js.
 */

const { isDeepStrictEqual } = require('util');
const {
  SkillStatuses,
  SkillNatures,
  Audiences,
  isReservedSkillId,
} = require('../constant/skill-constants.js');
const {
  compareVersions,
  findActiveVersion,
  findVersion,
  openDraftOf,
  versionLabel,
} = require('./version-helpers.js');
const { hasSchema } = require('../schemas');
const skillService = require('./skill.service.js');
const expertiseService = require('./expertise.service.js');
const { readSkillsExport } = require('./skills-export.format.js');
const { ENTITIES, contentOf } = require('./skills-export.service.js');
const { stored, pastVersionsToImport } = require('./published-history.js');
const { manifestsUsing, describeFeature } = require('./feature-use.js');
const ERROR_CODES = require('../../constant/error-codes.js');

// Whatever order the keys of an embedded object come in.
const sameContent = (a, b, contentFields) =>
  isDeepStrictEqual(contentOf(a, contentFields), contentOf(b, contentFields));

const KINDS = ['expertise', 'skill'];
const listOf = (kind) => (kind === 'skill' ? 'skills' : 'expertises');
const labelOf = ({ major, minor }) =>
  versionLabel({ versionMajor: major, versionMinor: minor });

// -1, 0 or 1 as the file's version stands to a version of this instance.
const compare = ({ major, minor }, version) =>
  compareVersions({ versionMajor: major, versionMinor: minor }, version);

// A version stored before natures were versioned has none: a feature one.
const natureOf = (version) => version.nature || SkillNatures.FEATURE;

// The schemas a skill's version names that this instance's code lacks: the
// version arrives as a draft, which may name them, and is published once the
// code that holds them ships (ADR 0039).
function missingSchemasOf(kind, item) {
  if (kind !== 'skill') return [];
  const { inputSchemaId, outputSchemaId } = item.version;
  return [inputSchemaId, outputSchemaId].filter((id) => id && !hasSchema(id));
}

// What keeps a new item from being published as it arrives: it is then
// written as a draft (ADR 0039).
const KEEPS_DRAFT = [
  'missing_schema',
  'missing_expertises',
  'draft_expertises',
  'guard_required',
  'not_publishable',
];
const keepsDraft = (warnings) =>
  warnings.some(({ code }) => KEEPS_DRAFT.includes(code));

// The item as this instance would hold it once written, a draft at the
// file's number: what the publication gate and the features' manifests read.
function draftDocOf(kind, item) {
  const { version, pastVersions: _past, ...data } = item;
  return {
    ...data,
    status: SkillStatuses.DRAFT,
    versions: [{ ...stored(version), status: 'DRAFT' }],
  };
}

// A feature of this instance's code that would use the item as soon as it
// is published: its publication then waits for the publication guard, which
// replays the feature's calls (ADR 0019), so it arrives as a draft.
function guardWarningOf(kind, item) {
  const manifests = manifestsUsing(kind, {
    ...draftDocOf(kind, item),
    status: SkillStatuses.ACTIVE,
  });
  if (!manifests.length) return null;
  return {
    code: 'guard_required',
    features: manifests.map((m) => describeFeature(m).description),
  };
}

// What an HttpError carries besides its code, for the sentence that says it.
const HTTP_ERROR_FIELDS = ['status', 'statusCode', 'expose', 'message'];
function errorFieldsOf(err) {
  return Object.fromEntries(
    Object.entries(err).filter(([key]) => !HTTP_ERROR_FIELDS.includes(key))
  );
}

// What a version published before release notes were asked for says
// instead, in French as every release note: where it comes from, never a
// change it does not know (ADR 0039). The origin is cut short to stay well
// within a release note's length.
const MAX_ORIGIN_IN_NOTE = 200;
const importedNote = (origin) =>
  `Version importée depuis ${String(origin).slice(0, MAX_ORIGIN_IN_NOTE)}.`;

// The release texts a new item is published with: its own, or the note
// naming its origin for a text it lacks.
function releaseTextsOf(item, origin) {
  const { changelog, releaseNotes } = item.version;
  const note = importedNote(origin);
  return {
    ...(!String(changelog || '').trim() && { changelog: note }),
    ...(!String(releaseNotes || '').trim() && { releaseNotes: note }),
  };
}

// Why the publication gate would refuse a new item, checked at no cost on
// the item as it would be written (versioned-entity.service.js), or null. A
// consumed expertise not here yet is the preview's to weigh, the file may
// bring it: the gate reads only those already here (`here`).
async function publicationRefusalOf(kind, item, origin, here) {
  const { major, minor } = item.version;
  const checked =
    kind === 'skill'
      ? {
          ...item,
          version: {
            ...item.version,
            consumedExpertiseIds: consumedOf(item).filter((id) => here.has(id)),
          },
        }
      : item;
  try {
    await SERVICES[kind].checkPublishable(
      draftDocOf(kind, checked),
      { major, minor },
      releaseTextsOf(item, origin)
    );
    return null;
  } catch (err) {
    if (err.message === ERROR_CODES.SKILL_CONSUMED_EXPERTISES_NOT_FOUND) {
      return null;
    }
    return {
      code: 'not_publishable',
      message: err.message,
      ...errorFieldsOf(err),
    };
  }
}

// What an import would do with one item of the file, against this instance.
function stateOf(kind, item, doc) {
  // The usage skill's name, which no skill of the catalog holds (ADR 0038).
  if (kind === 'skill' && isReservedSkillId(item.skillId)) {
    return { state: 'blocked', reason: 'reserved_name' };
  }
  if (doc && doc.status === SkillStatuses.ARCHIVED) {
    return { state: 'blocked', reason: 'archived' };
  }
  const active = doc && findActiveVersion(doc);
  if (active) {
    const order = compare(item.version, active);
    if (order < 0) return { state: 'blocked', reason: 'target_newer' };
    if (order === 0) {
      const { contentFields } = ENTITIES[kind];
      return sameContent(active, item.version, contentFields)
        ? { state: 'up_to_date' }
        : { state: 'blocked', reason: 'diverged' };
    }
  }
  // Before the version's number: the same file imported again finds the
  // draft its first import opened.
  if (doc && openDraftOf(doc)) {
    return { state: 'blocked', reason: 'draft_open' };
  }
  // Archived here, or left behind when an older draft was published.
  if (doc && findVersion(doc, item.version.major, item.version.minor)) {
    return { state: 'blocked', reason: 'version_exists' };
  }
  return { state: doc ? 'update' : 'new' };
}

// The expertises an item's version consumes: none for an expertise.
const consumedOf = (item) => item.version.consumedExpertiseIds || [];

async function docsOf(kind, ids) {
  const { model, idField } = ENTITIES[kind];
  const docs = await model()
    .find({ [idField]: { $in: ids } })
    .lean();
  return new Map(docs.map((doc) => [doc[idField], doc]));
}

// The preview of a file already read.
async function previewOf(file) {
  const docs = {};
  for (const kind of KINDS) {
    const { idField } = ENTITIES[kind];
    // eslint-disable-next-line no-await-in-loop
    docs[kind] = await docsOf(
      kind,
      file[listOf(kind)].map((item) => item[idField])
    );
  }
  const inFile = new Set(file.expertises.map((item) => item.expertiseId));
  const consumed = file.skills.flatMap(consumedOf);
  const known = await docsOf('expertise', consumed);

  // The new items to check against the publication gate, once listed.
  const toCheck = [];
  const items = KINDS.flatMap((kind) => {
    const { idField } = ENTITIES[kind];
    return file[listOf(kind)].map((item) => {
      const id = item[idField];
      const doc = docs[kind].get(id);
      const active = doc && findActiveVersion(doc);
      const preview = {
        kind,
        id,
        title: item.title,
        version: labelOf(item.version),
        current: active ? versionLabel(active) : null,
        ...stateOf(kind, item, doc),
      };
      const missing = consumedOf(item).filter(
        (expertiseId) => !inFile.has(expertiseId) && !known.has(expertiseId)
      );
      const warnings = [];
      if (missing.length) {
        warnings.push({ code: 'missing_expertises', expertiseIds: missing });
      }
      // The nature is the version's (ADR 0013): a version of another nature
      // arrives as a draft with its own, and publishing it is how the skill
      // changes nature.
      if (
        preview.state === 'update' &&
        kind === 'skill' &&
        active &&
        natureOf(active) !== natureOf(item.version)
      ) {
        warnings.push({
          code: 'nature_differs',
          nature: natureOf(item.version),
          current: natureOf(active),
        });
      }
      const schemaIds = missingSchemasOf(kind, item);
      if (schemaIds.length) {
        warnings.push({ code: 'missing_schema', schemaIds });
      }
      const guard = preview.state === 'new' && guardWarningOf(kind, item);
      if (guard) warnings.push(guard);
      if (warnings.length) preview.warnings = warnings;
      // How it would arrive: published when new here and publishable, as a
      // draft otherwise (ADR 0039).
      if (['new', 'update'].includes(preview.state)) {
        preview.arrivesAs =
          preview.state === 'new' && !keepsDraft(warnings) ? 'active' : 'draft';
      }
      if (preview.arrivesAs === 'active') toCheck.push({ preview, kind, item });
      const past = pastVersionsToImport(item, doc);
      if (
        ['new', 'update'].includes(preview.state) &&
        past.added.length + past.kept.length
      ) {
        preview.pastVersions = {
          added: past.added.map(labelOf),
          kept: past.kept.map(labelOf),
        };
      }
      return preview;
    });
  });

  // What the publication gate would refuse, said before anything is written
  // (ADR 0039): the item then arrives as a draft.
  for (const { preview, kind, item } of toCheck) {
    // eslint-disable-next-line no-await-in-loop
    const refusal = await publicationRefusalOf(kind, item, file.origin, known);
    if (refusal) {
      preview.warnings = [...(preview.warnings || []), refusal];
      preview.arrivesAs = 'draft';
    }
  }

  const { origin, exportedAt, exportedBy } = file;
  return { origin, exportedAt, exportedBy, items };
}

/**
 * What importing a skills export would do here, item by item, writing
 * nothing (ADR 0018): `new`, `update`, `up_to_date`, or `blocked` with its
 * reason. A task skill whose consumed expertise is neither in the file nor
 * here carries a warning, and stays importable; so does a skill whose version
 * has another nature than its active one here, or names a schema this
 * instance's code lacks. An importable item says how it would arrive,
 * `arrivesAs`: `active` or `draft` (ADR 0039).
 *
 * @param {Object} json the file, read again here
 * @returns {Promise<{ origin, exportedAt, exportedBy, items: Object[] }>}
 */
async function previewImport(json) {
  return previewOf(readSkillsExport(json));
}

const SERVICES = { expertise: expertiseService, skill: skillService };

// A new item: the document, as the back office creates one, with the
// imported version in place of the blank 1.0 draft a creation seeds, in one
// write: the model validates the document with its version, so a refused
// version leaves nothing behind. Nothing opened to the outside, owned by the
// person importing.
function create(kind, item, userId) {
  const { version, pastVersions = [], ...data } = item;
  const options = {
    initialVersion: stored(version),
    pastVersions: pastVersions.map(stored),
  };
  const owned = { ...data, audience: Audiences.PLATFORM };
  return kind === 'skill'
    ? skillService.createSkill(owned, userId, {}, options)
    : expertiseService.createExpertise(owned, userId, {}, options);
}

// A new item, written as a draft, published as it is where it comes from,
// with its own changelog and release note, through the same gate as a
// publication from the back office (ADR 0039). Refused, it stays a draft,
// and the report says why, with what the refusal names.
async function publishImported(kind, item, origin, userId) {
  const { major, minor } = item.version;
  try {
    await SERVICES[kind].activateVersion(
      item[ENTITIES[kind].idField],
      { major, minor },
      releaseTextsOf(item, origin),
      userId
    );
    return { status: 'active' };
  } catch (err) {
    return {
      status: 'draft',
      warning: {
        code: 'not_published',
        message: err.message,
        ...errorFieldsOf(err),
      },
    };
  }
}

/**
 * Imports the chosen items of a skills export (ADR 0018, ADR 0039):
 * expertises first, then skills, each on its own, so one failing item stops
 * nothing else. A chosen item the preview does not let through is skipped,
 * with its reason. Each imported version keeps the source's number. A new
 * item is published as it arrives, unless its schema or a consumed expertise
 * is missing here, or the publication is refused: it is then a draft. On an
 * update, the active version here keeps serving until a person publishes the
 * draft.
 *
 * @param {Object} json the file
 * @param {{ expertiseIds?: string[], skillIds?: string[] }} chosen
 * @param {{ user: { id: string } }} context
 * @returns {Promise<{ created, updated, skipped, failed }>} each a list of
 *   `{ kind, id, version }`, with a `reason` when skipped and a `message`
 *   when failed. A created or updated item says its `status`, `active` or
 *   `draft`, and its `warnings`: a skill whose consumed expertises are still
 *   missing here once the import is done, whose schema this instance lacks
 *   (`missing_schema`), whose nature differs from its active version here,
 *   or a new item whose publication was refused (`not_published`, with the
 *   refusal's message). A chosen id the file does not hold is skipped as
 *   `not_in_file`, without a version
 */
async function importSkills(
  json,
  { expertiseIds = [], skillIds = [] },
  { user }
) {
  const file = readSkillsExport(json);
  const { items } = await previewOf(file);
  const chosen = { expertise: expertiseIds, skill: skillIds };
  const report = { created: [], updated: [], skipped: [], failed: [] };
  // The expertises the skills consume that are here before the import; those
  // it creates join them as it goes.
  const available = new Set(
    (await docsOf('expertise', file.skills.flatMap(consumedOf))).keys()
  );
  // The expertises this import wrote as drafts: a skill consuming one is
  // not published before it, as the back office would warn (ADR 0039).
  const drafted = new Set();

  for (const kind of KINDS) {
    const { idField } = ENTITIES[kind];
    // A choice the file does not hold, as from a screen reading another file.
    const inFile = new Set(file[listOf(kind)].map((item) => item[idField]));
    [...new Set(chosen[kind])]
      .filter((id) => !inFile.has(id))
      .forEach((id) =>
        report.skipped.push({ kind, id, reason: 'not_in_file' })
      );
    const wanted = file[listOf(kind)].filter((item) =>
      chosen[kind].includes(item[idField])
    );
    for (const item of wanted) {
      const id = item[idField];
      const entry = { kind, id, version: labelOf(item.version) };
      const preview = items.find((p) => p.kind === kind && p.id === id);
      if (preview.state !== 'new' && preview.state !== 'update') {
        report.skipped.push({
          ...entry,
          reason: preview.reason || preview.state,
        });
        continue; // eslint-disable-line no-continue
      }
      // Not chosen or failed, an expertise of the file is as missing as one
      // it does not hold: the draft cannot be published until it is here
      // (ADR 0018). One blocked is here already.
      const missing = consumedOf(item).filter(
        (e) => !available.has(e) && !drafted.has(e)
      );
      const asDrafts = consumedOf(item).filter((e) => drafted.has(e));
      const warnings = [
        ...(missing.length
          ? [{ code: 'missing_expertises', expertiseIds: missing }]
          : []),
        ...(asDrafts.length
          ? [{ code: 'draft_expertises', expertiseIds: asDrafts }]
          : []),
        // The preview's, which the import does not change. A refusal the
        // preview foresaw is told again by the publication, if any.
        ...(preview.warnings || []).filter(
          ({ code }) =>
            !['missing_expertises', 'not_publishable'].includes(code)
        ),
      ];
      const withWarnings = (list, status) => ({
        ...entry,
        status,
        ...(list.length && { warnings: list }),
      });
      try {
        if (preview.state === 'new') {
          // eslint-disable-next-line no-await-in-loop
          await create(kind, item, user.id);
          const published = keepsDraft(warnings)
            ? { status: 'draft' }
            : // eslint-disable-next-line no-await-in-loop
              await publishImported(kind, item, file.origin, user.id);
          if (kind === 'expertise') {
            (published.status === 'active' ? available : drafted).add(id);
          }
          report.created.push(
            withWarnings(
              published.warning ? [...warnings, published.warning] : warnings,
              published.status
            )
          );
        } else {
          // eslint-disable-next-line no-await-in-loop
          await SERVICES[kind].createVersionAt(
            id,
            item.version,
            item.version,
            user.id,
            { pastVersions: (item.pastVersions || []).map(stored) }
          );
          report.updated.push(withWarnings(warnings, 'draft'));
        }
      } catch (err) {
        report.failed.push({ ...entry, message: err.message });
      }
    }
  }
  return report;
}

module.exports = { previewImport, importSkills };
