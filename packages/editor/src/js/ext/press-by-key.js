'use strict';

/**
 * Keydown handler of an element that acts as a button (`role="button"`,
 * `tabindex="0"`): Enter and Space click it, as they would a `<button>`, so
 * the keyboard reaches the action its click binding holds. Other keys go on.
 *
 * @param {*} _data the Knockout binding's data, unused
 * @param {KeyboardEvent} event
 * @returns {boolean} false once handled, so Knockout cancels the key's default
 */
function pressByKey(_data, event) {
  if (event.key !== 'Enter' && event.key !== ' ') return true;
  event.preventDefault();
  event.currentTarget.click();
  return false;
}

module.exports = { pressByKey };
