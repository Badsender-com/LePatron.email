'use strict';

const createError = require('http-errors');
const { pick } = require('lodash');
const { Expertises } = require('../../common/models.common.js');
const { SkillStatuses, Audiences } = require('../constant/skill-constants.js');
const { listFilter } = require('./expertise-list-filter.js');
const { versionLabel } = require('./version-helpers.js');
const manifestRegistry = require('./manifest-registry.js');
const { normalizeScopes } = require('./expertise-scope.js');
const { idsUsedByFeatures } = require('./feature-use.js');
const { archiveUsage, watchUsage } = require('./usage-change.js');
const { setAudience } = require('./audience-history.js');
const { checkedPitch, assertPitchToOpen } = require('./item-pitch.js');
const { saveItem } = require('./item-save.js');
const {
  catalogChanged,
  listingOf,
  listChangedSince,
} = require('./catalog-events.js');
const {
  createVersionedEntityService,
} = require('./versioned-entity.service.js');

const LIST_PROJECTION = {
  expertiseId: 1,
  title: 1,
  description: 1,
  category: 1,
  scope: 1,
  isTransversal: 1,
  appliesToEmailTypes: 1,
  appliesToLanguages: 1,
  status: 1,
  audience: 1,
  activeVersion: 1,
  // Where it comes from, on a copy (ADR 0019).
  followedAt: 1,
  keptOnCopy: 1,
  copiedFrom: 1,
  owner: 1,
  createdAt: 1,
  updatedAt: 1,
};

/**
 * The expertises of the back office, newest first, a page at a time.
 *
 * @param {Object} [filters] as the query string gives them
 * @param {string} [filters.category]
 * @param {string} [filters.status]
 * @param {string} [filters.search] found in the title or the expertiseId
 * @param {string|string[]} [filters.ids] these expertises exactly
 * @param {string} [filters.usedByFeature] `true`: only those a feature uses
 * @param {number|string} [filters.page]
 * @param {number|string} [filters.pageSize] 200 at most
 * @returns {Promise<{items: Object[], total: number, page: number, pageSize: number}>}
 * @throws {HttpError} 400, as listFilter (expertise-list-filter.js) refuses
 */
async function listExpertise({
  category,
  status,
  search,
  ids,
  usedByFeature,
  page = 1,
  pageSize = 50,
} = {}) {
  let query = listFilter({ category, status, search, ids });
  // Worked out from the features' declarations (ADR 0019), before paging;
  // with `ids`, the expertises named that a feature uses.
  if (String(usedByFeature) === 'true') {
    const used = {
      expertiseId: { $in: await idsUsedByFeatures('expertise') },
    };
    query = query.expertiseId
      ? { $and: [query, used] }
      : Object.assign(query, used);
  }
  const limit = Math.min(Math.max(parseInt(pageSize, 10) || 50, 1), 200);
  const skip = Math.max((parseInt(page, 10) || 1) - 1, 0) * limit;
  const [items, total] = await Promise.all([
    Expertises.find(query, LIST_PROJECTION)
      .sort({ updatedAt: -1 })
      .skip(skip)
      .limit(limit)
      .lean(),
    Expertises.countDocuments(query),
  ]);
  return { items, total, page: Math.floor(skip / limit) + 1, pageSize: limit };
}

// Delegated to the shared lifecycle (see `versioned` below) so the lookup and
// its 404 stay identical across both versioned entities.
function getExpertise(expertiseId) {
  return versioned.getDoc(expertiseId);
}

/**
 * Distinct values already present in the collection — feeds the scope /
 * emailType comboboxes in the create & edit forms (anti-typo: a misspelled
 * scope silently breaks findApplicable).
 */
async function getFacets() {
  const [scopes, emailTypes] = await Promise.all([
    Expertises.distinct('scope'),
    Expertises.distinct('appliesToEmailTypes'),
  ]);
  const clean = (arr) => arr.filter((v) => typeof v === 'string' && v).sort();
  return { scopes: clean(scopes), emailTypes: clean(emailTypes) };
}

