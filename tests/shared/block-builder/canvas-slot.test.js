'use strict';

const {
  canvasSlotOf,
} = require('../../../packages/shared/block-builder/manifest.js');
const {
  ELEMENTS,
} = require('../../../packages/shared/block-builder/elements/index.js');

describe('the slot of an element edited in the canvas', () => {
  it('is its text, its label or its image', () => {
    const slots = ELEMENTS.reduce(
      (all, { type, canvasSlot }) => ({ ...all, [type]: canvasSlot || null }),
      {}
    );
    expect(slots).toEqual({
      text: { key: 'content', tool: 'rich-text' },
      image: { key: 'src', tool: 'image' },
      button: { key: 'label', tool: 'inline-text' },
      divider: null,
      spacer: null,
    });
  });

  it('refuses two of them, and a tool that writes another context', () => {
    const slot = { context: 'INLINE_TEXT', canvas: 'inline-text' };
    expect(() => canvasSlotOf({ slots: { a: slot, b: slot } })).toThrow();
    expect(() =>
      canvasSlotOf({ slots: { a: { context: 'URL', canvas: 'rich-text' } } })
    ).toThrow();
    expect(() =>
      canvasSlotOf({ slots: { a: { ...slot, context: 'TEXT' } } })
    ).toThrow();
  });
});
