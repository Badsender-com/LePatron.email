'use strict';

const { Users, Logs } = require('../common/models.common.js');

/**
 * Writes a log of a failed call to an ESP (the Adobe connector writes them).
 * The log belongs to the user who made the call and to that user's company,
 * which is how the Activity page finds the logs of a company. The user is read
 * once, for its id and its company: the callers only hold the id.
 *
 * Without a `userId` (the platform account has no user record) the log is
 * written without a user nor a company, and nothing is looked up: a query on
 * an empty id must never resolve to another user.
 */
async function createLog(log, userId) {
  const user = userId
    ? await Users.findOne({ _id: userId }).select('_id _company').lean()
    : null;

  return Logs.create({
    ...log,
    _user: user ? user._id : null,
    _company: user?._company || null,
  });
}

module.exports = {
  createLog,
};
