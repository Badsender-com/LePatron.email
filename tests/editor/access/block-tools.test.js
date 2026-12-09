/**
 * @jest-environment jsdom
 */

'use strict';

// The tools of a block in the canvas, for each role: what a role may not do
// is not offered, rendered from the template the editor ships.

const fs = require('fs');
const path = require('path');
const ko = require('knockout');
const { userCan } = require('../../../packages/editor/src/js/ext/user-can.js');
const { ROLES } = require('../../../packages/shared/access/roles.js');
const { userOfRole } = require('../helpers/current-user.js');
const {
  pressByKey,
} = require('../../../packages/editor/src/js/ext/press-by-key.js');
const widgetBlockBuilder = require('../../../packages/editor/src/js/ext/badsender-widget-block-builder.js');

const TEMPLATE = fs.readFileSync(
  path.join(
    __dirname,
    '../../../packages/editor/src/tmpl/block-wysiwyg.tmpl.html'
  ),
  'utf8'
);

// The block's tool bar, up to the block's content.
const TOOLS = /<div class="tools"[\s\S]*?(?=\n\s*<!-- `inert`)/.exec(
  TEMPLATE
)[0];

// The first block: it moves down, not up.
const STRUCTURE = ['handle', 'movedown', 'clone', 'variant', 'delete'];
const TOOLS_BY_ROLE = {
  [ROLES.SUPER_ADMIN]: [...STRUCTURE, 'save', 'comment', 'content-feed'],
  [ROLES.GROUP_ADMIN_TECH]: [...STRUCTURE, 'save', 'comment', 'content-feed'],
  [ROLES.GROUP_ADMIN]: [...STRUCTURE, 'save', 'comment', 'content-feed'],
  [ROLES.REGULAR_USER]: [...STRUCTURE, 'save', 'comment', 'content-feed'],
  [ROLES.WRITER]: ['comment', 'content-feed'],
  [ROLES.REVIEWER]: ['comment'],
};

function renderTools(
  role,
  overrides = {},
  firstBlock = { id: 'b1', _nextVariant: () => {} }
) {
  const root = {
    currentUser: userOfRole(role),
    blocks: ko.observableArray([
      firstBlock,
      { id: 'b2', _nextVariant: () => {} },
    ]),
    t: (key) => key,
    metadata: { hasTranslationFeature: false, blockBuilderEnabled: true },
    moveBlock: () => {},
    duplicateBlock: () => {},
    saveBlock: () => {},
    commentBlock: () => {},
    removeBlock: () => {},
    translateBlock: () => {},
    openContentFeedModal: () => {},
    isFeedMappableBlock: () => true,
    pressToolByKey: pressByKey,
    ...overrides,
  };
  root.userCan = (capability) => userCan(root, capability);
  // The library tool asks the Block Builder's predicate.
  widgetBlockBuilder().viewModel(root);
  const host = document.createElement('div');
  host.innerHTML = `<div data-bind="foreach: blocks">${TOOLS}</div>`;
  document.body.appendChild(host);
  ko.applyBindings(root, host);
  return host.querySelector('.tools');
}

function toolsOf(role, firstBlock) {
  const tools = renderTools(role, {}, firstBlock);
  return Array.from(tools.querySelectorAll('.tool')).map(
    (tool) => tool.className.replace('tool ', '').split(' ')[0]
  );
}

afterEach(() => {
  document.body.innerHTML = '';
});

describe('the tools of a block', () => {
  it('covers every role of the product', () => {
    expect(Object.keys(TOOLS_BY_ROLE).sort()).toEqual(
      Object.values(ROLES).slice().sort()
    );
  });

  it.each(Object.entries(TOOLS_BY_ROLE))('for a %s', (role, expected) => {
    expect(toolsOf(role).sort()).toEqual(expected.slice().sort());
  });
});

