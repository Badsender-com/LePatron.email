/**
 * @jest-environment jsdom
 */

'use strict';

/**
 * The name of a block, one rule for the right panels (ADR 0020): its type and
 * its place among the email's blocks, « Content · bloc 3 », in the comments
 * panel, the markers rail, the quality control and the AI panel; a block
 * outside the main list (a header, a footer) by its type alone.
 */

const $ = require('jquery');
const ko = require('knockout');
const Vue = require('vue/dist/vue.common');
const commentsLoader = require('../../../packages/editor/src/js/ext/badsender-comments.js');
const {
  blockName,
  blockTypeName,
} = require('../../../packages/editor/src/js/ext/comments/comments-blocks.js');
const {
  CommentsPanel,
} = require('../../../packages/editor/src/js/vue/components/comments/comments-panel.js');
const {
  CommentsFilter,
} = require('../../../packages/editor/src/js/vue/components/comments/comments-filter.js');
const {
  capabilitiesOfRole,
} = require('../../../packages/shared/access/roles.js');
const fr = require('../../../public/lang/badsender-fr.js');

Vue.config.productionTip = false;
Vue.config.devtools = false;

// The editor's French, as the panels show it.
const t = (key, params = {}) =>
  Object.keys(params).reduce(
    (text, name) => text.replace(`__${name}__`, params[name]),
    fr[key] || key
  );

const block = (id, type) => ko.observable({ id: ko.observable(id), type });
const container = (blocks) =>
  ko.observable({ blocks: ko.observableArray(blocks) });

// A cover, then two content blocks, under a header block and a fixed
// preheader of the template.
function email() {
  const headerBlocks = container([block('ko_titleBlock_9', 'titleBlock')]);
  const mainBlocks = container([
    block('ko_coverBlock_1', 'coverBlock'),
    block('ko_contentBlock_2', 'contentBlock'),
    block('ko_contentBlock_3', 'contentBlock'),
  ]);
  const content = {
    preheaderBlock: ko.observable({
      id: ko.observable('ko_preheaderBlock_1'),
      type: ko.observable('preheaderBlock'),
    }),
    headerBlocks,
    mainBlocks,
  };
  return { viewModel: { t, content: () => content }, headerBlocks, mainBlocks };
}

describe('the name of a block', () => {
  it('is its type and its place among the blocks of the email', () => {
    const { viewModel } = email();
    expect(blockName(viewModel, 'ko_coverBlock_1')).toBe('Cover · bloc 1');
    expect(blockName(viewModel, 'ko_contentBlock_2')).toBe('Content · bloc 2');
    expect(blockName(viewModel, 'ko_contentBlock_3')).toBe('Content · bloc 3');
  });

  it('is its type alone outside the main list: a header, a fixed block', () => {
    const { viewModel } = email();
    expect(blockName(viewModel, 'ko_titleBlock_9')).toBe('Title');
    expect(blockName(viewModel, 'ko_preheaderBlock_1')).toBe('Preheader');
  });

  it('is read from its id once the block is deleted', () => {
    const { viewModel } = email();
    expect(blockName(viewModel, 'ko_heroBlock_7')).toBe('Hero');
    expect(blockName(viewModel, 'unknown')).toBe('unknown');
  });

  it('gives the type alone for the filter chip', () => {
    const { viewModel } = email();
    expect(blockTypeName(viewModel, 'ko_contentBlock_3')).toBe('Content');
  });

  it('takes the template’s name for its type, in the user’s language, as the left bar does', () => {
    const { viewModel } = email();
    viewModel.templateBlockNames = { coverBlock: 'Cover', titleBlock: 'Titre' };
    viewModel.ut = (category, key) => `${category}:${key}`;
    expect(blockName(viewModel, 'ko_coverBlock_1')).toBe(
      'template:Cover · bloc 1'
    );
    expect(blockName(viewModel, 'ko_titleBlock_9')).toBe('template:Titre');
    // The template names it not: its type made readable.
    expect(blockName(viewModel, 'ko_contentBlock_2')).toBe('Content · bloc 2');
  });
});

