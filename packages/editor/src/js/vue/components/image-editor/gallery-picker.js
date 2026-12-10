'use strict';

const template = require('./gallery-picker.template.js');

/**
 * The gallery of the image editor, to pick a picture from (ADR 0033). It lists
 * what the user may pick, through the image sources it is given, and tells
 * what was chosen, through `pick` (the image of the list) and `close`.
 */
module.exports = {
  template,
  props: {
    // ext/editor-image-sources.js
    sources: { type: Object, required: true },
    messages: { type: Object, required: true },
  },
  data: () => ({ loading: true, failed: false, groups: [] }),
  mounted() {
    // the dialog takes the keyboard: Escape closes it, not the editor under it
    this.$nextTick(() => this.$refs.close && this.$refs.close.focus());
    this.sources
      .list()
      .then((groups) => {
        this.groups = groups;
      })
      .catch((error) => {
        console.error('[image editor] could not list the gallery', error);
        this.failed = true;
      })
      .then(() => {
        this.loading = false;
      });
  },
};
