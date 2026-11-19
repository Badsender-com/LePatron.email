'use strict';

const logger = require('../utils/logger.js');
const { Users, SignInEvents } = require('../common/models.common.js');
const { isBootstrapAccount } = require('./bootstrap-account.js');

/**
 * Writes the sign-in event of a user (ADR 0030). Not awaited and never
 * throwing: a slow or failing journal must neither delay nor fail a sign-in.
 * @param {Object} userRecord - The user document
 */
function recordSignInEvent(userRecord) {
  try {
    Promise.resolve(
      SignInEvents.create({
        _user: userRecord._id,
        _company: userRecord._company,
      })
    ).catch((error) => {
      logger.error('Error writing the sign-in event:', error);
    });
  } catch (error) {
    logger.error('Error writing the sign-in event:', error);
  }
}

/**
 * Updates session tracking information for a user after login
 * @param {Object} req - Express request object
 * @param {Object} user - User object (must have id and email)
 * @returns {Promise<void>}
 */
async function updateSessionTracking(req, user) {
  // The bootstrap account has no document to record a session on, and may
  // hold several sessions. A persisted super admin is tracked like any user.
  if (isBootstrapAccount(user)) {
    return;
  }

  try {
    // Fetch the full user document to update session info
    const userRecord = await Users.findById(user.id);
    if (!userRecord) {
      logger.warn(`User document not found for session tracking: ${user.id}`);
      return;
    }

    const oldSessionId = userRecord.activeSessionId;
    const newSessionId = req.sessionID;

    // Update active session ID and metadata
    userRecord.activeSessionId = newSessionId;
    userRecord.sessionMetadata = {
      ip: req.ip || req.connection.remoteAddress,
      userAgent: req.get('user-agent'),
      loginTime: new Date(),
    };
    userRecord.lastActivity = new Date();
    await userRecord.save();

    recordSignInEvent(userRecord);

    // Log only when a session is replaced (security audit)
    if (oldSessionId && oldSessionId !== newSessionId) {
      logger.info(
        `Session replaced for user ${user.email}. Old: ${oldSessionId}, New: ${newSessionId}`
      );
    }
  } catch (error) {
    logger.error('Error updating session tracking:', error);
    // Don't throw - session tracking should not break login
  }
}

module.exports = {
  updateSessionTracking,
};
