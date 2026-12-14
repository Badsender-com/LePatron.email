'use strict';

const wait = (ms) => new Promise((resolve) => setTimeout(resolve, ms));

// Mongoose 5 never retries a first connection that failed: the app would keep
// answering without a database. This retries until it opens; meanwhile,
// queries wait in Mongoose's buffer.
async function connectDatabase({
  mongoose,
  uri,
  options,
  retryDelayMs = 5000,
  logger = console,
  sleep = wait,
}) {
  for (let attempt = 1; ; attempt += 1) {
    try {
      await mongoose.connect(uri, options);
      return attempt;
    } catch (error) {
      logger.error(
        `database connection failed (attempt ${attempt}), retrying in ${retryDelayMs} ms: ${error.message}`
      );
      await sleep(retryDelayMs);
    }
  }
}

module.exports = { connectDatabase };
