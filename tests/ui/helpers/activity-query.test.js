const {
  periodFromQuery,
  periodToQuery,
  platformFiltersFromQuery,
  platformFiltersToQuery,
  withFilters,
  sameQuery,
} = require('../../../packages/ui/helpers/activity-query.js');

const NOW = new Date('2026-12-03T12:00:00Z');
const ID = 'a'.repeat(24);

describe('the filters of the Activity page in its address', () => {
  it('opens the current month when the address names no period, or one it does not know', () => {
    expect(periodFromQuery({}, NOW)).toEqual({
      preset: 'current',
      from: '2026-12',
      to: '2026-12',
    });
    expect(periodFromQuery({ period: 'nope' }, NOW).preset).toBe('current');
  });

  it('takes a shortcut, and a custom range the page accepts', () => {
    expect(periodFromQuery({ period: 'year' }, NOW)).toEqual({
      preset: 'year',
      from: '2026-01',
      to: '2026-12',
    });
    expect(
      periodFromQuery({ period: 'custom', from: '2026-03', to: '2026-05' }, NOW)
    ).toEqual({ preset: 'custom', from: '2026-03', to: '2026-05' });
  });

  it('refuses a custom range the page would refuse', () => {
    expect(
      periodFromQuery({ period: 'custom', from: '2026-05', to: '2026-03' }, NOW)
        .preset
    ).toBe('current');
    expect(periodFromQuery({ period: 'custom' }, NOW).preset).toBe('current');
  });

  it('writes nothing for the default period, the bounds for a custom one only', () => {
    expect(periodToQuery({ preset: 'current' })).toEqual({});
    expect(periodToQuery({ preset: 'year', from: 'x', to: 'y' })).toEqual({
      period: 'year',
    });
    expect(
      periodToQuery({ preset: 'custom', from: '2026-03', to: '2026-05' })
    ).toEqual({ period: 'custom', from: '2026-03', to: '2026-05' });
  });

  it('keeps known statuses and company ids, the defaults otherwise', () => {
    expect(platformFiltersFromQuery({})).toEqual({
      statuses: ['active'],
      companies: ['__all__'],
    });
    expect(
      platformFiltersFromQuery({
        status: 'demo,bogus',
        companies: `${ID},$where`,
      })
    ).toEqual({ statuses: ['demo'], companies: [ID] });
  });

  it('writes nothing for the default filters', () => {
    expect(
      platformFiltersToQuery({ statuses: ['active'], companies: ['__all__'] })
    ).toEqual({});
    expect(
      platformFiltersToQuery({ statuses: ['active', 'demo'], companies: [ID] })
    ).toEqual({ status: 'active,demo', companies: ID });
  });

  it('replaces one group of keys and keeps the others', () => {
    expect(
      withFilters(
        { companyId: 'c', status: 'demo', period: 'year' },
        ['status', 'companies'],
        { companies: ID }
      )
    ).toEqual({ companyId: 'c', period: 'year', companies: ID });
  });

  it('compares two queries by their values', () => {
    expect(sameQuery({ a: '1' }, { a: '1' })).toBe(true);
    expect(sameQuery({ a: '1' }, { a: '1', b: '2' })).toBe(false);
  });
});
