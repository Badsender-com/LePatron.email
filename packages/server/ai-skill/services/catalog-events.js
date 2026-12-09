'use strict';

/**
 * That the catalog of skills and expertises changed (ADR 0034): a version
 * published, an item updated, opened, withdrawn or archived, a follow of
 * production applied. Said by the use cases that write it, once every write
 * is done, heard by whoever tells the clients, such as the MCP endpoint,
 * which reads it again for them: what changed is not said, each client reads
 * its own catalog.
 *
 * Said only when what a client lists may have changed, and at most once a
 * second, the changes in between said together at the end of that second.
 *
 * Per process, each worker of a cluster included: a client connected to the
 * process that made the change is told at once; one connected to another
 * process or instance of the app learns it within its cache's hour.
 */

const { EventEmitter } = require('events');
const logger = require('../../utils/logger.js');
const { SkillStatuses } = require('../constant/skill-constants.js');

const CHANGED = 'changed';
// The changes said within this time are said once.
const COALESCE_MS = 1000;
// One listener per MCP endpoint handler: one in the app, a few in the tests.
const MAX_LISTENERS = 50;
// What a client's list shows of an item: anything else may change unsaid.
const LISTED_FIELDS = [
  'title',
  'description',
  'pitch',
  'audience',
  'servedToAssistants',
  'status',
];

const events = new EventEmitter();
events.setMaxListeners(MAX_LISTENERS);

// The second during which another change waits for its end.
let quiet = null;
let waiting = false;

function tell() {
  events.listeners(CHANGED).forEach((listener) => {
    try {
      listener();
    } catch (error) {
      logger.error('[ai-skill] telling a change of the catalog failed', error);
    }
  });
}

/**
 * Says that the catalog changed: at once, unless it was said less than a
 * second ago, then once at the end of that second. A listener that fails is
 * logged, and never fails the write that said it.
 */
function catalogChanged() {
  if (quiet) {
    waiting = true;
    return;
  }
  tell();
  quiet = setTimeout(() => {
    quiet = null;
    if (!waiting) return;
    waiting = false;
    catalogChanged();
  }, COALESCE_MS);
  // Nothing waits for a change still to be said.
  if (quiet.unref) quiet.unref();
}

/**
 * Forgets a change waiting to be said: the tests start each case afresh.
 */
function forgetWaitingChange() {
  clearTimeout(quiet);
  quiet = null;
  waiting = false;
}

/**
 * What a client's list shows of an item, read before it is changed and
 * compared after it is saved (listChangedSince).
 *
 * @param {Object} item a skill or an expertise, as stored
 * @returns {{ listed: boolean, shown: string }} whether a client lists it
 *   anywhere (published, not archived), and what its list shows of it
 */
function listingOf(item) {
  const active = item.activeVersion || {};
  const major = active.major === undefined ? null : active.major;
  const shown = LISTED_FIELDS.map((field) => item[field]);
  shown.push(major, active.minor === undefined ? null : active.minor);
  return {
    listed: major !== null && item.status !== SkillStatuses.ARCHIVED,
    shown: JSON.stringify(shown),
  };
}

/**
 * Whether a client's list may show this item otherwise than before: it is
 * listed, or was, and what its list shows of it changed.
 *
 * @param {{ listed: boolean, shown: string }} before its listingOf, as read
 * @param {Object} item the item as saved
 * @returns {boolean}
 */
function listChangedSince(before, item) {
  const after = listingOf(item);
  return (before.listed || after.listed) && before.shown !== after.shown;
}

/**
 * Hears every change of the catalog.
 *
 * @param {Function} listener
 * @returns {Function} stops hearing them
 */
function onCatalogChanged(listener) {
  events.on(CHANGED, listener);
  return () => events.off(CHANGED, listener);
}

module.exports = {
  catalogChanged,
  onCatalogChanged,
  listingOf,
  listChangedSince,
  forgetWaitingChange,
  COALESCE_MS,
};
