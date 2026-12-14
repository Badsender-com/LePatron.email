'use strict';

/**
 * The pitch of a skill or an expertise (ADR 0031): one sentence saying what
 * it is for, written for a person, at most MAX_PITCH_LENGTH characters. An
 * item is opened to every company only with one; an item already open keeps
 * being served, and published, without it.
 */

const createError = require('http-errors');
const ERROR_CODES = require('../../constant/error-codes.js');
const { Audiences } = require('../constant/skill-constants.js');
const { MAX_PITCH_LENGTH } = require('../../../shared/ai-skill/constants.js');

/**
 * A pitch as it is written: trimmed.
 *
 * @param {*} pitch what was sent
 * @returns {string}
 * @throws {HttpError} 400 SKILL_PITCH_TOO_LONG, with its `max`, when it is
 *   not a string or is too long
 */
function checkedPitch(pitch) {
  const text = typeof pitch === 'string' ? pitch.trim() : null;
  if (text === null || text.length > MAX_PITCH_LENGTH) {
    throw createError(400, ERROR_CODES.SKILL_PITCH_TOO_LONG, {
      max: MAX_PITCH_LENGTH,
    });
  }
  return text;
}

const hasPitch = (item) => Boolean(item && String(item.pitch || '').trim());

/**
 * Refuses to open an item to every company without a pitch. Keeping it to
 * the platform company, or leaving an item open, is never refused.
 *
 * @param {{ audience?: string, pitch?: string }} item as it will be written
 * @param {string} audience the audience asked for
 * @throws {HttpError} 409 SKILL_OPEN_WITHOUT_PITCH
 */
function assertPitchToOpen(item, audience) {
  if (audience !== Audiences.ALL || item.audience === Audiences.ALL) return;
  if (!hasPitch(item)) {
    throw createError(409, ERROR_CODES.SKILL_OPEN_WITHOUT_PITCH);
  }
}

module.exports = { checkedPitch, hasPitch, assertPitchToOpen };
