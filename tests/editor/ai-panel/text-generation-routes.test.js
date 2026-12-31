'use strict';

/**
 * Every AI action calls a route the server has: one left out fails as a
 * network error, in the panel alone.
 */

const { layerFor } = require('../../helpers/express-router');
const {
  ACTIONS,
} = require('../../../packages/editor/src/js/ext/ai-panel/actions');
const {
  TEXT_GENERATION_ROUTES,
} = require('../../../packages/editor/src/js/vue/utils/text-generation-routes');
const router = require('../../../packages/server/text-generation/text-generation.routes.js');

const PREFIX = '/api/text-generation';

describe('ai panel: the route of each action', () => {
  it.each(ACTIONS.map(({ id, route }) => [id, route]))(
    '%s calls a route the server declares',
    (id, route) => {
      const url = TEXT_GENERATION_ROUTES[route]();
      expect(url.startsWith(`${PREFIX}/`)).toBe(true);
      expect(layerFor(router, 'post', url.slice(PREFIX.length))).toBeTruthy();
    }
  );
});
