'use strict';

const { Schema } = require('mongoose');
const { UserModel, GroupModel } = require('../../server/constant/model.names');

const { ObjectId } = Schema.Types;

/**
 * @apiDefine log
 * @apiSuccess {String} id
 * @apiSuccess {String} query
 * @apiSuccess {Date} createdAt
 * @apiSuccess {Date} updatedAt
 */

const LogSchema = Schema(
  {
    // _user can't be required: admin doesn't set a _user
    _user: { type: ObjectId, ref: UserModel, alias: 'userId' },
    // The company of that user when the log was written: the Activity page
    // reads a company's logs by it (ADR 0030). None without a user.
    _company: { type: ObjectId, ref: GroupModel },
    query: {
      type: String,
      required: [true, 'Query is required'],
    },
    responseStatus: {
      type: Number,
      required: [true, 'Response status is required'],
    },
    response: {
      type: String,
      required: [true, 'Response is required'],
    },
  },
  {
    timestamps: true,
  }
);

// The call log of a company (Activity, ADR 0030): its logs, newest first,
// `_id` breaking the ties, as the keyset cursor reads them. The page comes out
// of the index: no sort in memory, and a page costs a page, not the logs of
// the company. A log without a company (written without a user) is not in
// any company's range.
LogSchema.index({ _company: 1, createdAt: -1, _id: -1 });

module.exports = LogSchema;
