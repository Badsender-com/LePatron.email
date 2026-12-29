'use strict';

// Text element. The markup is in components/text.vue; see index.js for how it
// gets here. `content` is RICH_TEXT: an allow-list rebuild, not an escape —
// see rich-text.js.

const { defineTemplate } = require('../template.js');
const {
  defaultsOf,
  translatableOf,
  requiredOf,
  canvasSlotOf,
} = require('../manifest.js');

const renderTemplate = defineTemplate(
  require('../components/text.compiled.js').default
);

const EXACT_LINES = 'mso-line-height-rule:exactly';
const GROWING_LINES = 'mso-line-height-rule:at-least';
const SIZED_WORDS = /<span style="[^"]*font-size:/;

/**
 * Outlook on Windows holds a line to the exact height it is told, and cuts off
 * words set larger than the rest. With some in the text, the height becomes the
 * least a line takes; without, the markup is what it always was.
 *
 * @param {Object} [values]
 * @returns {string}
 */
function render(values) {
  const html = renderTemplate(values);
  return SIZED_WORDS.test(html)
    ? html.replace(EXACT_LINES, GROWING_LINES)
    : html;
}
render.slots = renderTemplate.slots;

const manifest = require('../components/text.slots.js');

// Typed as the generator expects — see ../manifest.js.
const defaults = defaultsOf(manifest);

// What a translation may rewrite — see ../manifest.js.
const translatable = translatableOf(manifest);

// The slot without which it is not sent — see ../manifest.js.
const required = requiredOf(manifest);

// The slot edited in the email itself — see ../manifest.js.
const canvasSlot = canvasSlotOf(manifest);

module.exports = {
  type: 'text',
  render,
  defaults,
  translatable,
  required,
  canvasSlot,
};
