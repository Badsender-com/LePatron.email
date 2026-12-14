'use strict';

// The key of a publication guard carries what the guard showed (ADR 0019):
// how many cases it replayed, how many fail, and how many differ from the
// active version, which an assistant's form shows the person (ADR 0035).

const {
  issueGuardKey,
  readGuardKey,
} = require('../../../../packages/server/ai-skill/services/guard-key.js');

const USER = { id: '507f1f77bcf86cd799439101' };
const TARGET = { kind: 'expertise', id: 'redaction.subject-line' };
const VERSION = { major: 3, minor: 0 };

const replayed = (before, after, contractAfter = true) => ({
  before,
  after,
  contract: { before: before ? true : null, after: contractAfter },
});

const guardOf = (cases) =>
  readGuardKey(
    issueGuardKey(
      {
        targets: [{ ...TARGET, version: VERSION, updatedAt: new Date() }],
        guard: { cases, missing: [], notReplayed: 0 },
      },
      USER
    ),
    { ...TARGET, version: VERSION },
    USER
  ).guard;

describe('the key of a publication guard', () => {
  it('counts the cases replayed, those failing and those that differ', () => {
    const guard = guardOf([
      replayed({ output: { text: 'a' } }, { output: { text: 'a' } }),
      replayed({ output: { text: 'a' } }, { output: { text: 'b' } }),
      replayed({ output: { text: 'a' } }, { error: 'CALL_FAILED' }),
      replayed({ output: { text: 'a' } }, { output: { text: 'c' } }, false),
    ]);

    expect(guard).toMatchObject({ cases: 4, failed: 2, differs: 1 });
  });

  it('counts no difference for a version published for the first time, nor after a failed before', () => {
    const guard = guardOf([
      replayed(null, { output: { text: 'a' } }),
      replayed({ error: 'CALL_FAILED' }, { output: { text: 'a' } }),
    ]);

    expect(guard).toMatchObject({ cases: 2, failed: 0, differs: 0 });
  });
});
