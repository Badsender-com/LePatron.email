'use strict';

const template = require('./image-options.template.js');

/**
 * The options of the image tool (ADR 0033). It tells what the user asked for:
 * `file` (a File of the computer) and `gallery` (open the gallery to pick from).
 */
module.exports = {
  template,
  props: {
    // whether the user may pick from the galleries
    canPick: { type: Boolean, default: false },
    // a picture is being read: nothing else is started meanwhile
    busy: { type: Boolean, default: false },
    // what went wrong with the last picture, in the user's language
    error: { type: String, default: '' },
    messages: { type: Object, required: true },
  },
  methods: {
    onFile(event) {
      const [file] = event.target.files;
      // the same file can be chosen again, which a field keeping its value
      // would not report
      event.target.value = '';
      if (file) this.$emit('file', file);
    },
  },
};
