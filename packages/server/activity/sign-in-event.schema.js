'use strict';

const { Schema } = require('mongoose');

const { UserModel, GroupModel } = require('../constant/model.names.js');

// Two years, the history the Activity page can show (ADR 0030).
const SIGN_IN_EVENT_TTL_SECONDS = 730 * 24 * 60 * 60;

const { ObjectId } = Schema.Types;

// One record per sign-in: which user, which company, when. Ids and a date
// only, no personal data. The company is copied at write time, so a user who
// moves later keeps the sign-ins of the company they signed in to. Not the
// `Log` collection (ESP calls) nor `SecurityEvents` (two-factor actions).
const SignInEventSchema = Schema(
  {
    _user: { type: ObjectId, ref: UserModel, required: true },
    _company: { type: ObjectId, ref: GroupModel },
  },
  { timestamps: { createdAt: true, updatedAt: false } }
);

// Active users of a company over a date range: the user is in the index, so
// that counting them fetches no document. It replaces `{ _company, createdAt }`,
// its prefix.
SignInEventSchema.index({ _company: 1, createdAt: 1, _user: 1 });
// Removal after two years.
SignInEventSchema.index(
  { createdAt: 1 },
  { expireAfterSeconds: SIGN_IN_EVENT_TTL_SECONDS }
);

module.exports = SignInEventSchema;
module.exports.SIGN_IN_EVENT_TTL_SECONDS = SIGN_IN_EVENT_TTL_SECONDS;
