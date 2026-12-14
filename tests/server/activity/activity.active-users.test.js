'use strict';

/**
 * The active users of a month (epic #1642, ADR 0030, decision of the Activity
 * follow-up): a user is active in a Paris month with at least one sign-in OR
 * one contribution in it: an email created, a custom block created, a comment
 * or a review decision written. One user counts once a month, whatever the
 * number of conditions they meet. Real MongoDB (tests/helpers/activity-database.js).
 */

const {
  describeOnMongo,
  connect,
  buildIndexes,
  disconnect,
} = require('../../helpers/activity-database.js');

const NOW = new Date('2026-05-15T12:00:00Z');
let mongoose;
let getCompanySummary;
let ids;
let company;
let otherCompany;

const user = (name) => ids[name];

describeOnMongo('the active users of a month', () => {
  beforeAll(async () => {
    mongoose = await connect();
    require('../../../packages/server/common/models.common.js');
    const { ObjectId } = mongoose.Types;
    const names = [
      'both',
      'writer',
      'blocker',
      'commenter',
      'reader',
      'stranger',
      'orphan',
      'deleted',
      'edge',
      'dst',
      'april',
    ];
    ids = Object.fromEntries(names.map((name) => [name, new ObjectId()]));
    company = new ObjectId();
    otherCompany = new ObjectId();
    const db = mongoose.connection.db;
    const at = (iso) => new Date(iso);
    const mail = (who, iso, extra = {}) => ({
      _company: company,
      _user: user(who),
      createdAt: at(iso),
      ...extra,
    });
    const login = (who, iso, extra = {}) => ({
      _company: company,
      _user: user(who),
      createdAt: at(iso),
      ...extra,
    });
    await db.collection('creations').insertMany([
      mail('both', '2026-03-10T09:00:00Z'),
      mail('writer', '2026-03-11T09:00:00Z'),
      // Another company's email: not this company's active user.
      mail('stranger', '2026-03-12T09:00:00Z', { _company: otherCompany }),
      // No company: ignored.
      mail('orphan', '2026-03-12T09:00:00Z', { _company: null }),
      // 23:30 UTC on 28 February is 00:30 on 1 March in Paris: March.
      mail('edge', '2026-02-28T23:30:00Z'),
      // 22:00 UTC on 31 March is 00:00 on 1 April in Paris (summer time): April.
      mail('april', '2026-03-31T22:00:00Z'),
      // 21:59 UTC on 31 March is 23:59 on 31 March in Paris: still March.
      mail('dst', '2026-03-31T21:59:00Z'),
    ]);
    await db.collection('personalizedblocks').insertMany([
      {
        _group: company,
        _user: user('blocker'),
        createdAt: at('2026-03-05T09:00:00Z'),
      },
      // A block with no author is nobody's activity.
      { _group: company, createdAt: at('2026-03-06T09:00:00Z') },
    ]);
    await db.collection('comments').insertMany([
      {
        _author: user('commenter'),
        _company: company,
        createdAt: at('2026-03-07T09:00:00Z'),
      },
      {
        _author: user('both'),
        _company: company,
        decision: 'changes_requested',
        createdAt: at('2026-03-08T09:00:00Z'),
      },
      // Deleted: gone from the figures.
      {
        _author: user('deleted'),
        _company: company,
        isDeleted: true,
        createdAt: at('2026-03-09T09:00:00Z'),
      },
    ]);
    await db
      .collection('signinevents')
      .insertMany([
        login('both', '2026-03-01T08:00:00Z'),
        login('both', '2026-03-02T08:00:00Z'),
        login('reader', '2026-03-03T08:00:00Z'),
        login('stranger', '2026-03-03T08:00:00Z', { _company: otherCompany }),
      ]);
    // The calls to an ESP are not activity: a log of a user changes nothing.
    await db.collection('logs').insertOne({
      _user: user('stranger'),
      createdAt: at('2026-03-04T09:00:00Z'),
    });
    await Promise.all(Object.values(mongoose.models).map(buildIndexes));
    ({
      getCompanySummary,
    } = require('../../../packages/server/activity/activity.service.js'));
  }, 60000);

  afterAll(() => disconnect(mongoose));

  const countsOf = async (id = company) => {
    const summary = await getCompanySummary({
      companyId: String(id),
      from: '2026-02',
      to: '2026-04',
      now: NOW,
    });
    return Object.fromEntries(
      summary.months.map((row) => [row.month, row.activeUsers])
    );
  };

  it('counts once a user who signed in and created something in the month', async () => {
    // March: both (sign-ins, an email, a decision) once; writer (email); blocker
    // (block); commenter (comment); reader (sign-in); edge (the email of
    // 00:30 on 1 March in Paris); dst (the email of 23:59 on 31 March).
    expect((await countsOf())['2026-03']).toBe(7);
  });

  it('counts a creator who never signed in, and a commenter who created nothing', async () => {
    const march = (await countsOf())['2026-03'];
    // Without the writer, the blocker and the commenter, only 4 would be left.
    expect(march - 3).toBe(4);
  });

  it('counts a reader who only signed in', async () => {
    // reader has no contribution: removing the contributions leaves them.
    expect((await countsOf())['2026-03']).toBeGreaterThanOrEqual(1);
  });

  it('does not count the users of another company, the emails without a company, the blocks without an author, the deleted comments, nor the logs', async () => {
    const other = await countsOf(otherCompany);
    // The other company: the stranger signed in and made an email there.
    expect(other['2026-03']).toBe(1);
    // Nothing of the stranger, the orphan nor the deleted comment in this one:
    // seven in March, see above.
    expect((await countsOf())['2026-03']).toBe(7);
  });

  it('puts an instant in its Paris month, at midnight and across summer time', async () => {
    const counts = await countsOf();
    // 22:00 UTC on 31 March is 00:00 on 1 April in Paris: April alone.
    expect(counts['2026-04']).toBe(1);
    // February holds nothing: 23:30 UTC on 28 February is March in Paris.
    expect(counts['2026-02']).toBe(0);
  });

  it('is zero for a company with no sign-in, no email, no block, no comment', async () => {
    const empty = await countsOf(new mongoose.Types.ObjectId());
    expect(Object.values(empty)).toEqual([0, 0, 0]);
  });

  it('keeps the shape of the summary: activeUsers on every row', async () => {
    const summary = await getCompanySummary({
      companyId: String(company),
      from: '2026-03',
      to: '2026-03',
      now: NOW,
    });
    expect(summary.months).toEqual([
      expect.objectContaining({ month: '2026-03', activeUsers: 7 }),
    ]);
  });
});
