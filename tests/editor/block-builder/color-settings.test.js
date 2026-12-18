/**
 * @jest-environment jsdom
 */

'use strict';

// A colour of the builder is taken with the editor's own picker, the one with
// the company's colours, and not with the browser's colour field.
//
// The browser's field was the one control the builder had, and on macOS it
// shifts what is pasted into it by a colour profile: #CCD4DA came back as
// #CCD3DA, so a brand colour could not be had exactly. It also offers none of
// the company's colours.
//
// And a colour of the builder is always opaque: it goes into an email, where
// eight hex digits are not read by every client (Outlook among them), and a
// `bgcolor` takes six.

const Vue = require('vue/dist/vue.common');
const {
  ElementSettingsComponent,
} = require('../../../packages/editor/src/js/vue/components/block-builder-modal/element-settings.js');
const picker = require('../../../packages/editor/src/js/image-editor/color-picker');

const LABELS = {
  'block-builder-field-color': 'Couleur',
  'block-builder-field-background': 'Fond',
  'block-builder-field-text-color': 'Couleur du texte',
};

function mount(element) {
  const changes = [];
  const host = document.body.appendChild(document.createElement('div'));
  new Vue({
    render(h) {
      return h(ElementSettingsComponent, {
        props: { element, labels: LABELS },
        on: { change: (change) => changes.push(change) },
      });
    },
  }).$mount(host);
  return { changes };
}

const swatches = () =>
  Array.from(document.querySelectorAll('[data-editor-color]'));

afterEach(() => {
  picker.unregister();
  document.body.innerHTML = '';
});

describe('block builder colours', () => {
  it('are taken on a swatch, not on the browser’s colour field', () => {
    mount({ type: 'divider', color: '#cccccc', thickness: 1 });

    expect(swatches()).toHaveLength(1);
    // the browser's field is only the fallback, out of sight and out of reach
    const visibleNative = document.querySelector(
      'input[type="color"]:not([data-editor-color-native])'
    );
    expect(visibleNative).toBeNull();
  });

  it('name each swatch after what it colours', () => {
    mount({
      type: 'button',
      label: 'Go',
      href: '',
      backgroundColor: '#007acd',
      color: '#ffffff',
      borderRadius: 4,
      align: 'center',
    });

    expect(swatches().map((s) => s.getAttribute('aria-label'))).toEqual([
      'Fond (#007acd)',
      'Couleur du texte (#ffffff)',
    ]);
  });

  // As for every other field of the panel: the label is the control's, and a
  // click on its words reaches it.
  it('are tied to the label above them', () => {
    const shared = { show: jest.fn() };
    picker.register(shared);
    mount({ type: 'divider', color: '#cccccc', thickness: 1 });

    const label = Array.from(document.querySelectorAll('label')).find(
      (candidate) => candidate.textContent === 'Couleur'
    );
    expect(document.getElementById(label.htmlFor)).toBe(swatches()[0]);

    label.click();

    expect(shared.show).toHaveBeenCalledTimes(1);
  });

  it('open the editor’s picker on the element’s colour', () => {
    const shared = { show: jest.fn() };
    picker.register(shared);
    mount({ type: 'divider', color: '#CCD4DA', thickness: 1 });

    swatches()[0].click();

    expect(shared.show).toHaveBeenCalledTimes(1);
    expect(shared.show.mock.calls[0][1]).toBe('#ccd4da');
  });

  it('keep the colour chosen exactly as it was given', () => {
    const shared = { show: jest.fn() };
    picker.register(shared);
    const { changes } = mount({ type: 'text', content: 'x', color: '#000000' });
    swatches()[0].click();
    const [, , whenChosen] = shared.show.mock.calls[0];

    whenChosen('#CCD4DA');

    expect(changes).toEqual([{ key: 'color', value: '#ccd4da' }]);
  });

  it('are always opaque, whatever opacity the picker was left on', () => {
    const shared = { show: jest.fn() };
    picker.register(shared);
    const { changes } = mount({ type: 'divider', color: '#000000' });
    swatches()[0].click();
    const [, , whenChosen] = shared.show.mock.calls[0];

    whenChosen('rgba(0, 122, 205, 0.5)');

    expect(changes).toEqual([{ key: 'color', value: '#007acd' }]);
  });
});
