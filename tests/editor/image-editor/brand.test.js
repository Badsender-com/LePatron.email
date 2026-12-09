/**
 * @jest-environment jsdom
 */
'use strict';

// The brand of the company, as the editor wears it: two CSS variables, which a
// new text and a new shape start with.

const {
  brandColors,
} = require('../../../packages/editor/src/js/image-editor/brand');

const root = document.documentElement;

afterEach(() => {
  root.style.removeProperty('--v-primary-base');
  root.style.removeProperty('--v-accent-base');
});

describe('image editor brand colours', () => {
  it('has none when the editor was given no brand', () => {
    expect(brandColors()).toEqual({ primary: null, accent: null });
  });

  it('reads the primary and the accent colour, written #rrggbb', () => {
    root.style.setProperty('--v-primary-base', ' #093040 ');
    root.style.setProperty('--v-accent-base', 'rgb(0, 172, 220)');

    expect(brandColors()).toEqual({ primary: '#093040', accent: '#00acdc' });
  });

  it('leaves out what is not a colour', () => {
    root.style.setProperty('--v-primary-base', 'var(--nowhere)');
    root.style.setProperty('--v-accent-base', '#abc');

    expect(brandColors()).toEqual({ primary: null, accent: '#aabbcc' });
  });
});
