'use strict';

/**
 * The emails of a month by day, in the summary of a company (epic #1642,
 * ADR 0030). Real MongoDB (tests/helpers/activity-database.js): the days are
 * Paris days, whatever the UTC date of the instant, summer time included.
 */

const {
  describeOnMongo,
  connect,
  buildIndexes,
  disconnect,
} = require('../../helpers/activity-database.js');

const NOW = new Date('2026-04-15T12:00:00Z');
let mongoose;
let getCompanySummary;
let company;
let template;

const at = (iso, extra = {}) => ({
  _company: company,
  _user: new (require('mongoose').Types.ObjectId)(),
  createdAt: new Date(iso),
  ...extra,
});

describeOnMongo('the emails of a month by day', () => {
  beforeAll(async () => {
    mongoose = await connect();
    require('../../../packages/server/common/models.common.js');
    const { ObjectId } = mongoose.Types;
    company = new ObjectId();
    template = new ObjectId();
    await mongoose.connection.db.collection('wireframes').insertOne({
      _id: template,
      name: 'Daily template',
      _company: company,
      createdAt: new Date('2026-01-01T00:00:00Z'),
    });
    await mongoose.connection.db.collection('creations').insertMany([
      // 23:30 UTC on 28 February is 00:30 on 1 March in Paris: March, day 1.
      at('2026-02-28T23:30:00Z'),
      // 22:30 UTC on 31 January is 23:30 in Paris (winter): still January 31.
      at('2026-01-31T22:30:00Z'),
      // Summer time starts on 29 March 2026 at 02:00 (UTC+1 to UTC+2).
      at('2026-03-28T23:30:00Z'), // 00:30 on the 29th
      at('2026-03-29T21:59:00Z'), // 23:59 on the 29th
      at('2026-03-29T22:00:00Z'), // 00:00 on the 30th
      // Two on the 10th of March, one of them from the template.
      at('2026-03-10T09:00:00Z'),
      at('2026-03-10T10:00:00Z', { _wireframe: template }),
      // 22:30 UTC on 31 March is 00:30 on 1 April in Paris (summer): April, day 1.
      at('2026-03-31T22:30:00Z'),
      // Summer time ends on 25 October 2026 at 03:00 (UTC+2 to UTC+1).
      at('2026-10-24T22:00:00Z'), // 00:00 on the 25th
      at('2026-10-25T22:59:00Z'), // 23:59 on the 25th
      at('2026-10-25T23:00:00Z'), // 00:00 on the 26th
      // A leap year, and a month of 30 days.
      at('2028-02-29T12:00:00Z'),
      at('2026-04-12T12:00:00Z'),
    ]);
    await Promise.all(Object.values(mongoose.models).map(buildIndexes));
    ({
      getCompanySummary,
    } = require('../../../packages/server/activity/activity.service.js'));
  }, 60000);

  afterAll(() => disconnect(mongoose));

  const daysOf = async (month, params = {}, now = NOW) =>
    (
      await getCompanySummary({
        companyId: String(company),
        from: month,
        to: month,
        now,
        ...params,
      })
    ).days;
  const countOn = (days, day) => days.find((row) => row.day === day).emails;

  it('has one point per day of the month, zeros included', async () => {
    const days = await daysOf('2026-01');
    expect(days).toHaveLength(31);
    expect(days.map((row) => row.day)).toEqual(
      Array.from({ length: 31 }, (_, i) => i + 1)
    );
    expect(countOn(days, 15)).toBe(0);
  });

  it.each([
    ['2026-01', 31],
    ['2026-02', 28],
    ['2026-03', 31],
    ['2025-09', 30],
  ])('covers %s, of %i days', async (month, length) => {
    expect(await daysOf(month)).toHaveLength(length);
  });

  it('has 29 days in February of a leap year', async () => {
    const days = await daysOf('2028-02', {}, new Date('2028-03-10T12:00:00Z'));
    expect(days).toHaveLength(29);
    expect(countOn(days, 29)).toBe(1);
  });

  it('stops at today for the current month', async () => {
    const days = await daysOf('2026-04');
    expect(days).toHaveLength(15);
    expect(countOn(days, 12)).toBe(1);
    // 00:30 on 1 April in Paris, which is still 31 March in UTC.
    expect(countOn(days, 1)).toBe(1);
  });

  it('counts a day in Paris time, not in UTC', async () => {
    // 28 February 23:30 UTC is 1 March in Paris; 31 January 22:30 UTC is 31 January.
    expect(countOn(await daysOf('2026-03'), 1)).toBe(1);
    expect(countOn(await daysOf('2026-02'), 28)).toBe(0);
    expect(countOn(await daysOf('2026-01'), 31)).toBe(1);
  });

  it('keeps the day across the change to summer time', async () => {
    const days = await daysOf('2026-03');
    expect(countOn(days, 29)).toBe(2);
    expect(countOn(days, 30)).toBe(1);
  });

  it('keeps the day across the change back to winter time', async () => {
    const days = await daysOf('2026-10', {}, new Date('2026-11-05T12:00:00Z'));
    expect(countOn(days, 24)).toBe(0);
    expect(countOn(days, 25)).toBe(2);
    expect(countOn(days, 26)).toBe(1);
  });

  it('adds up to what the month holds in the monthly row', async () => {
    const summary = await getCompanySummary({
      companyId: String(company),
      from: '2026-03',
      to: '2026-03',
      now: NOW,
    });
    expect(summary.days.reduce((sum, row) => sum + row.emails, 0)).toBe(
      summary.months[0].emails
    );
  });

  it('narrows the days to a template, as the months', async () => {
    const days = await daysOf('2026-03', { templateId: String(template) });
    expect(countOn(days, 10)).toBe(1);
    expect(days.reduce((sum, row) => sum + row.emails, 0)).toBe(1);
  });

  it('sends no days for a period of several months', async () => {
    const summary = await getCompanySummary({
      companyId: String(company),
      from: '2026-01',
      to: '2026-03',
      now: NOW,
    });
    expect(summary.days).toBeNull();
  });

  it('never counts the emails of another company', async () => {
    const other = new mongoose.Types.ObjectId();
    const summary = await getCompanySummary({
      companyId: String(other),
      from: '2026-03',
      to: '2026-03',
      now: NOW,
    });
    expect(summary.days.every((row) => row.emails === 0)).toBe(true);
  });
});
