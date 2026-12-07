'use strict';

/**
 * How the versions a skills export brings are written (ADR 0018, ADR 0031):
 * the active version of the file as a draft, at the number it has on the
 * instance it comes from, and the versions published before it that this
 * instance lacks, archived. Shared by skills and expertises, as
 * versioned-draft.js is.
 */

const createError = require('http-errors');
const ERROR_CODES = require('../../constant/error-codes.js');
const { SkillStatuses } = require('../constant/skill-constants.js');
const {
  compareVersions,
  findVersion,
  findActiveVersion,
  openDraftOf,
  versionLabel,
} = require('./version-helpers.js');
const { plain } = require('./versioned-draft.js');

/**
 * @param {Object} options
 * @param {import('mongoose').Model} options.model
 * @param {string} options.idField
 * @param {function(string): Promise<Object>} options.getDoc
 * @param {function(Object): Object} options.cloneVersionContent
 */
function createImportWriter({ model, idField, getDoc, cloneVersionContent }) {
  /**
   * A draft version as an import brings it (ADR 0018): its number and content
   * as given, for a document created with it rather than with a blank 1.0,
   * and the name of whoever wrote it (ADR 0031).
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
      ...(version.authorName && { authorName: version.authorName }),
      createdBy: userId,
      createdAt: now,
      updatedBy: userId,
      updatedAt: now,
    };
  }

  /**
   * A version published before the active one on the instance a skills
   * export comes from (ADR 0031): archived here, dated as received by the
   * import, never as a publication here, its author by name. Without a
   * skill's test cases, which only the active version carries.
   */
  function importedPast(version, now = new Date()) {
    const { testCases: _staying, ...content } = cloneVersionContent(version);
    return {
      versionMajor: version.versionMajor,
      versionMinor: version.versionMinor,
      status: SkillStatuses.ARCHIVED,
      ...content,
      changelog: version.changelog || '',
      releaseNotes: version.releaseNotes || '',
      ...(version.authorName && { authorName: version.authorName }),
      createdAt: now,
      updatedAt: now,
      receivedAt: now,
    };
  }

  // A previous version given twice, or at or past the version imported,
  // would stand beside it or after it: refused whatever the file said.
  function assertPastVersionsBefore(pastVersions, id, wanted) {
    const seen = new Set();
    pastVersions.forEach((past) => {
      const label = versionLabel(past);
      if (seen.has(label) || compareVersions(past, wanted) >= 0) {
        throw createError(
          400,
          ERROR_CODES.SKILLS_IMPORT_PAST_VERSION_NOT_BEFORE,
          { id, version: versionLabel(wanted) }
        );
      }
      seen.add(label);
    });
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
   * @throws {HttpError} 404, 400 when the model refuses the version or a
   *   previous version is repeated or not before it, or 409 with an
   *   ERROR_CODES `SKILLS_IMPORT_*`
   */
  async function createVersionAt(
    id,
    { major, minor },
    content,
    userId,
    { pastVersions = [] } = {}
  ) {
    const wanted = { versionMajor: major, versionMinor: minor };
    assertPastVersionsBefore(pastVersions, id, wanted);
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

  return { importedDraft, importedPast, createVersionAt };
}

module.exports = { createImportWriter };
