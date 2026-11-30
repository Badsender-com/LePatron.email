'use strict';

/**
 * The sign-in events (epic #1642, ADR 0030): one record per sign-in, ids and
 * date only, written next to `updateSessionTracking` in the same `try/catch`,
 * so that a failing write never fails a sign-in. The bootstrap account has no
 * document and is not tracked.
 */

jest.mock('../../../packages/server/common/models.common.js', () => {
  const { createStore } = require('../../helpers/fake-user-models.js');
  const store = createStore();
  const events = [];
  const SignInEvents = {
    events,
    create: jest.fn(async (doc) => {
      events.push({ ...doc, createdAt: new Date() });
    }),
  };
  return {
    Users: store.Users,
    Groups: store.Groups,
    SignInEvents,
    __store: store,
  };
});
jest.mock('../../../packages/server/utils/logger.js', () => ({
  log: jest.fn(),
  info: jest.fn(),
  warn: jest.fn(),
  error: jest.fn(),
}));

const {
  __store: store,
  SignInEvents,
} = require('../../../packages/server/common/models.common.js');
const {
  updateSessionTracking,
} = require('../../../packages/server/account/session-tracking.helper.js');
const {
  ALICE,
  CAROL,
  DAVE,
  PLATFORM_GROUP,
  GROUPS,
  USERS,
  actorFrom,
  bootstrap,
} = require('../../helpers/super-admin-fixtures.js');

const actor = (id) => actorFrom(store.userRecord(id));
const loginRequest = (sessionID = 'sess-new') => ({
  sessionID,
  ip: '203.0.113.7',
  connection: {},
  get: () => 'jest',
});

beforeEach(() => {
  SignInEvents.events.length = 0;
  SignInEvents.create.mockClear();
  store.seed({ groups: GROUPS, users: USERS });
});

// Turned on by #1645 (sign-in events: journal written at sign-in)
describe('a sign-in writes a sign-in event', () => {
  it('writes one event with the user and the company', async () => {
    await updateSessionTracking(loginRequest(), actor(DAVE));

    expect(SignInEvents.events).toHaveLength(1);
    expect(String(SignInEvents.events[0]._user)).toBe(DAVE);
    expect(String(SignInEvents.events[0]._company)).toBe(PLATFORM_GROUP);
  });

  it('writes one event per sign-in: two sign-ins, two events', async () => {
    await updateSessionTracking(loginRequest('s1'), actor(DAVE));
    await updateSessionTracking(loginRequest('s2'), actor(DAVE));

    expect(SignInEvents.events).toHaveLength(2);
  });

  it('records ids and a date only: no email, no address, no user agent', async () => {
    await updateSessionTracking(loginRequest(), actor(CAROL));

    const [event] = SignInEvents.events;
    expect(Object.keys(event).sort()).toEqual(
      ['_company', '_user', 'createdAt'].sort()
    );
  });

  it('tracks a persisted super admin like any user', async () => {
    await updateSessionTracking(loginRequest(), actor(ALICE));

    expect(SignInEvents.events).toHaveLength(1);
  });

  it('does not track the bootstrap account, which has no document', async () => {
    await updateSessionTracking(loginRequest(), { ...bootstrap });

    expect(SignInEvents.create).not.toHaveBeenCalled();
  });
});

// Turned on by #1645
describe('a sign-in event never breaks a sign-in', () => {
  it('resolves when the write fails, and still records the session', async () => {
    SignInEvents.create.mockRejectedValueOnce(new Error('journal is down'));

    await expect(
      updateSessionTracking(loginRequest('sess-new'), actor(DAVE))
    ).resolves.toBeUndefined();

    expect(store.userRecord(DAVE).activeSessionId).toBe('sess-new');
  });

  it('logs the failure for the operator', async () => {
    const logger = require('../../../packages/server/utils/logger.js');
    SignInEvents.create.mockRejectedValueOnce(new Error('journal is down'));

    await updateSessionTracking(loginRequest(), actor(DAVE));

    expect(logger.error).toHaveBeenCalled();
  });

  it('does not wait on a write that never answers longer than the sign-in needs', async () => {
    // A write that hangs must not hold the sign-in: the event is written
    // without being awaited past the tracking itself.
    SignInEvents.create.mockImplementationOnce(() => new Promise(() => {}));

    const outcome = await Promise.race([
      updateSessionTracking(loginRequest(), actor(DAVE)).then(() => 'done'),
      new Promise((resolve) => setTimeout(() => resolve('hung'), 500)),
    ]);

    expect(outcome).toBe('done');
  });
});

// Turned on by #1645
describe('the sign-in event collection', () => {
  let schema;

  beforeAll(() => {
    schema = require('../../../packages/server/activity/sign-in-event.schema.js');
  });

  const indexOf = (fields) =>
    schema
      .indexes()
      .find(([spec]) => JSON.stringify(spec) === JSON.stringify(fields));

  it('expires an event after 24 months (730 days)', () => {
    const [, options] = indexOf({ createdAt: 1 });
    expect(options.expireAfterSeconds).toBe(60 * 60 * 24 * 730);
  });

  it('is indexed by company, date and user, so that the active users of a company are counted from the index alone', () => {
    expect(indexOf({ _company: 1, createdAt: 1, _user: 1 })).toBeDefined();
  });

  it('holds ids and a date only', () => {
    expect(Object.keys(schema.paths).sort()).toEqual(
      ['_company', '_id', '_user', 'createdAt'].sort()
    );
  });
});
