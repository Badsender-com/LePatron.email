'use strict';

// The draft an assistant publishes (ADR 0019): the version asked for, or the
// item's only draft, read at each step of publish_draft.

const createError = require('http-errors');
const expertiseService = require('../ai-skill/services/expertise.service.js');
const skillService = require('../ai-skill/services/skill.service.js');
const {
  versionLabel: label,
} = require('../ai-skill/services/version-helpers.js');

const getters = {
  skill: (id) => skillService.getSkill(id),
  expertise: (id) => expertiseService.getExpertise(id),
};

/**
 * The draft to publish: the version asked for, or the item's only draft. With
 * several, publish_draft does not choose, as the back office's batch does
 * not: it lists them.
 */
async function draftFor({ kind, id, version }) {
  const doc = await getters[kind](id);
  const drafts = (doc.versions || []).filter((v) => v.status === 'DRAFT');
  const labels = drafts.map(label);
  const draft = version
    ? drafts.find((v) => label(v) === version)
    : drafts.length === 1 && drafts[0];
  if (!drafts.length) {
    throw createError(
      409,
      `"${id}" has no draft to publish: write one first, or it is already published.`
    );
  }
  if (!draft) {
    throw createError(
      409,
      version
        ? `"${id}" has no draft ${version}: give one of its drafts.`
        : `"${id}" has several drafts: give the version to publish.`,
      { reason: 'several_drafts', versions: labels }
    );
  }
  return {
    doc,
    draft,
    target: {
      kind,
      id,
      version: { major: draft.versionMajor, minor: draft.versionMinor },
    },
  };
}

module.exports = { draftFor };
