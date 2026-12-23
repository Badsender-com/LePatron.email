'use strict';

const Vue = require('vue/dist/vue.common');

let uid = 0;

/**
 * A choice of the comment form made at a glance: « Type », « Priorité ». Every
 * value is on screen, as a pill with its icon and its colour, so that nothing
 * has to be opened. Native radios: the group takes one tab stop and the arrows
 * move within it.
 */
const CommentChoice = Vue.component('CommentChoice', {
  props: {
    label: { type: String, required: true },
    value: { type: String, required: true },
    // [{ value, label, icon, tone }]
    options: { type: Array, required: true },
  },
  created() {
    uid += 1;
    this.name = `comment-choice-${uid}`;
  },
  template: `
    <fieldset class="comment-choice">
      <legend class="comment-choice__label">{{ label }}</legend>
      <div class="comment-choice__options">
        <label v-for="option in options" :key="option.value" :class="['comment-choice__option', 'comment-choice__option--' + option.tone]">
          <input type="radio" class="qc-sr-only" :name="name" :value="option.value" :checked="option.value === value" @change="$emit('input', option.value)">
          <span class="comment-choice__pill">
            <span :class="['lucide', option.icon]" aria-hidden="true"></span>{{ option.label }}
          </span>
        </label>
      </div>
    </fieldset>
  `,
});

module.exports = { CommentChoice };
