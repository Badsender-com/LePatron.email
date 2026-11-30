/**
 * @jest-environment jsdom
 */

'use strict';

// Same contract as the HTML code widget, on the other flag: the block
// definition is injected into every template whatever the flags, so a mailing
// composed while `blockBuilderEnabled` was on keeps its block once it is turned
// off. The server keeps accepting that stored markup but refuses any other
// (mailing/synthetic-block-guard.js), so the panel must say the block can no
// longer be edited rather than let the user compose and then fail to save.
//
// The flag read here is the builder's own. Reading `htmlBlockEnabled` instead
// would still pass every test above — and would silently hand the builder to
// whoever has the raw HTML block, and withhold it from whoever does not.

const ko = require('knockout');

const widgetBlockBuilder = require('../../../packages/editor/src/js/ext/badsender-widget-block-builder.js');
const { userOfRole } = require('../helpers/current-user.js');

// The jQuery UI button binding is not what is under test.
ko.bindingHandlers.button = { init() {} };

function renderPanel(metadata, currentUser = userOfRole('regular_user')) {
  const plugin = widgetBlockBuilder();
  const vm = {
    metadata,
    t: (key) => key,
    currentUser,
    builderHtml: ko.observable('<p>composed</p>'),
    builderState: ko.observable('{"v":1}'),
  };
  plugin.viewModel(vm);

  const toggle = jest.fn();
  vm.toggleBlockBuilderModal = toggle;

  const host = document.createElement('div');
  host.innerHTML = plugin.widget().html('builderHtml', 'attr: {}', {});
  document.body.appendChild(host);
  ko.applyBindings(vm, host);

  return {
    vm,
    toggle,
    button: host.querySelector('.html-code-widget__button'),
    message: host.querySelector('.html-code-widget__disabled'),
  };
}

afterEach(() => {
  document.body.innerHTML = '';
});

describe('block builder widget, by role', () => {
  // A writer and a reviewer edit no structure: composing rewrites the block's
  // markup. The flag stays on, so the "disabled" sentence (about the template)
  // must not appear in their place.
  it.each([
    ['not loaded yet', () => null],
    ['without structure rights', userOfRole('writer')],
  ])('offers nothing to a user %s', (_label, currentUser) => {
    const { vm, toggle, button, message } = renderPanel(
      { blockBuilderEnabled: true },
      currentUser
    );

    expect(vm.canComposeBlocks()).toBe(false);
    expect(button.style.display).toBe('none');
    expect(message.style.display).toBe('none');

    vm.openBlockBuilder('builderHtml', vm);
    expect(toggle).not.toHaveBeenCalled();
  });
});

// Composing is a capability of its own (ADR 0027), no longer read off the
// right to edit a structure: a role may one day hold one without the other.
describe('block builder entry points, by capability', () => {
  const {
    capabilitiesOfRole,
    CAPABILITIES,
  } = require('../../../packages/shared/access/roles.js');

  const regularUserWithout = (capability) => () => ({
    role: 'regular_user',
    capabilities: capabilitiesOfRole('regular_user').filter(
      (held) => held !== capability
    ),
  });

  it('offers nothing to whoever may edit a structure but not compose', () => {
    const { vm, button } = renderPanel(
      { blockBuilderEnabled: true },
      regularUserWithout(CAPABILITIES.BLOCK_COMPOSE)
    );

    expect(vm.canComposeBlocks()).toBe(false);
    expect(button.style.display).toBe('none');
  });

  it('offers composing to whoever may compose', () => {
    const { vm } = renderPanel(
      { blockBuilderEnabled: true },
      regularUserWithout(CAPABILITIES.MAILING_EDIT_STRUCTURE)
    );

    expect(vm.canComposeBlocks()).toBe(true);
  });

  it('keeps the palette entry from whoever may not compose', () => {
    const composedDef = { type: 'blockBuilderBlock' };
    const templateDef = { type: 'textBlock' };

    const without = renderPanel(
      { blockBuilderEnabled: true },
      regularUserWithout(CAPABILITIES.BLOCK_COMPOSE)
    ).vm;
    expect(without.isOfferedInPalette(composedDef)).toBe(false);
    expect(without.isOfferedInPalette(templateDef)).toBe(true);

    document.body.innerHTML = '';

    const holder = renderPanel({ blockBuilderEnabled: true }).vm;
    expect(holder.isOfferedInPalette(composedDef)).toBe(true);
  });
});

