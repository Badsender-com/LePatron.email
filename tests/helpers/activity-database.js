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
 * refused. Each Jest worker uses its own database (the name plus `-w<n>`).
 */

const URI = process.env.ACTIVITY_TEST_MONGO_URI;

/** `describe` when a test database is configured, `describe.skip` otherwise. */
const describeOnMongo = URI ? describe : describe.skip;

async function connect() {
  const mongoose = require('mongoose');
  const url = new URL(URI);
  if (!/test/i.test(url.pathname)) {
    throw new Error(
      'ACTIVITY_TEST_MONGO_URI must name a test database (its name holds "test"): the database is dropped.'
    );
  }
  // Jest runs test files in parallel workers: one database per worker, so
  // that a file dropping its database never drops another's.
  url.pathname += `-w${process.env.JEST_WORKER_ID || 1}`;
  await mongoose.connect(url.toString(), {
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
    .collection('creations')
    .insertMany(withIds(fixture.MAILINGS, ['_company', '_user', '_wireframe']));
  await db
    .collection('wireframes')
    .insertMany(withIds(fixture.TEMPLATES, ['_company']));
  await db
    .collection('personalizedblocks')
    .insertMany(
      withIds(fixture.CUSTOM_BLOCKS, ['_group', '_template', '_user'])
    );
  await db.collection('comments').insertMany(
    fixture.COMMENTS.map((comment) => ({
      ...comment,
      _author: id(comment._author),
      _company: id(comment._company),
    }))
  );
  await db.collection('signinevents').insertMany(
    fixture.SIGN_IN_EVENTS.map((event) => ({
      ...event,
      _user: id(event._user),
      _company: id(event._company),
    }))
  );
  await mongoose.syncIndexes?.();
}

/**
 * Builds the indexes a model's schema declares, one by one. `syncIndexes`
 * stops at the first index that conflicts with another declaration of the
 * same name (the `name` of a template is declared twice), which would leave
 * the ones after it unbuilt; a conflict is skipped here, anything else fails.
 */
async function buildIndexes(model) {
  const CONFLICTS = [85, 86]; // IndexOptionsConflict, IndexKeySpecsConflict
  for (const [spec, options] of model.schema.indexes()) {
    try {
      await model.collection.createIndex(spec, options);
    } catch (error) {
      if (!CONFLICTS.includes(error.code)) throw error;
    }
  }
}

async function disconnect(mongoose) {
  await mongoose.disconnect();
}

module.exports = {
  describeOnMongo,
  connect,
  seedFixture,
  buildIndexes,
  disconnect,
};
