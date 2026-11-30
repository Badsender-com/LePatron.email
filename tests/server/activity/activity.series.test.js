'use strict';

/**
 * The series of a company, through the service, on a real MongoDB seeded
 * with the shared fixture (epic #1642, ADR 0030). Expected figures are the
 * ones counted by hand in tests/helpers/activity-fixtures.js.
 *
 * Runs only with ACTIVITY_TEST_MONGO_URI set (tests/helpers/activity-database.js);
 * the ticket that turns a block on changes `describe.skip` into
 * `describeOnMongo`.
 */

const {
  describeOnMongo,
  connect,
  seedFixture,
  disconnect,
} = require('../../helpers/activity-database.js');
const fixture = require('../../helpers/activity-fixtures.js');

const FIXED_NOW = new Date('2026-04-15T12:00:00Z');
let mongoose;
let getCompanySummary;

const byMonth = (summary, metric) =>
  Object.fromEntries(summary.months.map((row) => [row.month, row[metric]]));

// Turned on by #1646 (emails and templates), #1647 (custom blocks, active users)
describeOnMongo('the series of a company', () => {
  beforeAll(async () => {
    mongoose = await connect();
    await seedFixture(mongoose, fixture);
    ({
      getCompanySummary,
    } = require('../../../packages/server/activity/activity.service.js'));
  });

  afterAll(() => disconnect(mongoose));

  const summaryOf = (companyId) =>
    getCompanySummary({
      companyId,
      from: '2026-01',
      to: '2026-04',
      now: FIXED_NOW,
    });

  it('returns one row per month of the period, empty months included', async () => {
    const summary = await summaryOf(fixture.COMPANY_A);
    expect(summary.months.map((row) => row.month)).toEqual([
      '2026-01',
      '2026-02',
      '2026-03',
      '2026-04',
    ]);
  });

  it('counts the emails created in each month, in Paris months', async () => {
    // m2 (23:30 UTC on 28 February) is March; m4 (22:30 UTC on 31 March) is April.
    const summary = await summaryOf(fixture.COMPANY_A);
    expect(byMonth(summary, 'emails')).toEqual(fixture.EXPECTED_A.emails);
  });

  it('counts the templates available to the company, whatever the period', async () => {
    const summary = await summaryOf(fixture.COMPANY_A);
    expect(summary.templatesAvailable).toBe(
      fixture.EXPECTED_A.templatesAvailable
    );
    // Another period does not change it: Promo was added in March, Newsletter
    // in January.
    const short = await getCompanySummary({
      companyId: fixture.COMPANY_A,
      from: '2026-04',
      to: '2026-04',
      now: FIXED_NOW,
    });
    expect(short.templatesAvailable).toBe(
      fixture.EXPECTED_A.templatesAvailable
    );
    expect(short.months[0]).not.toHaveProperty('templates');
  });

  it('counts the templates of the company asked only', async () => {
    const summary = await summaryOf(fixture.COMPANY_B);
    expect(summary.templatesAvailable).toBe(
      fixture.EXPECTED_B.templatesAvailable
    );
  });

  it('counts the custom blocks created in each month (#1647)', async () => {
    const summary = await summaryOf(fixture.COMPANY_A);
    expect(byMonth(summary, 'customBlocks')).toEqual(
      fixture.EXPECTED_A.customBlocks
    );
  });

  it('narrows the custom blocks and the emails to a template, not the sign-ins nor the templates', async () => {
    const summary = await getCompanySummary({
      companyId: fixture.COMPANY_A,
      templateId: fixture.TEMPLATE_A1,
      from: '2026-01',
      to: '2026-04',
      now: FIXED_NOW,
    });
    // b1 (March) and b3 (April) are on Newsletter, b2 (March) is on Promo.
    expect(byMonth(summary, 'customBlocks')).toEqual({
      '2026-01': 0,
      '2026-02': 0,
      '2026-03': 1,
      '2026-04': 1,
    });
    expect(byMonth(summary, 'emails')).toEqual(
      fixture.EXPECTED_A_BY_TEMPLATE[fixture.TEMPLATE_A1]
    );
    expect(byMonth(summary, 'activeUsers')).toEqual(
      fixture.EXPECTED_A.activeUsers
    );
    expect(summary.templatesAvailable).toBe(
      fixture.EXPECTED_A.templatesAvailable
    );
  });

  it('counts the emails of the other template when it is the one asked', async () => {
    const summary = await getCompanySummary({
      companyId: fixture.COMPANY_A,
      templateId: fixture.TEMPLATE_A2,
      from: '2026-01',
      to: '2026-04',
      now: FIXED_NOW,
    });
    expect(byMonth(summary, 'emails')).toEqual(
      fixture.EXPECTED_A_BY_TEMPLATE[fixture.TEMPLATE_A2]
    );
  });

  it.each([
    ['of another company', fixture.TEMPLATE_B1],
    ['that does not exist', '507f1f77bcf86cd799439c99'],
  ])(
    'refuses a template %s the same way, telling nothing about it',
    async (_name, templateId) => {
      const refused = await getCompanySummary({
        companyId: fixture.COMPANY_A,
        templateId,
        from: '2026-01',
        to: '2026-04',
        now: FIXED_NOW,
      }).catch((error) => error);
      expect(refused.status).toBe(404);
      expect(refused.message).toBe('TEMPLATE_NOT_FOUND');
    }
  );

  it('lists the templates of the company, to filter on', async () => {
    const summary = await summaryOf(fixture.COMPANY_A);
    expect(summary.templateOptions.map((t) => t.name).sort()).toEqual([
      'Newsletter',
      'Promo',
    ]);
  });

  it('refuses a template id that is not a string id', async () => {
    await expect(
      getCompanySummary({
        companyId: fixture.COMPANY_A,
        templateId: { $ne: null },
        from: '2026-01',
        to: '2026-04',
        now: FIXED_NOW,
      })
    ).rejects.toThrow();
  });

  it('counts a user once however many times they signed in the month (#1647)', async () => {
    // A1 signed in three times in March, A2 once, A3 at 23:30 UTC on 28 February.
    const summary = await summaryOf(fixture.COMPANY_A);
    expect(byMonth(summary, 'activeUsers')).toEqual(
      fixture.EXPECTED_A.activeUsers
    );
  });

  it('counts the figures of the company asked, not of another, and ignores the mailings without a company', async () => {
    const summary = await summaryOf(fixture.COMPANY_B);
    expect(byMonth(summary, 'emails')['2026-03']).toBe(
      fixture.EXPECTED_B.emails['2026-03']
    );
  });

  it('says on which day the sign-in history starts (#1647)', async () => {
    const summary = await summaryOf(fixture.COMPANY_A);
    expect(summary.activeUsersHistoryStartsOn).toEqual(
      new Date('2026-02-28T23:30:00Z')
    );
  });

  it('says there is no history when the company has no sign-in event (#1647)', async () => {
    const summary = await summaryOf('507f1f77bcf86cd799439c01');
    expect(summary.activeUsersHistoryStartsOn).toBeNull();
    expect(summary.months.every((row) => row.activeUsers === 0)).toBe(true);
  });

  it('refuses a company id that is not a string', async () => {
    await expect(
      getCompanySummary({
        companyId: { $ne: null },
        from: '2026-01',
        to: '2026-04',
        now: FIXED_NOW,
      })
    ).rejects.toThrow();
  });

  it('refuses a period above the safety limit, and one that ends before it starts or in the future', async () => {
    await expect(
      getCompanySummary({
        companyId: fixture.COMPANY_A,
        from: '2006-04',
        to: '2026-04',
        now: FIXED_NOW,
      })
    ).rejects.toThrow();
    for (const [from, to] of [
      ['2026-03', '2026-01'],
      ['2026-04', '2026-05'],
    ]) {
      await expect(
        getCompanySummary({
          companyId: fixture.COMPANY_A,
          from,
          to,
          now: FIXED_NOW,
        })
      ).rejects.toThrow();
    }
  });
});
