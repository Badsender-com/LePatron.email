'use strict';

// Every string the builder shows goes through the editor's dictionaries. The
// panel and the list hold i18n keys, not French; a key with no entry would
// show up as the key itself.

const {
  LABEL_KEYS,
} = require('../../../packages/editor/src/js/vue/components/block-builder-modal/element-settings.js');
const {
  PALETTE,
  ELEMENT_LIST_LABEL_KEYS,
} = require('../../../packages/editor/src/js/vue/components/block-builder-modal/element-list.js');
const {
  ROW_LABEL_KEYS,
} = require('../../../packages/editor/src/js/vue/components/block-builder-modal/row-settings.js');
const {
  ROW_LAYOUT_LABEL_KEYS,
} = require('../../../packages/editor/src/js/vue/components/block-builder-modal/row-layout-bar.js');
const MODAL_TEMPLATE = require('../../../packages/editor/src/js/vue/components/block-builder-modal/modal-template.js');
const COMPOSITION_TEMPLATE = require('../../../packages/editor/src/js/vue/components/composition-panel/composition-template.js');
const fr = require('../../../public/lang/badsender-fr.js');
const en = require('../../../public/lang/badsender-en.js');

// The keys the modal's template asks `vm.t` for, read off the template itself so
// a key added there is checked without being listed here.
const templateKeys = Array.from(
  (MODAL_TEMPLATE + COMPOSITION_TEMPLATE).matchAll(/vm\.t\('([^']+)'[,)]/g),
  (match) => match[1]
);

// Strings written into the preview iframe, rather than through the template.
// The starters are in LABEL_KEYS, which the modal resolves for both places.
// The row panel's labels carry variables, so it builds them in script.
const scriptKeys = [
  'block-builder-drop-here',
  'composition-no-content',
  'composition-only-texts',
  'composition-row',
  'composition-row-one',
  'composition-fold',
  'composition-unfold',
  'composition-block-padding-top',
  'composition-block-padding-bottom',
  'left-bar-structure',
]
  .concat(ROW_LABEL_KEYS)
  .concat(ROW_LAYOUT_LABEL_KEYS)
  .concat(ELEMENT_LIST_LABEL_KEYS);

const keys = Array.from(
  new Set(
    LABEL_KEYS.concat(PALETTE.map((entry) => entry.labelKey))
      .concat(templateKeys)
      .concat(scriptKeys)
  )
);

describe('block builder strings', () => {
  it('reads keys off the template', () => {
    expect(templateKeys).toContain('block-builder-preview-title');
  });

  it.each(keys)('%s is translated in French and English', (key) => {
    expect(fr[key]).toEqual(expect.any(String));
    expect(en[key]).toEqual(expect.any(String));
  });
});
