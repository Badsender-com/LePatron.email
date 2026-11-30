'use strict';

/**
 * What the end of a correction says (board a5) and which main buttons its
 * foot offers (boards a4, a5), read from the session's state alone (ADR 0011,
 * ADR 0020).
 */

const {
  summaryShown,
  tallyOf,
  blocksReadOf,
  readSummaryOf,
  footerOf,
} = require('../../../packages/editor/src/js/vue/components/ai-panel/corrections-summary');
const fr = require('../../../public/lang/badsender-fr.js');
const en = require('../../../public/lang/badsender-en.js');

const t = (key, params = {}) =>
  Object.keys(params).reduce((s, k) => `${s} ${params[k]}`, key);

const correction = (id, status = 'pending', extra = {}) => ({
  id,
  status,
  ...extra,
});

const stateOf = (extra = {}) => ({
  target: { kind: 'email' },
  corrections: [],
  isLoading: false,
  done: true,
  stopped: false,
  error: null,
  progress: { done: 3, total: 3 },
  failedBlocks: [],
  leftOut: null,
  tooLong: 0,
  dropped: 0,
  ...extra,
});

const ids = (buttons) => buttons.map((button) => button.id);

describe('the summary of a correction', () => {
  it('shows once everything is answered, unless the list is asked again', () => {
    const answered = stateOf({ corrections: [correction(1, 'ignored')] });
    expect(summaryShown(answered, false)).toBe(true);
    expect(summaryShown(answered, true)).toBe(false);
    expect(summaryShown(stateOf({ corrections: [correction(1)] }), false)).toBe(
      false
    );
    expect(summaryShown(stateOf(), false)).toBe(false);
  });

  it('counts what became of the corrections, those set aside among them', () => {
    const { done } = tallyOf(
      stateOf({
        corrections: [
          correction(1, 'accepted'),
          correction(2, 'accepted'),
          correction(3, 'ignored'),
          correction(4, 'stale'),
        ],
        dropped: 1,
      })
    );
    expect(done).toEqual([
      ['ai-panel-tally-accepted', 2],
      ['ai-panel-tally-ignored', 1],
      ['ai-panel-tally-stale', 1],
      ['ai-panel-tally-dropped', 1],
    ]);
  });

  it('counts what was not read: sample text, too long, not analysed, failed', () => {
    const { unread } = tallyOf(
      stateOf({
        leftOut: { sample: 2 },
        tooLong: 1,
        progress: { done: 3, total: 5 },
        failedBlocks: ['b1'],
        dropped: 4,
      })
    );
    expect(unread).toEqual([
      ['ai-panel-tally-sample', 2],
      ['ai-panel-tally-too-long', 1],
      ['ai-panel-tally-not-analysed', 2],
      ['ai-panel-tally-failed', 1],
    ]);
  });

  it('counts the blocks read, those that failed left out', () => {
    expect(
      blocksReadOf(
        stateOf({ progress: { done: 5, total: 8 }, failedBlocks: ['b'] })
      )
    ).toBe(4);
    expect(blocksReadOf(stateOf({ progress: null }))).toBe(0);
  });

  it('says the blocks and the fields read on the whole email, the fields alone elsewhere (board a5)', () => {
    const tCount = (key, count) => `${key} ${count}`;
    expect(
      readSummaryOf(
        stateOf({ progress: { done: 3, total: 3 }, fieldsRead: 27 }),
        tCount
      )
    ).toBe('ai-panel-blocks-count 3, ai-panel-fields-read 27');
    expect(
      readSummaryOf(stateOf({ progress: null, fieldsRead: 2 }), tCount)
    ).toBe('ai-panel-fields-read 2');
  });

  it('says nothing read with its own words: « 0 champ relu », « 0 bloc »', () => {
    const tCount = (key, count) => `${key} ${count}`;
    expect(
      readSummaryOf(
        stateOf({ progress: { done: 0, total: 3 }, fieldsRead: 0 }),
        tCount
      )
    ).toBe('ai-panel-blocks-count-zero 0, ai-panel-fields-read-zero 0');
  });

  it('has the words of nothing read in both languages', () => {
    expect(fr['ai-panel-fields-read-zero']).toBe('0 champ relu');
    expect(fr['ai-panel-blocks-count-zero']).toBe('0 bloc');
    expect(en['ai-panel-fields-read-zero']).toBe('0 fields read');
    expect(en['ai-panel-blocks-count-zero']).toBe('0 blocks');
  });
});

describe('the foot of a correction', () => {
  const foot = (state, summary = false) =>
    footerOf(stateOf(state), { summary, t });

  it('offers « Tout accepter (N) » from two corrections to accept, during the analysis too (board a4)', () => {
    const loading = {
      isLoading: true,
      done: false,
      progress: { done: 1, total: 3 },
    };
    expect(ids(foot({ ...loading, corrections: [correction(1)] }))).toEqual([
      'stop',
    ]);
    const two = foot({
      ...loading,
      corrections: [correction(1), correction(2)],
    });
    expect(ids(two)).toEqual(['stop', 'accept-all']);
    expect(two[1].label).toBe('ai-panel-accept-all-count 2');
  });

  it('never offers it for one correction, which « Accepter » takes already', () => {
    expect(ids(foot({ corrections: [correction(1)] }))).toEqual(['done']);
  });

  it('leaves the rewrites out of the count, and says so', () => {
    const buttons = foot({
      corrections: [
        correction(1),
        correction(2),
        correction(3, 'pending', { rewrite: true }),
      ],
    });
    expect(buttons[0].label).toBe('ai-panel-accept-all-but-rewrites');
    expect(
      ids(
        foot({
          corrections: [
            correction(1),
            correction(2, 'pending', { rewrite: true }),
          ],
        })
      )
    ).toEqual(['done']);
  });

  it('offers no « Arrêter » once the analysis is stopped', () => {
    expect(ids(foot({ isLoading: true, stopped: true }))).toEqual([]);
  });

  it('closes with « Revoir » and « Terminé » on the summary (board a5)', () => {
    expect(
      ids(foot({ corrections: [correction(1, 'accepted')] }, true))
    ).toEqual(['review', 'done']);
  });

  it('offers nothing after an error with no correction: « Relancer » is in the steps', () => {
    expect(foot({ error: 'ai-panel-error', done: false })).toEqual([]);
  });
});
