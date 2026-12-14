'use strict';

// A draft's changelog, as the writing tools take it and write it (ADR 0014).

const createError = require('http-errors');
const { z } = require('zod');
const { writtenChangeLog } = require('../../shared/ai-skill/release-texts.js');

const MAX_CHANGELOG_LENGTH = 2000;
// A draft proposed to again and again stays readable.
const MAX_DRAFT_CHANGELOG = 10000;

const changelog = z
  .string()
  .min(1, 'A changelog is required')
  .max(MAX_CHANGELOG_LENGTH)
  .describe('What changes and why, in a sentence or two, in French.');
// A proposal adds its changelog to the open draft's.
const proposedChangelog = changelog.describe(
  "What changes and why, in a sentence or two, in French. Added to the draft's changelog: give only what this change adds."
);

// Whether an assistant sent back the draft's text, whole, then its own
// addition on the lines after: a changelog that only starts with the same
// words ("Ajoute un cas en anglais" after "Ajoute un cas") is new.
function resends(changelogSent, before) {
  const sent = changelogSent.trim();
  return sent === before || sent.startsWith(`${before}\n`);
}

/**
 * The changelog of a draft a proposal writes into: the draft's own, then the
 * proposal's, so that what a person or an earlier proposal wrote stays. The
 * generic sentence an older minor draft got says nothing, and counts as
 * empty (ADR 0031). An assistant that sends back the draft's text with its
 * own addition gets it once.
 *
 * @param {Object} version the draft written into
 * @param {string} changelogSent the proposal's
 * @returns {string}
 * @throws {HttpError} 400 when the draft's changelog would grow past its bound
 */
function changelogAfter(version, changelogSent) {
  const before = writtenChangeLog(version.changelog).trim();
  const after =
    before && !resends(changelogSent, before)
      ? `${before}\n${changelogSent}`
      : changelogSent;
  if (after.length > MAX_DRAFT_CHANGELOG) {
    throw createError(
      400,
      `The changelog of this draft would exceed ${MAX_DRAFT_CHANGELOG} characters: ask a person to shorten it in the back office before proposing more.`
    );
  }
  return after;
}

module.exports = { changelog, proposedChangelog, changelogAfter };
