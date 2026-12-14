'use strict';

// A first connection that fails is tried again until the database opens: the
// app never keeps running without it.

const {
  connectDatabase,
} = require('../../../packages/server/utils/connect-database.js');

const silentLogger = { error: jest.fn() };

function fakeMongoose(failures) {
  let calls = 0;
  return {
    connect: jest.fn(async () => {
      calls += 1;
      if (calls <= failures) {
        throw new Error('Server selection timed out after 5000 ms');
      }
    }),
  };
}

describe('connectDatabase', () => {
  beforeEach(() => silentLogger.error.mockClear());

  it('connects once when the database answers', async () => {
    const mongoose = fakeMongoose(0);
    const sleep = jest.fn();

    const attempts = await connectDatabase({
      mongoose,
      uri: 'mongodb://db/app',
      options: { serverSelectionTimeoutMS: 5000 },
      logger: silentLogger,
      sleep,
    });

    expect(attempts).toBe(1);
    expect(mongoose.connect).toHaveBeenCalledWith('mongodb://db/app', {
      serverSelectionTimeoutMS: 5000,
    });
    expect(sleep).not.toHaveBeenCalled();
  });

  it('tries again after a failed first connection, until it opens', async () => {
    const mongoose = fakeMongoose(2);
    const sleep = jest.fn(async () => {});

    const attempts = await connectDatabase({
      mongoose,
      uri: 'mongodb://db/app',
      options: {},
      retryDelayMs: 1000,
      logger: silentLogger,
      sleep,
    });

    expect(attempts).toBe(3);
    expect(mongoose.connect).toHaveBeenCalledTimes(3);
    expect(sleep).toHaveBeenCalledTimes(2);
    expect(sleep).toHaveBeenCalledWith(1000);
  });

  it('logs each failure with its attempt and the reason', async () => {
    const mongoose = fakeMongoose(1);

    await connectDatabase({
      mongoose,
      uri: 'mongodb://db/app',
      options: {},
      logger: silentLogger,
      sleep: async () => {},
    });

    expect(silentLogger.error).toHaveBeenCalledTimes(1);
    expect(silentLogger.error.mock.calls[0][0]).toContain('attempt 1');
    expect(silentLogger.error.mock.calls[0][0]).toContain(
      'Server selection timed out after 5000 ms'
    );
  });
});
