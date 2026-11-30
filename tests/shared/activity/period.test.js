'use strict';

// The period of the Activity page, computed once for the server and the UI
// (packages/shared/activity/period.js). Months are Paris calendar months.

const period = require('../../../packages/shared/activity/period.js');

const { PRESETS } = period;
const at = (iso) => new Date(iso);

describe('the months of a period', () => {
  it('names the Paris month of an instant, not the UTC one', () => {
    // 23:30 UTC on 28 February is 00:30 on 1 March in Paris.
    expect(period.monthOf(at('2026-02-28T23:30:00Z'))).toBe('2026-03');
    expect(period.monthOf(at('2026-01-31T22:30:00Z'))).toBe('2026-01');
  });

  it('adds and removes months across a year end', () => {
    expect(period.addMonths('2025-11', 3)).toBe('2026-02');
    expect(period.addMonths('2026-01', -1)).toBe('2025-12');
    // The next month by default.
    expect(period.addMonths('2025-12')).toBe('2026-01');
    expect(period.addMonths('2026-03', -26)).toBe('2024-01');
  });

  it('lists the months of a range, both ends included', () => {
    expect(period.monthsBetween('2025-11', '2026-02')).toEqual([
      '2025-11',
      '2025-12',
      '2026-01',
      '2026-02',
    ]);
    expect(period.monthsBetween('2026-04', '2026-04')).toEqual(['2026-04']);
    expect(period.monthCount('2024-12', '2026-11')).toBe(24);
  });
});

describe('the shortcuts', () => {
  const NOW = at('2026-04-15T12:00:00Z');
  const range = (preset, now = NOW) => period.presetRange(preset, now);

  it.each([
    [PRESETS.CURRENT, '2026-04', '2026-04'],
    [PRESETS.PREVIOUS, '2026-03', '2026-03'],
    [PRESETS.THREE, '2026-02', '2026-04'],
    [PRESETS.SIX, '2025-11', '2026-04'],
    [PRESETS.YEAR, '2026-01', '2026-04'],
    [PRESETS.PREVIOUS_YEAR, '2025-01', '2025-12'],
    [PRESETS.ALL, '2024-05', '2026-04'],
  ])('%s is %s to %s', (preset, from, to) => {
    expect(range(preset)).toEqual({ from, to });
  });

  it('goes back over the year end in January', () => {
    const january = at('2026-01-10T12:00:00Z');
    expect(range(PRESETS.PREVIOUS, january)).toEqual({
      from: '2025-12',
      to: '2025-12',
    });
    expect(range(PRESETS.YEAR, january)).toEqual({
      from: '2026-01',
      to: '2026-01',
    });
    expect(range(PRESETS.THREE, january)).toEqual({
      from: '2025-11',
      to: '2026-01',
    });
    expect(range(PRESETS.PREVIOUS_YEAR, january)).toEqual({
      from: '2025-01',
      to: '2025-12',
    });
  });

  it('follows the Paris month at midnight', () => {
    // 23:30 UTC on 31 March is already April in Paris (summer time).
    expect(range(PRESETS.CURRENT, at('2026-03-31T23:30:00Z')).to).toBe(
      '2026-04'
    );
  });

  it('never goes beyond 24 months', () => {
    Object.values(PRESETS)
      .filter((preset) => preset !== PRESETS.CUSTOM)
      .forEach((preset) => {
        const { from, to } = range(preset);
        expect(period.monthCount(from, to)).toBeLessThanOrEqual(
          period.MAX_MONTHS
        );
      });
  });
});

describe('what makes a range unreadable', () => {
  const NOW = at('2026-04-15T12:00:00Z');
  const problem = (from, to) => period.rangeProblem(from, to, NOW);

  it('accepts a range of one month, of 24 months, and the current month', () => {
    expect(problem('2026-04', '2026-04')).toBeNull();
    expect(problem('2024-05', '2026-04')).toBeNull();
  });

  it.each([
    ['2026-13', '2026-13', 'format'],
    ['2026-1', '2026-02', 'format'],
    [undefined, '2026-02', 'format'],
    [{ $ne: 'x' }, '2026-02', 'format'],
    ['2026-03', '2026-02', 'order'],
    ['2026-04', '2026-05', 'future'],
    ['2024-04', '2026-04', 'tooLong'],
  ])('refuses %s to %s: %s', (from, to, why) => {
    expect(problem(from, to)).toBe(why);
  });
});

describe('the days of a month', () => {
  it('counts the days of the calendar months, leap years included', () => {
    expect(period.daysInMonth('2026-01')).toBe(31);
    expect(period.daysInMonth('2026-02')).toBe(28);
    expect(period.daysInMonth('2028-02')).toBe(29);
    expect(period.daysInMonth('2026-04')).toBe(30);
    expect(period.daysInMonth('2025-12')).toBe(31);
  });

  it('names the Paris day of an instant', () => {
    // 22:30 UTC on 31 March is already 1 April in Paris (summer time).
    expect(period.dayOf(at('2026-03-31T22:30:00Z'))).toBe(1);
    expect(period.dayOf(at('2026-01-31T22:30:00Z'))).toBe(31);
  });

  it('shows a past month whole and the current month up to today', () => {
    const now = at('2026-04-15T12:00:00Z');
    expect(period.daysShown('2026-03', now)).toBe(31);
    expect(period.daysShown('2026-04', now)).toBe(15);
  });
});
