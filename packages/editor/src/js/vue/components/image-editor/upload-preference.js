'use strict';

const preferences = require('../../../image-editor/preferences');

// Whether the editor opens on every image that is uploaded, which its user can
// turn off from the strip under its top bar (ADR 0033), and the way to send what
// was picked on without editing it. A mixin for the editor, whose `this` it
// runs on.
module.exports = {
  props: {
    // a picture that was just picked, not one retouched from the gallery: only
    // that one can be sent on as it is
    fresh: { type: Boolean, default: false },
  },
  data: () => ({ opensOnUpload: preferences.opensOnUpload() }),
  methods: {
    toggleOpensOnUpload(event) {
      this.opensOnUpload = event.target.checked;
      preferences.setOpensOnUpload(this.opensOnUpload);
    },
    // Leaves without editing: the file picked goes on to be uploaded
    sendAsIs() {
      this.$emit('send-as-is');
    },
  },
};
