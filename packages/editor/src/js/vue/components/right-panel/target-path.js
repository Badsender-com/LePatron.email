'use strict';

const Vue = require('vue/dist/vue.common');

let uid = 0;

/**
 * What an action or a comment is on, drawn as the path to it in the email
 * (ADR 0020): the whole email, then the block, then the field. One level is
 * picked. Native radios, so the arrows move between the levels.
 */
const TargetPath = Vue.component('TargetPath', {
  props: {
    // Said as the group's name.
    label: { type: String, required: true },
    value: { type: String, default: null },
    // [{ value, label, icon, depth, hint? }], the whole email first.
    levels: { type: Array, required: true },
    hideLabel: { type: Boolean, default: false },
    // Where the sub-levels will show, while nothing is selected: one short
    // line, so that they can be discovered.
    placeholder: { type: String, default: '' },
  },
  created() {
    uid += 1;
    this.name = `target-path-${uid}`;
  },
  template: `
    <fieldset class="target-path">
      <legend :class="hideLabel ? 'qc-sr-only' : 'target-path__legend'">{{ label }}</legend>
      <label v-for="level in levels" :key="level.value || 'email'" class="target-path__level">
        <input
          type="radio"
          class="qc-sr-only"
          :name="name"
          :value="level.value || ''"
          :checked="level.value === value"
          @change="$emit('input', level.value)"
        />
        <span class="target-path__row" :class="'target-path__row--depth-' + level.depth">
          <span :class="['lucide', level.icon]" aria-hidden="true"></span>
          <span class="target-path__name">{{ level.label }}</span>
          <span v-if="level.hint" class="target-path__hint">{{ level.hint }}</span>
        </span>
      </label>
      <div v-if="placeholder" class="target-path__placeholder">{{ placeholder }}</div>
    </fieldset>
  `,
});

module.exports = { TargetPath };
