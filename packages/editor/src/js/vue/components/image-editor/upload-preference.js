'use strict';

// The way to send what was picked on without editing it, which the strip under
// the top bar offers (ADR 0033). Whether the editor opens at all is the choice
// of the gallery's checkbox (bindings/image-editor-preference.js). A mixin for
// the editor, whose `this` it runs on.
module.exports = {
  props: {
    // a picture that was just picked, not one retouched from the gallery: only
    // that one can be sent on as it is
    fresh: { type: Boolean, default: false },
  },
  methods: {
    // Leaves without editing: the file picked goes on to be uploaded
    sendAsIs() {
      this.$emit('send-as-is');
    },
  },
};
