'use strict';

const { Schema } = require('mongoose');
const { UserModel } = require('../../server/constant/model.names');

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

// The call log of a company, read through its users (Activity, ADR 0030):
// `$in` on the users, newest first. `_id` closes the key so that the order of
// the page (createdAt, _id) comes out of the index: no sort in memory, and a
// page costs a page, not the logs of the company. `_user: null` (the errors
// written without a user) is served by the same index.
LogSchema.index({ _user: 1, createdAt: 1, _id: 1 });

module.exports = LogSchema;
