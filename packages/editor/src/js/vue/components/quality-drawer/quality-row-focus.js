// Where the focus goes when a row of the checks leaves its place: ignored,
// it goes from the list of findings to deal with; restored, it comes back.

const IGNORED_TOGGLE = '#qc-group-toggle-ignored';

/**
 * The heads of the rows still to deal with, in the order shown.
 * @param {Element} root - the checks panel
 * @returns {Element[]}
 */
function activeHeads(root) {
  return Array.from(
    root.querySelectorAll('.qc-group:not(.qc-group--ignored) .qc-row__head')
  );
}

const rowIdOf = (head) => head.closest('.qc-row').dataset.rowId;

/**
 * The ids of the rows still to deal with, in the order shown.
 * @param {Element} root
 * @returns {string[]}
 */
const activeRowIds = (root) => activeHeads(root).map(rowIdOf);

/**
 * The head of a row still to deal with.
 * @param {Element} root
 * @param {string} id - the row's item id
 * @returns {?Element}
 */
function headOfRow(root, id) {
  return activeHeads(root).find((head) => rowIdOf(head) === id) || null;
}

/**
 * After a row left the list: the next row of what was shown, the one before
 * when it was the last, the ignored group's title when none is left.
 * @param {Element} root
 * @param {string[]} before - the ids shown before the row left
 * @param {number} at - the row's place among them
 * @returns {?Element}
 */
function focusTargetAfter(root, before, at) {
  const headOf = (id) => headOfRow(root, id);
  const next =
    at === -1
      ? null
      : before.slice(at + 1).map(headOf).find(Boolean) ||
        before.slice(0, at).reverse().map(headOf).find(Boolean);
  return next || root.querySelector(IGNORED_TOGGLE);
}

/**
 * @param {Element} root
 * @returns {?Element} the title of the ignored group
 */
const ignoredToggle = (root) => root.querySelector(IGNORED_TOGGLE);

module.exports = { activeRowIds, headOfRow, focusTargetAfter, ignoredToggle };