/**
 * A new expertise, with its v1.0 draft, in one write: nothing is stored when
 * the schema refuses the version (its sections).
 *
 * @param {Object} data the expertise's fields; never its audience, which is
 *   the platform company's
 * @param {*} userId
 * @param {Object} [firstVersion] what the v1.0 draft holds, among its
 *   patchable fields (the body, the examples, the changelog…)
 * @param {Object} [options]
 * @param {Object} [options.initialVersion] replaces the v1.0 draft: an
 *   imported version, at its own number, written with the document in one
 *   go (ADR 0018)
 * @param {Object[]} [options.pastVersions] the versions published before it
 *   where it comes from, archived here (ADR 0031)
 * @returns {Promise<Object>} the expertise
 * @throws {HttpError} 409 when the expertiseId exists, 400 when the version
 *   is refused
 */
async function createExpertise(
  data,
  userId,
  firstVersion = {},
  { initialVersion, pastVersions = [] } = {}
) {
  const now = new Date();
  const payload = {
    expertiseId: data.expertiseId,
    title: data.title,
    description: data.description || '',
    // What it is for, for a person (ADR 0031).
    pitch: data.pitch ? checkedPitch(data.pitch) : '',
    category: data.category,
    // Normalised so `CTA` typed in the UI matches `cta` written in a
    // findApplicable call — the match is a strict string equality (R2).
    scope: normalizeScopes(data.scope),
    isTransversal: !!data.isTransversal,
    appliesToEmailTypes: data.appliesToEmailTypes || [],
    appliesToLanguages: data.appliesToLanguages || [],
    // Explicit rather than left to the schema, and never taken from the
    // request: a new expertise reaches the platform company only, until it is
    // opened, an act of its own (ADR 0013).
    audience: Audiences.PLATFORM,
    owner: userId,
    status: SkillStatuses.DRAFT,
    activeVersion: { major: null, minor: 0 },
    // Seed a v1.0 DRAFT (empty content — expertise has no schemas) so the
    // author lands straight in the version editor, parity with skills (§4).
    versions: [
      // The versions an export published before it, archived (ADR 0031).
      ...pastVersions.map((past) => versioned.importedPast(past, now)),
      initialVersion
        ? versioned.importedDraft(initialVersion, userId)
        : {
            versionMajor: 1,
            versionMinor: 0,
            status: 'DRAFT',
            ...blankVersionContent(),
            changelog: '',
            releaseNotes: '',
            ...pick(firstVersion, versioned.PATCHABLE_VERSION_FIELDS),
            createdBy: userId,
            createdAt: now,
            updatedBy: userId,
            updatedAt: now,
          },
    ],
  };
  try {
    return await Expertises.create(payload);
  } catch (err) {
    if (err && err.code === 11000) {
      throw createError(
        409,
        `expertiseId "${data.expertiseId}" already exists`
      );
    }
    throw err;
  }
}

const PATCHABLE_FIELDS = [
  'title',
  'description',
  'category',
  'scope',
  'isTransversal',
  'appliesToEmailTypes',
  'appliesToLanguages',
  // Before the audience: an item opens with the pitch sent with it.
  'pitch',
  'audience',
];

// `options`: who changes it (`userId`), on the condition that it is as read
// (`readAt`), and kept on a copy (item-save.js).
async function updateExpertise(expertiseId, patch, options = {}) {
  const exp = await getExpertise(expertiseId);
  // Its scope and its category decide which features load it (ADR 0019).
  const settle = watchUsage('expertise', exp);
  const listed = listingOf(exp);
  for (const key of PATCHABLE_FIELDS) {
    if (patch[key] === undefined) continue;
    // Its changes are kept (ADR 0031).
    if (key === 'audience') {
      const was = { audience: exp.audience, pitch: exp.pitch };
      setAudience(exp, patch.audience, options.userId);
      assertPitchToOpen(was, patch.audience);
    } else if (key === 'pitch') exp.pitch = checkedPitch(patch.pitch);
    else exp[key] = key === 'scope' ? normalizeScopes(patch[key]) : patch[key];
  }
  const warnings = settle(exp, options.userId);
  await saveItem(exp, options);
  // What a client lists of it may have changed (ADR 0034).
  if (listChangedSince(listed, exp)) catalogChanged();
  return { expertise: exp, warnings };
}

