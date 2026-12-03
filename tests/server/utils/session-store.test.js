'use strict';

// The session store opens once the database answers and tries again until it
// opens; a request that comes before waits for it instead of hanging.

const {
  openSessionStore,
  deferMiddleware,
} = require('../../../packages/server/utils/session-store.js');

const silentLogger = { error: jest.fn() };

function fakeStores(failures) {
  const created = [];
  const createStore = jest.fn((callback) => {
    const failed = created.length < failures;
    const store = {
      client: { close: jest.fn(() => Promise.resolve()) },
    };
    created.push(store);
    setImmediate(() =>
      callback(failed ? new Error('connection timed out') : undefined)
    );
    return store;
  });
  return { created, createStore };
}

describe('openSessionStore', () => {
  beforeEach(() => silentLogger.error.mockClear());

  it('returns the store once it has connected', async () => {
    const { created, createStore } = fakeStores(0);

    const store = await openSessionStore({
      createStore,
      logger: silentLogger,
      sleep: jest.fn(),
    });

    expect(store).toBe(created[0]);
    expect(createStore).toHaveBeenCalledTimes(1);
    expect(silentLogger.error).not.toHaveBeenCalled();
  });

  it('opens a new store after a failed connection, and closes the failed one', async () => {
    const { created, createStore } = fakeStores(2);
    const sleep = jest.fn(async () => {});

    const store = await openSessionStore({
      createStore,
      retryDelayMs: 1000,
      logger: silentLogger,
      sleep,
    });

    expect(store).toBe(created[2]);
    expect(sleep).toHaveBeenCalledTimes(2);
    expect(sleep).toHaveBeenCalledWith(1000);
    expect(created[0].client.close).toHaveBeenCalled();
    expect(created[1].client.close).toHaveBeenCalled();
    expect(created[2].client.close).not.toHaveBeenCalled();
    expect(silentLogger.error.mock.calls[0][0]).toContain('attempt 1');
    expect(silentLogger.error.mock.calls[0][0]).toContain(
      'connection timed out'
    );
  });
});

describe('deferMiddleware', () => {
  it('holds a request that comes before the middleware is ready', async () => {
    let ready;
    const middleware = jest.fn((req, res, next) => next());
    const deferred = deferMiddleware(
      new Promise((resolve) => {
        ready = resolve;
      })
    );
    const next = jest.fn();

    deferred({}, {}, next);
    await new Promise(setImmediate);
    expect(next).not.toHaveBeenCalled();

    ready(middleware);
    await new Promise(setImmediate);
    expect(middleware).toHaveBeenCalledTimes(1);
    expect(next).toHaveBeenCalledTimes(1);
  });

  it('calls the middleware directly once it is ready', async () => {
    const middleware = jest.fn((req, res, next) => next());
    const deferred = deferMiddleware(Promise.resolve(middleware));
    await new Promise(setImmediate);
    const req = {};
    const res = {};
    const next = jest.fn();

    deferred(req, res, next);

    expect(middleware).toHaveBeenCalledWith(req, res, next);
    expect(next).toHaveBeenCalledTimes(1);
  });
});