// Saving to the library writes the library, not the email: a composed block
// asks to compose there too, but not for the right to write the email.
describe('saving a block to the library', () => {
  const {
    capabilitiesOfRole,
    CAPABILITIES,
  } = require('../../../packages/shared/access/roles.js');

  const composed = {
    type: 'blockBuilderBlock',
    builderHtml: '<p>composed</p>',
  };
  const emptyComposed = { type: 'blockBuilderBlock', builderHtml: '' };
  const templateBlock = { type: 'textBlock' };

  const userWithout = (role, capability) => () => ({
    role,
    capabilities: capabilitiesOfRole(role).filter(
      (held) => held !== capability
    ),
  });

  it.each([
    ['super_admin', true],
    ['company_admin_tech', true],
    ['company_admin', true],
    ['regular_user', true],
    ['writer', false],
    ['reviewer', false],
  ])('offers a composed block to a %s: %s', (role, offered) => {
    const { vm } = renderPanel({ blockBuilderEnabled: true }, userOfRole(role));
    expect(vm.offersSaveToLibrary(composed)).toBe(offered);
  });

  it('keeps a composed block from whoever may not compose', () => {
    const { vm } = renderPanel(
      { blockBuilderEnabled: true },
      userWithout('regular_user', CAPABILITIES.BLOCK_COMPOSE)
    );
    expect(vm.offersSaveToLibrary(composed)).toBe(false);
    expect(vm.offersSaveToLibrary(emptyComposed)).toBe(true);
    expect(vm.offersSaveToLibrary(templateBlock)).toBe(true);
  });

  it('keeps a composed block when the template does not allow the builder', () => {
    const { vm } = renderPanel({ blockBuilderEnabled: false });
    expect(vm.offersSaveToLibrary(composed)).toBe(false);
    expect(vm.offersSaveToLibrary(templateBlock)).toBe(true);
  });

  it('offers nothing without the right to add to the library', () => {
    const { vm } = renderPanel(
      { blockBuilderEnabled: true },
      userWithout('regular_user', CAPABILITIES.BLOCK_LIBRARY_ADD)
    );
    expect(vm.offersSaveToLibrary(templateBlock)).toBe(false);
    expect(vm.offersSaveToLibrary(composed)).toBe(false);
  });

  // The library is not this email: reading the email is enough to save from
  // it, while composing in it needs the right to write it.
  it('offers it in an email the user may only read', () => {
    const { vm } = renderPanel({ blockBuilderEnabled: true });
    vm.canWriteMailing = false;
    expect(vm.offersSaveToLibrary(composed)).toBe(true);
    expect(vm.canComposeBlocks()).toBe(false);
  });
});

describe('block builder widget', () => {
  it('registers itself under the block builder widget name', () => {
    expect(widgetBlockBuilder().widget().widget).toBe('blockBuilder');
  });

  it('offers composing when the template enables the builder', () => {
    const { button, message } = renderPanel({ blockBuilderEnabled: true });
    expect(button.style.display).not.toBe('none');
    expect(message.style.display).toBe('none');
  });

  it('says the block can no longer be edited when it does not', () => {
    const { button, message } = renderPanel({ blockBuilderEnabled: false });
    expect(button.style.display).toBe('none');
    expect(message.style.display).not.toBe('none');
    expect(message.textContent).toBe('widget-block-builder-disabled');
  });

  // The whole reason for a second flag.
  it('ignores the HTML code block flag entirely', () => {
    const withHtmlOnly = renderPanel({
      htmlBlockEnabled: true,
      blockBuilderEnabled: false,
    });
    expect(withHtmlOnly.button.style.display).toBe('none');

    document.body.innerHTML = '';

    const withBuilderOnly = renderPanel({
      htmlBlockEnabled: false,
      blockBuilderEnabled: true,
    });
    expect(withBuilderOnly.button.style.display).not.toBe('none');
  });

  it('does not open the builder when the block cannot be edited', () => {
    const { vm, toggle } = renderPanel({ blockBuilderEnabled: false });
    vm.openBlockBuilder('builderHtml', vm);
    expect(toggle).not.toHaveBeenCalled();
  });

  it('opens it with both the markup and the state to reopen from', () => {
    const { vm, toggle } = renderPanel({ blockBuilderEnabled: true });
    vm.openBlockBuilder('builderHtml', vm);

    expect(toggle).toHaveBeenCalledWith(true, {
      accessor: expect.any(Function),
      stateAccessor: expect.any(Function),
    });
    const passed = toggle.mock.calls[0][1];
    expect(passed.accessor()).toBe('<p>composed</p>');
    expect(passed.stateAccessor()).toBe('{"v":1}');
  });

  // A block stored before the state property existed, or one whose state
  // failed to serialise: the modal treats a null accessor as "nothing to
  // reopen" rather than throwing.
  it('passes a null state accessor when the block holds no state', () => {
    const plugin = widgetBlockBuilder();
    const vm = {
      metadata: { blockBuilderEnabled: true },
      t: (key) => key,
      currentUser: userOfRole('regular_user'),
      builderHtml: ko.observable('<p>composed</p>'),
    };
    plugin.viewModel(vm);
    const toggle = jest.fn();
    vm.toggleBlockBuilderModal = toggle;

    vm.openBlockBuilder('builderHtml', vm);

    expect(toggle.mock.calls[0][1].stateAccessor).toBeNull();
  });
});
