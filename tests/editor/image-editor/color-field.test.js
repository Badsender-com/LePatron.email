/**
 * @jest-environment jsdom
 */
'use strict';

// Epic #1717, ticket #1723 — the control a tool puts in its options to take a
// colour: a swatch that opens the editor's own picker, with the company's
// colours, and gives the colour back through `input`, as v-model does. With no
// picker to open it is the browser's colour field instead, so a tool is never
// without a way to choose.

const Vue = require('vue/dist/vue.common');
const ColorField = require('../../../packages/editor/src/js/vue/components/image-editor/color-field');
const picker = require('../../../packages/editor/src/js/image-editor/color-picker');

const flush = () => new Promise((resolve) => setTimeout(resolve, 0));

const mount = (props = {}) => {
  const emitted = [];
  const vm = new Vue({
    data: () => ({ value: 'value' in props ? props.value : '#336699' }),
    render(h) {
      return h(ColorField, {
        props: { label: 'Couleur du texte', ...props, value: this.value },
        on: { input: (color) => emitted.push(color) },
      });
    },
  }).$mount(document.body.appendChild(document.createElement('div')));
  return { vm, emitted };
};

const swatch = () => document.querySelector('[data-editor-color]');
const native = () => document.querySelector('[data-editor-color-native]');

beforeEach(() => {
  document.body.innerHTML = '';
});

afterEach(() => picker.unregister());

describe('image editor colour field — as a tool shows it', () => {
  // The colour is said, not only shown: a screen reader has no other way to
  // know it, and a white swatch on a white panel shows next to nothing.
  it('shows the colour it has on a swatch, named after what it colours and the colour it is', () => {
    mount();

    expect(swatch().style.backgroundColor).toBe('rgb(51, 102, 153)');
    expect(swatch().getAttribute('aria-label')).toBe(
      'Couleur du texte (#336699)'
    );
    expect(swatch().getAttribute('title')).toBe('Couleur du texte (#336699)');
  });

  it('puts the id it is given on the swatch, for a <label for>', () => {
    mount({ id: 'field-color' });

    expect(swatch().id).toBe('field-color');
  });

  it('follows the colour it is given', async () => {
    const { vm } = mount();

    vm.value = '#ff0000';
    await flush();

    expect(swatch().style.backgroundColor).toBe('rgb(255, 0, 0)');
  });

  it('is its colour, and a checkerboard only when it has none', async () => {
    const { vm } = mount();
    expect(swatch().classList.contains('image-editor__swatch--empty')).toBe(
      false
    );

    vm.value = null;
    await flush();

    expect(swatch().classList.contains('image-editor__swatch--empty')).toBe(
      true
    );
  });

  it('draws a colour that is not opaque over a checkerboard, so that it reads as it is', async () => {
    const { vm } = mount();

    vm.value = '#ff000080';
    await flush();

    // jsdom keeps no gradient in a style, so what the field computes is read
    const { swatchStyle } = vm.$children[0];
    expect(swatchStyle.backgroundImage).toContain('linear-gradient(#ff000080');
    expect(swatchStyle.backgroundImage).toContain('repeating-conic-gradient');
    expect(swatchStyle.backgroundColor).toBeUndefined();
  });

  it('gives the browser’s own field the six digits it takes, whatever the opacity', async () => {
    const { vm } = mount();

    vm.value = '#ff000080';
    await flush();

    expect(document.querySelector('[data-editor-color-native]').value).toBe(
      '#ff0000'
    );
  });

  it('shows no colour as an empty swatch, still named', () => {
    mount({ value: null });

    expect(swatch().style.backgroundColor).toBe('');
    expect(swatch().getAttribute('aria-label')).toBe('Couleur du texte');
  });

  it('cannot be opened when it is disabled', () => {
    const shared = { show: jest.fn() };
    picker.register(shared);
    mount({ disabled: true });

    swatch().click();

    expect(swatch().disabled).toBe(true);
    expect(shared.show).not.toHaveBeenCalled();
  });
});

describe('image editor colour field — with the editor’s picker', () => {
  it('opens the picker on its own colour when the swatch is clicked', () => {
    const shared = { show: jest.fn() };
    picker.register(shared);
    mount();

    swatch().click();

    expect(shared.show).toHaveBeenCalledTimes(1);
    expect(shared.show.mock.calls[0][1]).toBe('#336699');
  });

  it('gives the colour chosen back, as six hex digits', () => {
    const shared = { show: jest.fn() };
    picker.register(shared);
    const { emitted } = mount();
    swatch().click();
    const [, , whenChosen] = shared.show.mock.calls[0];

    whenChosen('#FF8800');

    expect(emitted).toEqual(['#ff8800']);
  });

  it('does not use the browser’s field when the picker is there', () => {
    const shared = { show: jest.fn() };
    picker.register(shared);
    mount();
    const nativeClick = jest.fn();
    native().addEventListener('click', nativeClick);

    swatch().click();

    expect(nativeClick).not.toHaveBeenCalled();
  });
});

describe('image editor colour field — without the editor’s picker', () => {
  it('falls back to the browser’s colour field, on its colour', () => {
    mount();
    const nativeClick = jest.fn();
    native().addEventListener('click', nativeClick);

    swatch().click();

    expect(nativeClick).toHaveBeenCalledTimes(1);
    expect(native().type).toBe('color');
    expect(native().value).toBe('#336699');
  });

  it('gives the colour chosen there back, in the same form', () => {
    const { emitted } = mount();

    native().value = '#00ff00';
    native().dispatchEvent(new Event('input', { bubbles: true }));

    expect(emitted).toEqual(['#00ff00']);
  });

  it('keeps the browser’s field out of the way of keyboard and screen readers', () => {
    mount();

    expect(native().getAttribute('tabindex')).toBe('-1');
    expect(native().getAttribute('aria-hidden')).toBe('true');
  });
});

describe('image editor colour field — opaque', () => {
  it('drops the opacity of the colour chosen when it takes only opaque colours', () => {
    const shared = { show: jest.fn() };
    picker.register(shared);
    const { emitted } = mount({ opaque: true });
    swatch().click();
    const [, , whenChosen] = shared.show.mock.calls[0];

    whenChosen('#ff880080');

    expect(emitted).toEqual(['#ff8800']);
  });

  // The picker's opacity at 0 is #rrggbb00: six digits of it would be a flat
  // colour (black, from `transparent`) nobody chose.
  it('gives nothing back for a colour it would have to make opaque out of nothing', () => {
    const shared = { show: jest.fn() };
    picker.register(shared);
    const { emitted } = mount({ opaque: true });
    swatch().click();
    const [, , whenChosen] = shared.show.mock.calls[0];

    whenChosen('transparent');
    whenChosen('#ff880000');

    expect(emitted).toEqual([]);
  });

  it('keeps the opacity otherwise, as a tool of the image editor needs it', () => {
    const shared = { show: jest.fn() };
    picker.register(shared);
    const { emitted } = mount();
    swatch().click();
    const [, , whenChosen] = shared.show.mock.calls[0];

    whenChosen('#ff880080');

    expect(emitted).toEqual(['#ff880080']);
  });
});
