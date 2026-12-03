'use strict';

/**
 * The backfill of the company of the logs written before a log held one
 * (ADR 0030): the company of the user who made the call, set once, in
 * batches, skipping the logs without a user and the ones whose user is gone
 * or has no company. Real MongoDB (tests/helpers/activity-database.js).
 *
 * Interface:
 *   scripts/activity-logs-company-backfill.js backfillLogCompanies({ batch })
 *     -> { updated, userGone, userWithoutCompany, withoutUser }
 */

const {
  describeOnMongo,
  connect,
  buildIndexes,
  disconnect,
} = require('../helpers/activity-database.js');

jest.setTimeout(30000);

describeOnMongo('the backfill of the company of the logs', () => {
  let mongoose;
  let Logs;
  let backfillLogCompanies;
  let main;
  let ids;
  const updatedAt = new Date('2025-01-02T03:04:05Z');

  beforeEach(async () => {
    mongoose = await connect();
    const { ObjectId } = mongoose.Types;
    ({ Logs } = require('../../packages/server/common/models.common.js'));
    ({
      backfillLogCompanies,
      main,
    } = require('../../scripts/activity-logs-company-backfill.js'));
    await buildIndexes(Logs);
    ids = {
      companyA: new ObjectId(),
      companyB: new ObjectId(),
      ana: new ObjectId(),
      bob: new ObjectId(),
      carl: new ObjectId(),
      gone: new ObjectId(),
    };
    const db = mongoose.connection.db;
    await db.collection('users').insertMany([
      { _id: ids.ana, email: 'ana@a.test', _company: ids.companyA },
      { _id: ids.bob, email: 'bob@b.test', _company: ids.companyB },
      // No company.
      { _id: ids.carl, email: 'carl@c.test' },
    ]);
    const log = (fields) => ({
      query: '{}',
      responseStatus: 502,
      response: '{}',
      createdAt: updatedAt,
      updatedAt,
      ...fields,
    });
    await db.collection('logs').insertMany([
      ...Array.from({ length: 5 }, () => log({ _user: ids.ana })),
      ...Array.from({ length: 2 }, () => log({ _user: ids.bob })),
      log({ _user: ids.carl }),
      log({ _user: ids.gone }),
      log({ _user: null }),
      log({}),
      // Already backfilled, or written by createLog since: left as it is.
      log({ _user: ids.ana, _company: ids.companyB }),
    ]);
  });

  afterEach(async () => {
    await mongoose.connection.dropDatabase();
    await disconnect(mongoose);
  });

  const companiesOf = async (user) =>
    (await Logs.collection.find({ _user: user }).toArray()).map((log) =>
      log._company ? String(log._company) : null
    );

  it("sets the company of each log from its user's, batch after batch, and counts what it skipped", async () => {
    expect(await backfillLogCompanies({ batch: 2 })).toEqual({
      updated: 7,
      userGone: 1,
      userWithoutCompany: 1,
      withoutUser: 2,
    });
    expect((await companiesOf(ids.ana)).sort()).toEqual(
      [...Array(5).fill(String(ids.companyA)), String(ids.companyB)].sort()
    );
    expect(await companiesOf(ids.bob)).toEqual([
      String(ids.companyB),
      String(ids.companyB),
    ]);
    expect(await companiesOf(ids.carl)).toEqual([null]);
    expect(await companiesOf(ids.gone)).toEqual([null]);
    expect(await Logs.collection.countDocuments({ _company: null })).toBe(4);
  });

  it('changes nothing when it runs again', async () => {
    await backfillLogCompanies({ batch: 3 });
    const before = await Logs.collection.find({}).sort({ _id: 1 }).toArray();
    expect(await backfillLogCompanies({ batch: 3 })).toEqual({
      updated: 0,
      userGone: 1,
      userWithoutCompany: 1,
      withoutUser: 2,
    });
    expect(await Logs.collection.find({}).sort({ _id: 1 }).toArray()).toEqual(
      before
    );
  });

  it('keeps the dates of the logs', async () => {
    await backfillLogCompanies();
    const dates = await Logs.collection.distinct('updatedAt');
    expect(dates).toEqual([updatedAt]);
  });

  it('lists the backfilled logs of a company on the Activity page', async () => {
    const {
      listLogs,
    } = require('../../packages/server/activity/activity.service.js');
    const companyA = String(ids.companyA);
    expect((await listLogs({ companyId: companyA })).items).toHaveLength(0);
    await backfillLogCompanies();
    expect((await listLogs({ companyId: companyA })).items).toHaveLength(5);
  });

  it('refuses a batch size that is not a positive integer', async () => {
    await expect(backfillLogCompanies({ batch: 0 })).rejects.toThrow(/batch/);
    await expect(backfillLogCompanies({ batch: 1.5 })).rejects.toThrow(/batch/);
  });

  it('exits 0 on success and 1 on failure, on the open connection', async () => {
    const log = jest.spyOn(console, 'log').mockImplementation(() => {});
    const error = jest.spyOn(console, 'error').mockImplementation(() => {});
    try {
      expect(await main({ argv: ['--batch', '4'] })).toBe(0);
      expect(log.mock.calls[0][0]).toMatch(/given their company: 7/);
      expect(await main({ argv: ['--batch', 'many'] })).toBe(1);
    } finally {
      log.mockRestore();
      error.mockRestore();
    }
  });
});