describe('the tools of a block, by the keyboard', () => {
  // The handle only drags: moving up and down is its keyboard way.
  const actionsOf = (tools) =>
    Array.from(tools.querySelectorAll('.tool:not(.handle)'));

  it('makes every tool but the handle a named button in the tab order', () => {
    const tools = renderTools(ROLES.SUPER_ADMIN);
    const actions = actionsOf(tools);
    expect(actions.length).toBeGreaterThan(0);
    actions.forEach((tool) => {
      expect(tool.getAttribute('role')).toBe('button');
      expect(tool.getAttribute('tabindex')).toBe('0');
      const name = tool.getAttribute('aria-label') || tool.textContent.trim();
      expect(name).not.toBe('');
    });
  });

  // Each tool is named by what its tooltip shows: the tooltip leaves nothing
  // in the live region of the tooltip widget.
  it('keeps the tooltips of the tools quiet', () => {
    expect(TOOLS).toMatch(
      /<div class="tools" data-bind="tooltips: \{ quiet: true \}">/
    );
  });

  // Tab follows what the eye reads: « Commenter » is shown last, so it comes
  // last in the markup, with no CSS `order` to move it.
  it('reaches « Commenter » last, where it is shown', () => {
    const actions = actionsOf(renderTools(ROLES.SUPER_ADMIN));
    expect(actions[actions.length - 1].classList.contains('comment')).toBe(
      true
    );
  });

  it('names « Commenter » by its visible label', () => {
    const tools = renderTools(ROLES.REVIEWER);
    const comment = tools.querySelector('.tool.comment');
    expect(comment.textContent.trim()).toBe('block-tool-comment');
  });

  it.each([
    ['Enter', 'Enter', 'clone', 'duplicateBlock'],
    ['Space', ' ', 'delete', 'removeBlock'],
    ['Enter', 'Enter', 'comment', 'commentBlock'],
    ['Space', ' ', 'movedown', 'moveBlock'],
    ['Enter', 'Enter', 'save', 'saveBlock'],
  ])('%s on %s runs it', (_name, key, tool, action) => {
    const run = jest.fn();
    const tools = renderTools(ROLES.SUPER_ADMIN, { [action]: run });
    const event = new KeyboardEvent('keydown', {
      key,
      bubbles: true,
      cancelable: true,
    });
    tools.querySelector(`.tool.${tool}`).dispatchEvent(event);
    expect(run).toHaveBeenCalledTimes(1);
    expect(event.defaultPrevented).toBe(true);
  });

  it('lets the other keys go on', () => {
    const run = jest.fn();
    const tools = renderTools(ROLES.SUPER_ADMIN, { removeBlock: run });
    const event = new KeyboardEvent('keydown', {
      key: 'Tab',
      bubbles: true,
      cancelable: true,
    });
    tools.querySelector('.tool.delete').dispatchEvent(event);
    expect(run).not.toHaveBeenCalled();
    expect(event.defaultPrevented).toBe(false);
  });
});

// The header and the footer are blocks of the email but not items of its
// list: they are rendered with `with`, where `$index` does not exist. They
// have no tools, and rendering them must not stop the editor.
describe('the tools of a block outside the list of blocks', () => {
  function renderOutsideTheList(role) {
    const vm = { currentUser: userOfRole(role) };
    const root = {
      headerBlock: { id: 'header', _nextVariant: () => {} },
      t: (key) => key,
      userCan: (capability) => userCan(vm, capability),
      metadata: { hasTranslationFeature: false },
      commentBlock: () => {},
      isFeedMappableBlock: () => true,
      pressToolByKey: pressByKey,
    };
    const host = document.createElement('div');
    host.innerHTML = `<div data-bind="with: headerBlock">${TOOLS}</div>`;
    document.body.appendChild(host);
    ko.applyBindings(root, host);
    return host.querySelector('.tools');
  }

  it.each(Object.keys(TOOLS_BY_ROLE))(
    'renders, with no tool, for a %s',
    (role) => {
      const tools = renderOutsideTheList(role);
      expect(tools.querySelectorAll('.tool')).toHaveLength(0);
    }
  );
});

// The library tool on a composed block asks to compose as well, as the
// server does (ADR 0027).
describe('saving a composed block to the library', () => {
  const composed = {
    id: 'b1',
    type: 'blockBuilderBlock',
    builderHtml: '<p>composed</p>',
  };

  it.each([
    [ROLES.SUPER_ADMIN, true],
    [ROLES.GROUP_ADMIN_TECH, true],
    [ROLES.GROUP_ADMIN, true],
    [ROLES.REGULAR_USER, true],
    [ROLES.WRITER, false],
    [ROLES.REVIEWER, false],
  ])('for a %s: %s', (role, offered) => {
    expect(toolsOf(role, composed).includes('save')).toBe(offered);
  });
});
