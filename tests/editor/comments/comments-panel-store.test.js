/**
 * @jest-environment jsdom
 */

'use strict';

// The comments panel over the comments store (ADR 0020): what it says when
// the list fails to load, and the badge of its rail. Where « Afficher » puts
// the focus is in comments-panel.test.js, on the Vue panel.

const $ = require('jquery');
const ko = require('knockout');
const commentsLoader = require('../../../packages/editor/src/js/ext/badsender-comments.js');
const { fakeViewModel } = require('../quality/fake-view-model');

function editorWithComments(ajax = () => $.Deferred().promise()) {
  jest.useFakeTimers();
  jest.spyOn($, 'ajax').mockImplementation(ajax);
  const vm = fakeViewModel({ blocks: [{ id: 'b1', type: 'heroBlock' }] });
  vm.selectedBlock = ko.observable(null);
  vm.notifier = { error: jest.fn(), success: jest.fn() };
  commentsLoader({ metadata: { id: 'm1', groupId: 'g1' } })(vm);
  return vm;
}

beforeAll(() => {
  if (!global.CSS) global.CSS = {};
  if (!global.CSS.escape) global.CSS.escape = (value) => value;
});

afterEach(() => {
  jest.clearAllTimers();
  jest.useRealTimers();
  jest.restoreAllMocks();
});

describe('a list that fails to load', () => {
  it('says so in the panel, without a toast as well', async () => {
    const vm = editorWithComments((options) => {
      if (options.method === 'GET' && /\/comments$/.test(options.url)) {
        options.error({ status: 500 });
      }
      return $.Deferred().promise();
    });
    vm.showComments(true);
    // The rejection crosses the API's promise, then the store's.
    for (let tick = 0; tick < 5; tick += 1) await Promise.resolve();
    expect(vm.notifier.error).not.toHaveBeenCalled();
    expect(vm.commentsStore.loadFailed()).toBe(true);
    expect(vm.commentsStore.status()).toBe('error');
  });
});

describe('the badge of the panel rail', () => {
  it('counts the unresolved comments the server reports, in words', async () => {
    const vm = editorWithComments((options) => {
      if (/\/unresolved-count$/.test(options.url))
        options.success({ count: 3 });
      return $.Deferred().promise();
    });
    for (let tick = 0; tick < 5; tick += 1) await Promise.resolve();
    expect(vm.commentsRailBadge()).toMatchObject({
      kind: 'volume',
      shown: '3',
      text: 'panel-rail-unresolved',
    });
  });

  it('says nothing without an unresolved comment', () => {
    expect(editorWithComments().commentsRailBadge()).toBeNull();
  });
});
