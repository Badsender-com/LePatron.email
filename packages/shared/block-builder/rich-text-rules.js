'use strict';

const {
  SPAN_STYLES,
  INLINE_STYLES,
  LINK_STYLES,
} = require('./rich-text-styles.js');

// What an email text may contain: what the editor's text toolbar writes
// (ADR 0041). `styles` is a closed list of properties (rich-text-styles.js);
// no class, no other attribute.
const ALLOWED = {
  strong: { attributes: [] },
  b: { attributes: [] },
  em: { attributes: [] },
  i: { attributes: [] },
  u: { attributes: [] },
  sup: { attributes: [] },
  sub: { attributes: [] },
  br: { attributes: [], void: true },
  a: { attributes: ['href'], styles: LINK_STYLES },
  // Only there for its styles: without one, it is dropped.
  span: { attributes: [], styles: SPAN_STYLES, bare: false },
  p: { attributes: [], block: true },
};

const { a: _link, br: _break, p: _paragraph, ...WORD_TAGS } = ALLOWED;

// What the label of a button may contain: the same, on one line and without a
// link, as it is one already.
const ALLOWED_INLINE = {
  ...WORD_TAGS,
  span: { ...ALLOWED.span, styles: INLINE_STYLES },
};

module.exports = { ALLOWED, ALLOWED_INLINE };
