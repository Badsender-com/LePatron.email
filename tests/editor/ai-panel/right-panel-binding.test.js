/**
 * @jest-environment jsdom
 */
'use strict';

/**
 * The shell behaviours every right panel gets from the `rightPanel` binding
 * (ext/right-panel.js): shown or hidden and inert, Escape to close, focus moved
 * in on open and given back to its toggle on close.
 */

const ko = require('knockout');
const $ = require('jquery');
const {
  installRightPanel,
} = require('../../../packages/editor/src/js/ext/right-panel');

// `after`: other panels, after the quality one as in toolbox.tmpl.html.
function mount(after = '') {
  document.body.innerHTML = `
    <button id="toggle" aria-controls="toolquality">Tester</button>
    <button id="field-icon">Icône d'un champ</button>
    <div id="toolquality" class="slidebar right-panel" data-bind="rightPanel: 'quality'">
      <h2 id="title" tabindex="-1">Titre</h2>
      <button id="close">Fermer</button>
    </div>${after}`;
  const vm = {};
  installRightPanel(vm, ko);
  ko.applyBindings(vm, document.body);
  return { vm, panel: document.getElementById('toolquality') };
}

afterEach(() => {
  ko.cleanNode(document.body);
  jest.useRealTimers();
});

describe('the right panel binding', () => {
  it('hides a closed panel and makes it inert', () => {
    const { panel } = mount();
    expect(panel.classList.contains('hidden')).toBe(true);
    expect(panel.hasAttribute('inert')).toBe(true);
  });

  it('shows the open panel, no longer inert, and moves the focus in', () => {
    jest.useFakeTimers();
    const { vm, panel } = mount();
    vm.rightPanel.show('quality');
    jest.runAllTimers();
    expect(panel.classList.contains('hidden')).toBe(false);
    expect(panel.hasAttribute('inert')).toBe(false);
    expect(document.activeElement.id).toBe('close');
  });

  it('closes the tooltip of its toggle as it opens: the label would sit over the panel', () => {
    // The editor's jQuery UI, as the page loads it: a global over jQuery.
    global.jQuery = $;
    require('jquery-ui-package');
    const { vm } = mount();
    const toggle = $('#toggle').attr('title', 'Tester l’email');
    // Opened as the pointer would, without its fades; placed within the
    // page, which jsdom can measure, rather than the window.
    toggle.tooltip({
      show: false,
      hide: false,
      position: { my: 'left top', at: 'left bottom', within: 'body' },
    });
    toggle.trigger('mouseover');
    expect(document.querySelectorAll('.ui-tooltip')).toHaveLength(1);
    vm.rightPanel.show('quality');
    expect(document.querySelectorAll('.ui-tooltip')).toHaveLength(0);
    toggle.tooltip('destroy');
  });

  it('closes on Escape', () => {
    const { vm, panel } = mount();
    vm.rightPanel.show('quality');
    panel.dispatchEvent(new KeyboardEvent('keydown', { key: 'Escape' }));
    expect(vm.rightPanel.open()).toBeNull();
  });

  it('stays open on an Escape already consumed inside it', () => {
    const { vm } = mount();
    vm.rightPanel.show('quality');
    const field = document.getElementById('close');
    field.addEventListener('keydown', (event) => event.preventDefault());
    field.dispatchEvent(
      new KeyboardEvent('keydown', {
        key: 'Escape',
        bubbles: true,
        cancelable: true,
      })
    );
    expect(vm.rightPanel.open()).toBe('quality');
  });

  it('gives the focus back to its toggle when it closes', () => {
    jest.useFakeTimers();
    const { vm } = mount();
    vm.rightPanel.show('quality');
    jest.runAllTimers();
    vm.rightPanel.hide();
    expect(document.activeElement.id).toBe('toggle');
  });

  it('leaves the focus where the panel put it on open', () => {
    jest.useFakeTimers();
    const { vm } = mount();
    vm.rightPanel.show('quality');
    // The panel focuses its own title before the binding's turn comes.
    document.getElementById('title').focus();
    jest.runAllTimers();
    expect(document.activeElement.id).toBe('title');
  });

  it('gives the focus back to what opened it, rather than its toggle', () => {
    jest.useFakeTimers();
    const { vm } = mount();
    document.getElementById('field-icon').focus();
    vm.rightPanel.show('quality');
    jest.runAllTimers();
    vm.rightPanel.hide();
    expect(document.activeElement.id).toBe('field-icon');
  });

  it('opened from inside another panel, gives the focus back to that panel toggle', () => {
    jest.useFakeTimers();
    const { vm } = mount(`
      <div id="toolcomments" data-bind="rightPanel: 'comments'">
        <textarea id="comment-field"></textarea>
      </div>`);

    vm.rightPanel.show('quality');
    jest.runAllTimers();
    // "Add comment", inside the quality panel.
    document.getElementById('close').focus();
    vm.rightPanel.show('comments');
    jest.runAllTimers();
    expect(document.activeElement.id).toBe('comment-field');

    vm.rightPanel.hide();
    expect(document.activeElement.id).toBe('toggle');
  });

  it('hides a panel when another one opens', () => {
    const { vm, panel } = mount();
    vm.rightPanel.show('quality');
    vm.rightPanel.show('comments');
    expect(panel.classList.contains('hidden')).toBe(true);
  });
});