describe('the blocks of the comments on the view model', () => {
  afterEach(() => jest.restoreAllMocks());

  function editor() {
    jest.spyOn($, 'ajax').mockImplementation(() => $.Deferred().promise());
    const { viewModel, headerBlocks, mainBlocks } = email();
    const vm = Object.assign(viewModel, {
      selectedBlock: ko.observable(null),
      notifier: { warning: jest.fn(), error: jest.fn() },
    });
    const plugin = commentsLoader({ metadata: { id: 'm1', groupId: 'g1' } })(
      vm
    );
    return { vm, plugin, headerBlocks, mainBlocks };
  }

  it('names a block for the panel and the rail by the one rule', () => {
    const { vm, plugin } = editor();
    expect(vm.commentBlockLabel('ko_contentBlock_3')).toBe('Content · bloc 3');
    expect(vm.commentBlockType('ko_contentBlock_3')).toBe('Content');
    plugin.dispose();
  });

  // A deleted header block loses « Aller au bloc »: the panel reads whether
  // it exists again when any container changes, not the main list alone.
  it('follows the blocks of every container', () => {
    const { vm, plugin, headerBlocks } = editor();
    const changed = jest.fn();
    const subscription = vm.commentBlocksVersion.subscribe(changed);
    expect(vm.blockExists('ko_titleBlock_9')).toBe(true);
    headerBlocks().blocks.removeAll();
    expect(changed).toHaveBeenCalledTimes(1);
    expect(vm.blockExists('ko_titleBlock_9')).toBe(false);
    subscription.dispose();
    plugin.dispose();
  });
});

describe('the comments panel names blocks of the same type apart', () => {
  // Timers are fake (the store refreshes on an interval): promises only.
  const flush = async () => {
    for (let i = 0; i < 10; i += 1) await Promise.resolve();
  };

  beforeEach(() => jest.useFakeTimers('legacy'));
  afterEach(() => {
    jest.clearAllTimers();
    jest.useRealTimers();
    jest.restoreAllMocks();
    document.body.innerHTML = '';
  });

  const comment = (id, blockId) => ({
    _id: id,
    _parentComment: null,
    resolved: false,
    decision: null,
    severity: 'info',
    category: 'general',
    blockId,
    text: `Comment ${id}`,
    createdAt: new Date(2026, 10, 5).toISOString(),
    authorName: 'Ana',
    _author: { id: 'u1' },
  });

  it('on the comment cards and the « Sur » field', async () => {
    jest.spyOn($, 'ajax').mockImplementation((options) => {
      if (/\/comments$/.test(options.url)) {
        options.success({
          items: [
            comment('c1', 'ko_contentBlock_2'),
            comment('c2', 'ko_contentBlock_3'),
          ],
        });
      }
      return $.Deferred().promise();
    });
    const { viewModel } = email();
    const vm = Object.assign(viewModel, {
      selectedBlock: ko.observable(null),
      currentUser: ko.observable({
        id: 'u1',
        capabilities: capabilitiesOfRole('reviewer'),
      }),
      managesCurrentGroup: () => false,
      notifier: { success: jest.fn(), error: jest.fn(), warning: jest.fn() },
      formatDate: () => '',
    });
    commentsLoader({ metadata: { id: 'm1', groupId: 'g1' } })(vm);
    const el = document.createElement('div');
    document.body.appendChild(el);
    const app = new Vue({
      render: (h) => h(CommentsPanel, { props: { vm } }),
    }).$mount(el);
    vm.showComments(true);
    await flush();
    vm.selectedBlock({ id: () => 'ko_contentBlock_3' });
    await Vue.nextTick();

    const targets = Array.from(
      app.$el.querySelectorAll('.comment-item__target')
    ).map((node) => node.textContent);
    expect(targets.join('|')).toContain('Content · bloc 2');
    expect(targets.join('|')).toContain('Content · bloc 3');
    expect(app.$el.textContent).not.toContain('#');
    app.$destroy();
  });
});

describe('the filter chip of a block', () => {
  it('shows its type alone, with its count (board c1)', () => {
    const el = document.createElement('div');
    document.body.appendChild(el);
    const app = new Vue({
      render: (h) =>
        h(CommentsFilter, {
          props: {
            filter: null,
            allCount: 3,
            block: {
              id: 'b1',
              label: 'Cover · bloc 2',
              type: 'Cover',
              count: 1,
            },
            t,
          },
        }),
    }).$mount(el);
    const [, chip] = app.$el.querySelectorAll('.comments-filter__chip');
    expect(chip.textContent.trim()).toBe('Cover · 1');
    app.$destroy();
  });
});
