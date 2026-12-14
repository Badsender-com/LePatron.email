'use strict';

/**
 * What the tests of the person's confirmation share (ADR 0035, epic #1770):
 * the catalog they publish, open and report on, the clients of a super admin
 * and of a client user, and the calls of a client that answers the form by
 * itself or lets the test answer it. Require it after `mcp-harness`, which
 * it uses.
 */

const harness = require('./mcp-harness');
const f = require('./mcp-fixtures');

const WRITE = ['mcp:read', 'skills:write'];
const SUBJECT_LINES = 'redaction.subject-line'; // 2.1 active, 3.0 draft
const SPAM_WORDS = 'deliverability.spam-words';
const WRITE_SUBJECT = 'redaction.write-subject';
const HOUR_AND_A_BIT = 61 * 60 * 1000;

// A task skill consuming two expertises, both kept to the platform company.
const TASK_SKILL = {
  _id: '507f1f77bcf86cd799439903',
  skillId: WRITE_SUBJECT,
  title: 'Write a subject line',
  pitch: 'Write the subject line of an email.',
  category: 'redaction',
  status: 'ACTIVE',
  audience: 'platform',
  activeVersion: { major: 1, minor: 0 },
  versions: [
    {
      versionMajor: 1,
      versionMinor: 0,
      status: 'ACTIVE',
      nature: 'task',
      procedure: '## Steps\n\n1. Write three subjects.',
      consumedExpertiseIds: [SUBJECT_LINES, SPAM_WORDS],
    },
  ],
};

// The subject line expertise with anchored sections, as the platform writes
// them, in its active version: a divergence is about one of them.
const ANCHORED_BODY =
  '## [length] Length\n\nKeep the subject under 50 characters.\n\n## [tone] Tone\n\nOne promise, no shouting.';
const anchored = (e) =>
  e.expertiseId === SUBJECT_LINES
    ? {
        ...e,
        versions: e.versions.map((v) =>
          v.status === 'ACTIVE' ? { ...v, body: ANCHORED_BODY } : v
        ),
      }
    : e;

const SEED = {
  ...f.SEED,
  // Each with the pitch it opens with (ADR 0031).
  expertises: f.EXPERTISES.map((e) => ({
    ...anchored(e),
    audience: 'platform',
    pitch: `What ${e.expertiseId} is for.`,
  })),
  skills: [...f.SKILLS, TASK_SKILL],
};

// A divergence on the length of a subject line, as an assistant reports it.
const LENGTH_DIVERGENCE = {
  kind: 'divergence',
  about: { kind: 'expertise', id: SUBJECT_LINES },
  section: 'length',
  recommended: 'A subject under 50 characters',
  decided: 'A 62-character subject',
  why: 'In B2B, the longer subject named the product and was opened more',
};

// A major needs its changelog and release notes, as in the back office.
const DRAFT = {
  kind: 'expertise',
  id: SUBJECT_LINES,
  changelog: 'Shorter subjects',
  releaseNotes: 'Les objets raccourcissent.',
};
const OPENING = { kind: 'expertise', id: SUBJECT_LINES, audience: 'all' };

const subjectLines = () =>
  harness.stored('expertises').find((e) => e.expertiseId === SUBJECT_LINES);
const versionOf = (doc, major, minor) =>
  doc.versions.find(
    (v) => v.versionMajor === major && v.versionMinor === minor
  );
const inEnglish = (userId) => harness.update('users', userId, { lang: 'en' });

const call = async (client, name, args) =>
  harness.answerOf(await client.callTool({ name, arguments: args }));
// A call of a client answering no form by itself: what the server asked, or
// what the tool answered.
const callManually = (client, name, args, more = {}) =>
  client.callTool(
    { name, arguments: args, ...more },
    { allowInputRequired: true }
  );
// The call again, with the person's answer and the state the test chooses.
const answered = (client, name, args, requestState, answer = harness.YES()) =>
  callManually(client, name, args, {
    inputResponses: { confirmation: answer },
    ...(requestState !== undefined && { requestState }),
  });

// The form's one field: a choice of yes or no.
const fieldOf = (form) => form.requestedSchema.properties.confirm;
const choicesOf = (form) =>
  Object.fromEntries(fieldOf(form).oneOf.map((c) => [c.const, c.title]));

// A super admin managing the platform, in the 2026 protocol, whose client
// answers each form with `answer`.
const asAuthor = (answer, options = {}) =>
  harness.connectModernAs(f.ALICE, {
    group: f.PLATFORM_GROUP,
    scopes: WRITE,
    ...(answer && { elicitation: answer }),
    ...options,
  });
// A regular user of a client company, in the 2026 protocol.
const asClient = (answer, options = {}) =>
  harness.connectModernAs(f.FRANK, {
    ...(answer && { elicitation: answer }),
    ...options,
  });
// A client company that allows retex, reading the subject line expertise.
const allowRetex = () => {
  harness.update('groups', f.CLIENT_GROUP, { allowRetex: true });
  harness.update('expertises', subjectLines()._id, { audience: 'all' });
};

// The server warms up once: the first call of a test file loads it.
async function warmUp() {
  harness.seed(SEED);
  await (await asAuthor()).listTools();
  await harness.disconnect();
}

// A clock an hour and a bit later, for what `run` calls.
async function anHourLater(run) {
  const later = Date.now() + HOUR_AND_A_BIT;
  const clock = jest.spyOn(Date, 'now').mockReturnValue(later);
  try {
    return await run();
  } finally {
    clock.mockRestore();
  }
}

module.exports = {
  SEED,
  SUBJECT_LINES,
  SPAM_WORDS,
  WRITE_SUBJECT,
  LENGTH_DIVERGENCE,
  DRAFT,
  OPENING,
  subjectLines,
  versionOf,
  inEnglish,
  call,
  callManually,
  answered,
  fieldOf,
  choicesOf,
  asAuthor,
  asClient,
  allowRetex,
  warmUp,
  anHourLater,
};
