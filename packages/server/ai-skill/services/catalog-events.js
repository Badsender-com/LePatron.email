'use strict';

/**
 * That the catalog of skills and expertises changed (ADR 0034): a version
 * published, an item updated, opened, withdrawn or archived, a follow of
 * production applied. Said by the services that write it, heard by whoever
 * tells the clients, such as the MCP endpoint, which reads it again for
 * them: what changed is not said, each client reads its own catalog.
 *
 * In this process: a change made on another instance of the app reaches the
 * clients connected there, and the others within their cache's hour.
 */

const { EventEmitter } = require('events');
const logger = require('../../utils/logger.js');

const CHANGED = 'changed';
const events = new EventEmitter();
// One listener per MCP endpoint handler: the tests build several.
events.setMaxListeners(0);

/**
 * Says that the catalog changed. A listener that fails is logged, and never
 * fails the write that said it.
 */
function catalogChanged() {
  events.listeners(CHANGED).forEach((listener) => {
    try {
      listener();
    } catch (error) {
      logger.error('[ai-skill] telling a change of the catalog failed', error);
    }
  });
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

module.exports = { catalogChanged, onCatalogChanged };
