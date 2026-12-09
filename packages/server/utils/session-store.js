'use strict';

const wait = (ms) => new Promise((resolve) => setTimeout(resolve, ms));

// The session store opens its own connection and never retries it: a first
// attempt that fails leaves every request waiting for a session forever. This
// opens it once the database answers, and tries again until it opens.
async function openSessionStore({
  createStore,
  retryDelayMs = 5000,
  logger = console,
  sleep = wait,
}) {
  for (let attempt = 1; ; attempt += 1) {
    let store;
    try {
      await new Promise((resolve, reject) => {
        store = createStore((error) => (error ? reject(error) : resolve()));
      });
      return store;
    } catch (error) {
      if (store && store.client) store.client.close().catch(() => {});
      logger.error(
        `session store connection failed (attempt ${attempt}), retrying in ${retryDelayMs} ms: ${error.message}`
      );
      await sleep(retryDelayMs);
    }
  }
}

// Stands where the session middleware goes, so the middleware order does not
// change: a request that comes before the store is open waits for it.
function deferMiddleware(ready) {
  let middleware = null;
  ready.then((resolved) => {
    middleware = resolved;
  });
  return (req, res, next) => {
    if (middleware) return middleware(req, res, next);
    ready.then((resolved) => resolved(req, res, next), next);
  };
}

module.exports = { openSessionStore, deferMiddleware };
