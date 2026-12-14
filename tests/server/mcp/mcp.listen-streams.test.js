/**
 * @jest-environment ./tests/helpers/node-globals-environment.js
 */
'use strict';

// The streams a client listens on for the changes of the catalog
// (ADR 0034): opening one counts against the rate limit, a user holds a few
// at most, and each closes after the hour a client keeps what it read, for
// its client to open it again with a token checked again.

const harness = require('../../helpers/mcp-harness');
const f = require('../../helpers/mcp-fixtures');
const {
  MAX_STREAMS_PER_USER,
  STREAM_LIFETIME_MS,
} = require('../../../packages/server/mcp/mcp-listen-streams.js');

const listen = (client) => client.listen({ resourcesListChanged: true });
const opened = async (client, times) => {
  const streams = [];
  for (let i = 0; i < times; i += 1) {
    // eslint-disable-next-line no-await-in-loop
    streams.push(await listen(client));
  }
  return streams;
};

describe('the streams of changes', () => {
  beforeEach(() => harness.seed(f.SEED));
  afterEach(async () => {
    jest.useRealTimers();
    await harness.disconnect();
  });

  it(`lets a user hold ${MAX_STREAMS_PER_USER} streams at once`, async () => {
    const client = await harness.connectModernAs(f.FRANK);

    const streams = await opened(client, MAX_STREAMS_PER_USER);

    expect(streams).toHaveLength(MAX_STREAMS_PER_USER);
  });

  it('refuses one more, whatever application asks', async () => {
    const client = await harness.connectModernAs(f.FRANK);
    await opened(client, MAX_STREAMS_PER_USER);

    await expect(listen(client)).rejects.toThrow(/too many streams/i);
  });

  it('opens another once one is closed', async () => {
    const client = await harness.connectModernAs(f.FRANK);
    const [first] = await opened(client, MAX_STREAMS_PER_USER);

    await first.close();

    await expect(listen(client)).resolves.toBeDefined();
  });

  it('counts the streams of each user apart', async () => {
    const frank = await harness.connectModernAs(f.FRANK);
    await opened(frank, MAX_STREAMS_PER_USER);
    const erin = await harness.connectModernAs(f.ERIN);

    await expect(listen(erin)).resolves.toBeDefined();
  });

  it('counts the opening of a stream against the rate limit', async () => {
    const client = await harness.connectModernAs(f.FRANK);
    const {
      admitCaller,
    } = require('../../../packages/server/mcp/mcp-rate-limit.js');
    // The connection's minute spent by its other calls.
    const caller = {
      userId: f.FRANK,
      groupId: f.CLIENT_GROUP,
      clientId: 'test-client',
    };
    while (admitCaller(caller) === null);

    await expect(listen(client)).rejects.toThrow(/rate limit/i);
  });

  it('closes a stream after its lifetime, for its client to open it again', async () => {
    const client = await harness.connectModernAs(f.FRANK);
    jest.useFakeTimers({ doNotFake: ['nextTick', 'queueMicrotask'] });
    const stream = await listen(client);

    jest.advanceTimersByTime(STREAM_LIFETIME_MS);

    await expect(stream.closed).resolves.toBe('remote');
  });

  it('keeps a stream open within its lifetime', async () => {
    const client = await harness.connectModernAs(f.FRANK);
    jest.useFakeTimers({ doNotFake: ['nextTick', 'queueMicrotask'] });
    const stream = await listen(client);
    let closed = false;
    stream.closed.then(() => {
      closed = true;
    });

    jest.advanceTimersByTime(STREAM_LIFETIME_MS - 1000);
    jest.useRealTimers();
    await new Promise((resolve) => setTimeout(resolve, 50));

    expect(closed).toBe(false);
  });
});
