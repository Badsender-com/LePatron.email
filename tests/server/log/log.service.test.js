'use strict';

/**
 * Who a log of a failed ESP call belongs to. The Activity page reads the logs
 * of a company through its users, so a log written without the user who made
 * the call is in no company. Runs on a real MongoDB (ACTIVITY_TEST_MONGO_URI,
 * see tests/helpers/activity-database.js).
 */

const {
  describeOnMongo,
  connect,
  buildIndexes,
  disconnect,
} = require('../../helpers/activity-database.js');

jest.setTimeout(30000);

describeOnMongo('the user of a log of a failed ESP call', () => {
  let mongoose;
  let Users;
  let Logs;
  let createLog;
  let AdobeProvider;
  let listLogs;
  const company = () => new mongoose.Types.ObjectId();
  const [companyA, companyB] = [
    '5f0000000000000000000a01',
    '5f0000000000000000000b01',
  ];
  let ana;
  let bob;

  beforeAll(async () => {
    mongoose = await connect();
    ({
      Users,
      Logs,
    } = require('../../../packages/server/common/models.common.js'));
    ({ createLog } = require('../../../packages/server/log/log.service.js'));
    AdobeProvider = require('../../../packages/server/esp/adobe/adobeProvider.js');
    ({
      listLogs,
    } = require('../../../packages/server/activity/activity.service.js'));
    await buildIndexes(Logs);
    await buildIndexes(Users);
    const ids = [company(), company()];
    [ana, bob] = ids.map((id) => id);
    await Users.collection.insertMany([
      {
        _id: ana,
        email: 'ana@a.test',
        _company: new mongoose.Types.ObjectId(companyA),
      },
      {
        _id: bob,
        email: 'bob@b.test',
        _company: new mongoose.Types.ObjectId(companyB),
      },
    ]);
  });

  afterAll(() => disconnect(mongoose));

  beforeEach(() => Logs.deleteMany({}));

  // Mongoose 5.13 casts an undefined id to null: it matches no user. The old
  // createLog relied on that; it no longer looks anything up without an id.
  it('documents what findOneForApi returns for an undefined id', async () => {
    expect(await Users.findOneForApi({ _id: undefined })).toBeNull();
  });

  it('writes the log of the user who made the call', async () => {
    const log = await createLog(
      { query: '{}', responseStatus: 502, response: '{}' },
      ana
    );
    const stored = await Logs.collection.findOne({ _id: log._id });
    expect(String(stored._user)).toBe(String(ana));
  });

  it.each([undefined, null, ''])(
    'writes a log without a user when the user id is %p, whatever users exist',
    async (userId) => {
      const log = await createLog(
        { query: '{}', responseStatus: 500, response: '{}' },
        userId
      );
      const stored = await Logs.collection.findOne({ _id: log._id });
      expect(stored._user).toBeNull();
    }
  );

  it('writes no user for an id that is no user', async () => {
    const log = await createLog(
      { query: '{}', responseStatus: 500, response: '{}' },
      company()
    );
    expect((await Logs.collection.findOne({ _id: log._id }))._user).toBeNull();
  });

  describe('the Adobe connector', () => {
    const failure = {
      config: { url: 'https://adobe.test/soap' },
      response: { status: 502, data: { message: 'Bad gateway' } },
    };

    it('attaches the log of a failed call to the user who exports', async () => {
      const provider = new AdobeProvider({ userId: ana });
      await expect(
        provider.handleAdobeError({ ...failure }, 'ADOBE_SAVE_ERROR')
      ).rejects.toBeDefined();

      const page = await listLogs({ companyId: companyA });
      expect(page.items).toHaveLength(1);
      expect(page.items[0].responseStatus).toBe(502);
      expect((await listLogs({ companyId: companyB })).items).toHaveLength(0);
    });

    it('writes no user when the provider has none', async () => {
      const provider = new AdobeProvider({});
      await expect(
        provider.handleAdobeError({ ...failure }, 'ADOBE_SAVE_ERROR')
      ).rejects.toBeDefined();

      expect((await listLogs({ companyId: companyA })).items).toHaveLength(0);
      // Written all the same, with no user: in no company's list.
      expect(await Logs.countDocuments({ _user: null })).toBe(1);
    });
  });
});
