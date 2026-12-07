'use strict';

// What the "Production and copies" tab of a copy shows of its follows of
// production (ADR 0019, #1425): how the last one ended, what each outcome
// holds, what the report says item by item, and the words of all of it, in
// both languages. The rules live in this helper, and the tab reads them.

const fs = require('fs');
const path = require('path');

const {
  FOLLOW_OUTCOMES,
  FOLLOW_FAILURE_REASONS,
  followDetails,
  followDoneNotice,
  followFailureKey,
  followItemErrorKey,
  followLastKey,
  followLockKey,
  followOutcomes,
  followRemovedKey,
  followStatusColor,
  followWroteNothing,
} = require('~/helpers/skills-follow.js');

const LAST = {
  status: 'partial',
  created: 3,
  updated: 0,
  upToDate: 52,
  kept: 2,
  failed: 1,
};

describe("a copy's follows of production", () => {
  it('lists the outcomes the last follow holds, in a set order, the empty ones left out', () => {
    expect(followOutcomes(LAST)).toEqual([
      { outcome: 'created', count: 3 },
      { outcome: 'upToDate', count: 52 },
      { outcome: 'kept', count: 2 },
      { outcome: 'failed', count: 1 },
    ]);
    expect(followOutcomes(null)).toEqual([]);
  });

  it('counts the items of a report as the counts of the last follow', () => {
    expect(
      followOutcomes({
        created: [{ id: 'a' }],
        moved: [{ id: 'b' }, { id: 'c' }],
        removed: [{ id: 'd' }],
        kept: [],
      })
    ).toEqual([
      { outcome: 'created', count: 1 },
      { outcome: 'moved', count: 2 },
      { outcome: 'removed', count: 1 },
    ]);
  });

  it('says a follow that failed for some items in its own words and color', () => {
    expect(followDoneNotice('succeeded')).toEqual({
      key: 'aiSkills.follow.done',
      color: 'success',
    });
    expect(followDoneNotice('partial')).toEqual({
      key: 'aiSkills.follow.donePartial',
      color: 'warning',
    });
  });

  it('reads a failed item by its code, never by the sentence of the server', () => {
    expect(
      followItemErrorKey({ id: 'a', message: 'SKILLS_FOLLOW_CONFLICT' })
    ).toBe('aiSkills.errors.SKILLS_FOLLOW_CONFLICT');
    expect(followItemErrorKey({ id: 'a', code: 'X' })).toBe(
      'aiSkills.errors.X'
    );
    expect(followItemErrorKey({ id: 'a' })).toBeNull();
  });

  it('says who holds the follow running now', () => {
    expect(followLockKey({ trigger: 'manual', by: 'Alice' })).toBe(
      'aiSkills.follow.lock'
    );
    expect(followLockKey({ trigger: 'night' })).toBe(
      'aiSkills.follow.lockNight'
    );
  });

  it('names, item by item, the work moved, the kept items production changed, the removed ones and the warnings', () => {
    const details = followDetails({
      created: [
        {
          kind: 'skill',
          id: 'qc.review',
          warnings: [{ code: 'missing_expertises', expertiseIds: ['tone'] }],
        },
      ],
      moved: [{ kind: 'skill', id: 'redaction', copyId: 'redaction.copie' }],
      removed: [{ kind: 'expertise', id: 'old' }],
      kept: [
        {
          kind: 'expertise',
          id: 'brand',
          reason: 'kept_on_copy',
          productionChanged: true,
        },
        {
          kind: 'skill',
          id: 'same',
          reason: 'kept_on_copy',
          productionChanged: false,
        },
        { kind: 'skill', id: 'local', reason: 'local_only' },
      ],
    });

    expect(details.moved).toEqual([
      {
        kind: 'skill',
        id: 'redaction',
        copyId: 'redaction.copie',
        to: '/ai-skills/redaction.copie',
      },
    ]);
    expect(details.removed).toEqual([
      {
        kind: 'expertise',
        id: 'old',
        version: null,
        removal: 'item',
        key: 'expertise:old:',
      },
    ]);
    expect(details.kept).toEqual([
      { kind: 'expertise', id: 'brand', to: '/ai-expertise/brand' },
    ]);
    expect(details.warnings).toEqual([
      {
        code: 'missing_expertises',
        expertiseIds: ['tone'],
        kind: 'skill',
        id: 'qc.review',
        to: '/ai-skills/qc.review',
      },
    ]);
  });

  it('counts a removed draft apart from a removed item, and keys each removal apart', () => {
    const report = {
      removed: [
        { kind: 'skill', id: 'a', version: '3.0' },
        { kind: 'skill', id: 'a', version: '2.1' },
        { kind: 'skill', id: 'a', version: '1.0', scope: 'version' },
        { kind: 'skill', id: 'b' },
      ],
    };
    expect(followOutcomes(report)).toEqual([
      { outcome: 'removedDrafts', count: 2 },
      { outcome: 'removedVersions', count: 1 },
      { outcome: 'removed', count: 1 },
    ]);
    const removed = followDetails(report).removed;
    expect(new Set(removed.map(({ key }) => key)).size).toBe(4);
    expect(removed.map(followRemovedKey)).toEqual([
      'aiSkills.follow.removedDraft',
      'aiSkills.follow.removedDraft',
      'aiSkills.follow.removedVersion',
      'aiSkills.follow.removedItem',
    ]);
  });

  it('says a warning once, though its item stands in several lists', () => {
    const warnings = [{ code: 'missing_expertises', expertiseIds: ['tone'] }];
    const entry = { kind: 'skill', id: 'a', warnings };
    expect(
      followDetails({
        updated: [entry],
        moved: [{ ...entry, copyId: 'a.copie' }],
        removed: [{ ...entry, version: '2.0' }],
      }).warnings
    ).toHaveLength(1);
  });

  it('names nothing when the last follow holds only counts', () => {
    expect(followDetails({ created: 3, moved: 1 })).toEqual({
      moved: [],
      removed: [],
      kept: [],
      warnings: [],
    });
    expect(followDetails(null).moved).toEqual([]);
  });

  it('colours a follow by how it ended', () => {
    expect(followStatusColor('succeeded')).toBe('success');
    expect(followStatusColor('partial')).toBe('warning');
    expect(followStatusColor('failed')).toBe('error');
  });

  it.each([
    ['token_refused', 'token_refused'],
    ['interrupted', 'interrupted'],
    ['failed', 'failed'],
    ['something new', 'unknown'],
    [undefined, 'unknown'],
  ])(
    'says why a follow failed in words of its own, the server writing %s',
    (reason, key) => {
      expect(followFailureKey({ reason })).toBe(
        `aiSkills.follow.reasons.${key}`
      );
    }
  );

  // Only a follow that could not fetch or read production's answer stopped
  // before its first item; one interrupted or stopped on an unforeseen
  // error may have written some.
  it.each([
    ['not_configured', true],
    ['unreachable', true],
    ['unreadable', true],
    ['interrupted', false],
    ['failed', false],
    ['something new', false],
    [undefined, false],
  ])('says whether a follow failing on %s wrote nothing', (reason, nothing) => {
    expect(followWroteNothing({ reason })).toBe(nothing);
  });

  it('says who followed: a person, or the night', () => {
    expect(followLastKey({ trigger: 'manual', by: 'Alice' })).toBe(
      'aiSkills.follow.last'
    );
    expect(followLastKey({ trigger: 'night', by: '' })).toBe(
      'aiSkills.follow.lastNight'
    );
  });

  it.each([
    ['fr', 'Production et copies'],
    ['en', 'Production and copies'],
  ])('names its tab as the glossary names a copy, in %s', (l, name) => {
    const messages = require(`~/helpers/locales/${l}.js`).default;
    expect(messages.aiSkills.tabs.sync).toBe(name);
  });

  it.each(['en', 'fr'])('has its words in %s', (l) => {
    const locale = fs.readFileSync(
      path.join(__dirname, `../../../packages/ui/helpers/locales/${l}.js`),
      'utf8'
    );
    const start = locale.indexOf('follow: {');
    expect(start).toBeGreaterThan(-1);
    const section = locale.slice(start, locale.indexOf('\n    },', start));
    [
      'title',
      'now',
      'never',
      'last',
      'lastNight',
      'nightlyOn',
      'nightlyOff',
      'lock',
      'lockNight',
      'alreadyRunning',
      'donePartial',
      'partialHint',
      'itemFailed',
      'movedLabel',
      'keptLabel',
      'productionChanged',
      'removedLabel',
      'removedDraft',
      'removedVersion',
      'removedItem',
      'missing_expertises',
      'succeeded',
      'partial',
      'failed',
      ...FOLLOW_OUTCOMES,
      ...FOLLOW_FAILURE_REASONS,
      'unknown',
    ].forEach((key) => expect(section).toMatch(new RegExp(`\\b${key}:`)));
  });
});