// ─── Versioning ────────────────────────────────────────────────────────────

// Content fields of a version — what a new version inherits from its source.
// `sections` is deliberately absent: the schema's pre('save') hook re-derives
// it from `body` on every write, so copying it would only risk a stale index.
//
// Same descriptor shape as the skill side, and consumed by the same shared
// lifecycle: adding a content field here makes the blank seed, all three copy
// paths and their tests follow together.
const VERSION_CONTENT_FIELDS = [
  { name: 'body', default: () => '' },
  { name: 'examplesGood', default: () => [], deep: true },
  { name: 'examplesBad', default: () => [], deep: true },
  // What the version relies on (ADR 0031): a new version starts from them.
  { name: 'sources', default: () => [], deep: true },
];

// The versioning state machine lives in versioned-entity.service.js, shared
// with skills (review A1). An expertise has no publication gate — that is the
// one real difference between the two entities' lifecycles.
const versioned = createVersionedEntityService({
  model: Expertises,
  entityLabel: 'Expertise',
  entityNoun: 'expertise',
  idField: 'expertiseId',
  contentFields: VERSION_CONTENT_FIELDS,
});

const {
  blankVersionContent,
  createMinorVersion,
  createMajorVersion,
  openOrStartDraft,
  writeDraftIfUnchanged,
  createVersionAt,
  updateVersion,
  deleteVersion,
  checkPublishable,
} = versioned;

/**
 * Publish a draft (versioned-entity.service.js), and tell the clients: a new
 * version for whoever reads it (ADR 0034).
 *
 * @returns {Promise<Object>} the expertise
 */
async function activateVersion(expertiseId, ref, payload, userId) {
  const expertise = await versioned.activateVersion(
    expertiseId,
    ref,
    payload,
    userId
  );
  catalogChanged();
  return expertise;
}

/**
 * Archive an expertise. One a feature loads warns that it stops, and the
 * change is kept on it (ADR 0019).
 *
 * @returns {Promise<{ expertise: Object, warnings: Object[] }>}
 */
async function archiveExpertise(expertiseId, { userId } = {}) {
  let warnings = [];
  let listed;
  const expertise = await versioned.archive(
    expertiseId,
    (doc) => {
      warnings = archiveUsage('expertise', doc, { userId });
      listed = listingOf(doc);
    },
    userId
  );
  // Withdrawn from the lists that showed it.
  if (listChangedSince(listed, expertise)) catalogChanged();
  return { expertise, warnings };
}

/**
 * Activation-impact preview: which declared features would load this
 * expertise (informational, non-blocking — the "informed consent" shown in
 * the activation modal). Depends only on document-level fields
 * (scope/category/emailType/isTransversal), which are already persisted, so
 * the draft being activated does not change the answer.
 *
 * @returns {Promise<Array<{featureType, description, matchedFilter}>>}
 */
async function getActivationImpact(expertiseId) {
  const exp = await getExpertise(expertiseId);
  return manifestRegistry.computeActivationImpact({
    category: exp.category,
    scope: exp.scope || [],
    isTransversal: !!exp.isTransversal,
    appliesToEmailTypes: exp.appliesToEmailTypes || [],
  });
}

module.exports = {
  VERSION_CONTENT_FIELDS,
  listExpertise,
  getExpertise,
  createExpertise,
  updateExpertise,
  createMinorVersion,
  createMajorVersion,
  openOrStartDraft,
  writeDraftIfUnchanged,
  createVersionAt,
  updateVersion,
  deleteVersion,
  citeRetex: versioned.citeRetex,
  activateVersion,
  checkPublishable,
  archiveExpertise,
  getActivationImpact,
  getFacets,
  versionLabel,
};
