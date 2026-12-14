'use strict';

// What a user keeps from one editing session to the next (ADR 0033): kept in the
// browser, like the other preferences of the editor, and never required: a
// browser that will not store anything (a private window, storage blocked) gets
// the default, and loses the choice with the tab.

const OPEN_ON_UPLOAD = 'badsender.imageEditor.openOnUpload';
// the choice of this page, for a browser that keeps nothing
let chosen = null;

const storage = () => {
  try {
    return window.localStorage;
  } catch (error) {
    return null;
  }
};

/**
 * Whether the editor opens by itself on every image that is uploaded. It does
 * until the user says otherwise.
 * @returns {boolean}
 */
function opensOnUpload() {
  try {
    const store = storage();
    if (store) return store.getItem(OPEN_ON_UPLOAD) !== 'false';
  } catch (error) {
    // read from the page below
  }
  return chosen !== false;
}

/**
 * @param {boolean} opens
 */
function setOpensOnUpload(opens) {
  chosen = Boolean(opens);
  try {
    const store = storage();
    if (store) store.setItem(OPEN_ON_UPLOAD, opens ? 'true' : 'false');
  } catch (error) {
    // nothing to keep it in: the choice lasts until the page is closed
  }
}

/**
 * Whether the editor opens on a file that is being uploaded. A GIF or an SVG
 * never reaches it (it flattens what it opens); a picture that is already in
 * the gallery and is being retouched always does, since the user asked for it;
 * a new upload does unless the user turned that off.
 * @param {{type: string, editingExistingImage?: boolean}} upload
 */
function shouldOpenEditor({ type, editingExistingImage = false }) {
  if (/gif|svg/.test(type)) return false;
  return editingExistingImage || opensOnUpload();
}

module.exports = { opensOnUpload, setOpensOnUpload, shouldOpenEditor };
