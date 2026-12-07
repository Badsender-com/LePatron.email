'use strict';

// Opening or closing a skill or an expertise from an assistant (ADR 0019,
// amending ADR 0014): two calls, as a publication. The first changes nothing:
// it answers which version clients will read and what the change leaves
// behind, with a key bound to that change. The second applies it on that key,
// only if what was checked is still so.

const createError = require('http-errors');
const expertiseService = require('../ai-skill/services/expertise.service.js');
const skillService = require('../ai-skill/services/skill.service.js');
const {
  findActiveVersion,
  versionLabel: label,
} = require('../ai-skill/services/version-helpers.js');
const {
  Audiences,
  SkillStatuses,
} = require('../ai-skill/constant/skill-constants.js');
const {
  platformOnlyExpertises,
} = require('../ai-skill/services/consumed-expertises.js');
const {
  assertOpenable,
  openTaskSkillsConsuming,
} = require('../ai-skill/services/audience-opening.js');
const source = require('../ai-skill/services/skills-source-client.js');
const {
  checkedPitch,
  assertPitchToOpen,
} = require('../ai-skill/services/item-pitch.js');
const ERROR_CODES = require('../constant/error-codes.js');
const logger = require('../utils/logger.js');
const { keyOf, claimsOf, isExpired } = require('./mcp-confirmation.js');

const PURPOSE = 'mcp-audience';

// Said in an answer, when what the change leaves behind could not be read.
const WARNING_UNCHECKED = 'WARNING_UNCHECKED';

// Code-unit order, the one of `sort()` without a function: the key of a
// check names the expertises to open in one order, whatever the locale.
const byCodeUnit = (a, b) => (a < b ? -1 : Number(a > b));

const getters = {
  skill: (id) => skillService.getSkill(id),
  expertise: (id) => expertiseService.getExpertise(id),
};

// What opening or closing leaves behind: a failure to read it is logged and
// said, never answered as an error. The expertises chosen to open with a
// skill are not left behind.
async function audienceNotes({ kind, id, active, opening, toOpen }) {
  try {
    if (kind === 'skill' && opening) {
      const kept = await platformOnlyExpertises(active);
      return {
        platformOnlyExpertises: kept.filter(
          (e) => !toOpen.includes(e.expertiseId)
        ),
      };
    }
    if (kind === 'expertise' && !opening) {
      return { openTaskSkills: await openTaskSkillsConsuming(id) };
    }
    return {};
  } catch (error) {
    logger.error(
      `[mcp] what the audience of ${kind} ${id} leaves behind could not be read`,
      error
    );
    return { warnings: [{ code: WARNING_UNCHECKED }] };
  }
}

// What the change is, refused before anything is checked or written when it
// cannot be made.
async function changeOf({ kind, id, audience, openExpertiseIds, pitch }) {
  const doc = await getters[kind](id);
  const active = findActiveVersion(doc);
  const opening = audience === Audiences.ALL;
  if (opening && doc.status === SkillStatuses.ARCHIVED) {
    throw createError(
      409,
      `"${id}" is archived: publish a version of it again before opening it.`
    );
  }
  if (opening && !active) {
    throw createError(
      409,
      `"${id}" was never published: publish a version before opening it.`
    );
  }
  if (opening) assertPitched(doc, pitch, id);
  if (openExpertiseIds !== undefined && (kind !== 'skill' || !opening)) {
    throw createError(
      400,
      'openExpertiseIds goes only with opening a skill to every company.'
    );
  }
  const toOpen =
    kind === 'skill'
      ? await assertOpenable(active, openExpertiseIds, opening).catch(
          toldOfPitches
        )
      : [];
  return { doc, active, opening, toOpen: [...toOpen].sort(byCodeUnit) };
}

// An item opens with its pitch: the one given, or its own (ADR 0031),
// checked as the back office checks it, the refusal said to the assistant.
function assertPitched(doc, pitch, id) {
  const written = pitch === undefined ? doc.pitch : checkedPitch(pitch);
  try {
    assertPitchToOpen(
      { audience: doc.audience, pitch: written },
      Audiences.ALL
    );
  } catch (err) {
    if (err?.message !== ERROR_CODES.SKILL_OPEN_WITHOUT_PITCH) throw err;
    throw createError(
      409,
      `"${id}" has no pitch: give one (pitch), the sentence that tells a person what it is for, to open it to every company.`
    );
  }
}

// The expertises chosen to open with a skill that have no pitch, said.
function toldOfPitches(err) {
  if (err?.message !== ERROR_CODES.SKILL_OPEN_WITHOUT_PITCH) throw err;
  throw createError(
    409,
    `These expertises have no pitch, needed to open them to every company: ${err.expertiseIds.join(
      ', '
    )}. Write one for each in the back office, or open the skill without them.`,
    { expertiseIds: err.expertiseIds }
  );
}

