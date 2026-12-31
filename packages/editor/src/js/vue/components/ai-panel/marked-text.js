'use strict';

const Vue = require('vue/dist/vue.common');
const {
  readMarked,
} = require('../../../../../../shared/text-rephrasing/markers');

/**
 * A marked text as the reader will see it (ADR 0043): its bold in bold, the
 * words of its links underlined, its line breaks. The markers never show.
 */
const MarkedText = Vue.component('MarkedText', {
  props: { text: { type: String, required: true } },
  computed: {
    runs() {
      return readMarked(this.text).runs;
    },
  },
  template: `<span class="ai-panel__marked"><span v-for="(run, i) in runs" :key="i"
    :class="{ 'ai-panel__marked-bold': run.bold, 'ai-panel__marked-link': run.link }">{{ run.text }}</span></span>`,
});

module.exports = { MarkedText };
