'use strict';

/**
 * A real MongoDB for the Activity tests that cannot be answered by the
 * in-memory fakes: aggregations, `explain`, the rollups (epic #1642).
 *
 * CI has no database, so these tests run only when
 * `ACTIVITY_TEST_MONGO_URI` is set, eg.
 *   ACTIVITY_TEST_MONGO_URI=mongodb://localhost:27017/lepatron-activity-test
 * and are skipped otherwise. The database is dropped before every test file
 * seeds it, so the name must say it is a test database: anything else is
 * refused.
 */

const URI = process.env.ACTIVITY_TEST_MONGO_URI;

/** `describe` when a test database is configured, `describe.skip` otherwise. */
const describeOnMongo = URI ? describe : describe.skip;

async function connect() {
  const mongoose = require('mongoose');
  if (!/test/i.test(new URL(URI).pathname)) {
    throw new Error(
      'ACTIVITY_TEST_MONGO_URI must name a test database (its name holds "test"): the database is dropped.'
    );
  }
  await mongoose.connect(URI, {
    useNewUrlParser: true,
    useUnifiedTopology: true,
    useCreateIndex: true,
  });
  await mongoose.connection.dropDatabase();
  return mongoose;
}

/**
 * Inserts the Activity fixture as raw documents, in the collections the
 * models read, and builds the indexes the schemas declare.
 */
async function seedFixture(mongoose, fixture) {
  const db = mongoose.connection.db;
  const id = (value) =>
    value == null ? value : new mongoose.Types.ObjectId(String(value));
  const withIds = (docs, fields) =>
    docs.map((doc) => ({
      ...doc,
      _id: /^[0-9a-f]{24}$/.test(String(doc._id))
        ? id(doc._id)
        : new mongoose.Types.ObjectId(),
      ...Object.fromEntries(fields.map((field) => [field, id(doc[field])])),
    }));

  await db
    .collection('mailings')
    .insertMany(withIds(fixture.MAILINGS, ['_company', '_user', '_template']));
  await db
    .collection('templates')
    .insertMany(withIds(fixture.TEMPLATES, ['_company']));
  await db
    .collection('personalizedblocks')
    .insertMany(withIds(fixture.CUSTOM_BLOCKS, ['_group', '_template']));
  await db.collection('signinevents').insertMany(
    fixture.SIGN_IN_EVENTS.map((event) => ({
      ...event,
      _user: id(event._user),
      _company: id(event._company),
    }))
  );
  await mongoose.syncIndexes?.();
}

async function disconnect(mongoose) {
  await mongoose.disconnect();
}

module.exports = { describeOnMongo, connect, seedFixture, disconnect };