const isoOf = (date) => (date ? new Date(date).toISOString() : null);

// What the key binds: the change asked, and the item it was checked on, as
// it was then: any write since, a change of audience undone included, makes
// the key fail.
const claimsFor = (
  { kind, id, audience, pitch },
  { doc, active, toOpen },
  user
) => ({
  kind,
  id,
  audience,
  pitch: pitch ?? null,
  open: toOpen,
  from: doc.audience,
  reads: active ? label(active) : null,
  updatedAt: isoOf(doc.updatedAt),
  by: String(user.id),
});

const changedSince = (id) =>
  createError(
    409,
    `"${id}" changed after the check: call set_audience without a confirmation to check it again.`
  );

function assertKey(claims, expected) {
  const sameChange =
    claims &&
    ['kind', 'id', 'audience', 'pitch', 'by'].every(
      (field) => claims[field] === expected[field]
    ) &&
    JSON.stringify(claims.open) === JSON.stringify(expected.open);
  if (!sameChange) {
    throw createError(
      400,
      'This confirmation key was not given for this change: call set_audience without one to check it first.'
    );
  }
  if (isExpired(claims)) {
    throw createError(
      409,
      'This confirmation key has expired: call set_audience without one to check the change again.'
    );
  }
  if (
    ['from', 'reads', 'updatedAt'].some(
      (field) => claims[field] !== expected[field]
    )
  ) {
    throw changedSince(expected.id);
  }
}

// Written on the condition that the item is as checked, and on a copy kept
// there, as the back office's publication keeps it (ADR 0019): the next
// follow does not undo it.
async function write({ kind, id, audience, pitch }, { toOpen }, options) {
  // The pitch given is written with an opening only.
  const withPitch =
    pitch !== undefined && audience === Audiences.ALL ? { pitch } : {};
  if (kind === 'skill') {
    const { skill, warnings } = await skillService.updateSkill(
      id,
      {
        ...withPitch,
        audience,
        ...(toOpen.length && { openExpertiseIds: toOpen }),
      },
      options
    );
    return { saved: skill, warnings };
  }
  const { expertise, warnings } = await expertiseService.updateExpertise(
    id,
    { ...withPitch, audience },
    options
  );
  return { saved: expertise, warnings };
}

async function apply(args, change, user) {
  const keptOnCopy = source.isConfigured();
  try {
    const written = await write(args, change, {
      readAt: change.doc.updatedAt,
      keepOnCopy: keptOnCopy,
      userId: user.id,
    });
    return { ...written, keptOnCopy };
  } catch (err) {
    if (err && err.message === ERROR_CODES.SKILL_ITEM_CHANGED) {
      throw changedSince(args.id);
    }
    throw err;
  }
}

/**
 * Opens an active skill or expertise to every company, or keeps it to the
 * platform company again, through the services the back office uses (ADR
 * 0019, ADR 0013). Clients read the active version only, so a version never
 * published is never opened. A task skill opened may open with it the
 * consumed expertises still kept to the platform company, chosen one by one
 * (`openExpertiseIds`), as the back office's confirmation offers; the answer
 * lists those it leaves kept, and, for an expertise kept again, the open task
 * skills that consume it. Without a confirmation, nothing changes.
 */
async function setAudience(args, user) {
  const { kind, id, audience, confirmation } = args;
  const change = await changeOf(args);
  const expected = claimsFor(args, change, user);
  // Already so, nothing to change, at either call: the same call leaves the
  // same state.
  if (change.doc.audience === audience && !change.toOpen.length) {
    const notes = await audienceNotes({ kind, id, ...change });
    return {
      id,
      audience,
      clientsRead: expected.reads,
      changed: false,
      ...notes,
      warnings: notes.warnings || [],
    };
  }
  if (confirmation === undefined) {
    const notes = await audienceNotes({ kind, id, ...change });
    return {
      id,
      audience,
      clientsRead: expected.reads,
      changed: false,
      ...notes,
      warnings: notes.warnings || [],
      confirmation: keyOf(PURPOSE, expected),
    };
  }
  assertKey(claimsOf(PURPOSE, confirmation), expected);
  const { saved, warnings, keptOnCopy } = await apply(args, change, user);
  const notes = await audienceNotes({ kind, id, ...change });
  return {
    id,
    audience: saved.audience,
    clientsRead: expected.reads,
    changed: true,
    keptOnCopy,
    ...notes,
    warnings: [...warnings, ...(notes.warnings || [])],
  };
}

module.exports = { setAudience };
