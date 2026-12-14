'use strict';

/**
 * An expertise and a task skill with a history (ADR 0031, epic #1662), to
 * read a previous version and compare two:
 *
 * - `redaction.prospect`, expertise: 1.0 published on 2026-10-01 and 1.1 on
 *   2026-10-20, both while it was kept to the platform company; opened to
 *   every company on 2026-11-01; 2.0 published on 2026-11-10, 2.1 on
 *   2026-11-20, active; a draft 3.0 nobody published.
 * - `redaction.prospect-mail`, task skill: 1.0 published on 2026-10-05, opened
 *   on 2026-11-01, 1.1 published on 2026-11-12, active.
 *
 * A client company reads 1.1 (active when the item was opened, so dated by
 * the opening), 2.0 and 2.1 of the expertise; the platform company reads every
 * published version.
 */

const f = require('./mcp-fixtures');
const s = require('./mcp-catalog-changes-seed');

const at = (iso) => new Date(iso);

const OPENED = '2026-11-01T09:00:00.000Z';
const PROSPECT = 'redaction.prospect';
const PROSPECT_MAIL = 'redaction.prospect-mail';

const BODY_1_0 = '## Length\n\nUnder 70 characters.';
const BODY_1_1 =
  '## Length\n\nUnder 60 characters.\n\n## Capitals\n\nNever all caps.';
const BODY_2_0 = '## Length\n\nUnder 50 characters.\n\n## Tone\n\nOne promise.';
const BODY_2_1 =
  '## Length\n\nUnder 45 characters.\n\n## Tone\n\nOne promise.\n\n## Emoji\n\nOne at most, at the end.';

const PROSPECT_EXPERTISE = s.expertise(
  PROSPECT,
  'Prospecting emails',
  [
    s.version('1.0', 'ARCHIVED', {
      body: BODY_1_0,
      activatedAt: at('2026-10-01T08:00:00Z'),
      releaseNotes: 'First rules.',
      changelog: 'From the workshop',
    }),
    s.version('1.1', 'ARCHIVED', {
      body: BODY_1_1,
      activatedAt: at('2026-10-20T08:00:00Z'),
      releaseNotes: 'Shorter, no capitals.',
      changelog: 'Tried with two consultants',
    }),
    s.version('2.0', 'ARCHIVED', {
      body: BODY_2_0,
      activatedAt: at('2026-11-10T08:00:00Z'),
      releaseNotes: 'Under 50 characters, one promise.',
      changelog: 'A retex on the tone',
    }),
    s.version('2.1', 'ACTIVE', {
      body: BODY_2_1,
      activatedAt: at('2026-11-20T08:00:00Z'),
      releaseNotes: 'Under 45 characters; one emoji at most.',
      changelog: 'Mobile previews cut at 45',
    }),
    s.version('3.0', 'DRAFT', { body: '## Length\n\nA draft.' }),
  ],
  { audienceHistory: [s.opened(OPENED)] }
);

const PROSPECT_SKILL = s.skill(
  PROSPECT_MAIL,
  'Write a prospecting email',
  [
    s.version('1.0', 'ARCHIVED', {
      body: '## Steps\n\n1. Read the brief.',
      activatedAt: at('2026-10-05T08:00:00Z'),
      releaseNotes: 'First steps.',
    }),
    s.version('1.1', 'ACTIVE', {
      body: '## Steps\n\n1. Read the brief.\n2. Write three subjects.',
      activatedAt: at('2026-11-12T08:00:00Z'),
      releaseNotes: 'Three subjects to choose from.',
    }),
  ],
  { audienceHistory: [s.opened(OPENED)] }
);

const SEED = {
  ...f.SEED,
  expertises: [...f.EXPERTISES, PROSPECT_EXPERTISE],
  skills: [...f.SKILLS, PROSPECT_SKILL],
};

module.exports = {
  SEED,
  OPENED,
  PROSPECT,
  PROSPECT_MAIL,
  PROSPECT_EXPERTISE,
  PROSPECT_SKILL,
  BODY_1_0,
  BODY_1_1,
  BODY_2_0,
  BODY_2_1,
};
