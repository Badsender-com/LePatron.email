'use strict';

const Vue = require('vue/dist/vue.common');
const { CommentChoice } = require('./comment-choice');
const { MentionTextarea } = require('./mention-textarea');

let uid = 0;

// Each value with its icon; a priority wears the colour of its badge on the
// cards, a type the accent.
const CATEGORIES = [
  ['general', 'lucide-message-square'],
  ['design', 'lucide-paintbrush'],
  ['content', 'lucide-file-text'],
];
const SEVERITIES = [
  ['info', 'lucide-info'],
  ['important', 'lucide-triangle-alert'],
  ['blocking', 'lucide-alert-circle'],
];

/**
 * The comment form, in the panel's foot (ADR 0020, boards v3-comments-c1 to
 * c5): the text, with mentions; its target is the path at the top of the
 * panel (decision 7);
 * « Type » and « Priorité », as pills; « Ajouter », and « Approuver l'email » for whom
 * may approve, disabled with its reason while a blocking comment is open.
 *
 * It holds nothing: the draft is the comments' store's, and each choice an
 * event the panel carries out.
 */
const CommentComposer = Vue.component('CommentComposer', {
  components: { CommentChoice, MentionTextarea },
  props: {
    text: { type: String, default: '' },
    users: { type: Array, default: () => [] },
    category: { type: String, default: 'general' },
    severity: { type: String, default: 'info' },
    canApprove: { type: Boolean, default: false },
    approveBlocked: { type: Boolean, default: false },
    // A comment or an approval on its way: no second one by a double click.
    // The panel sets it as it receives `submit` or `approve`, before waiting.
    busy: { type: Boolean, default: false },
    t: { type: Function, required: true },
  },
  computed: {
    categories() {
      return CATEGORIES.map(([value, icon]) => ({
        value,
        icon,
        tone: 'neutral',
        label: this.t(`comments-category-${value}`),
      }));
    },
    severities() {
      return SEVERITIES.map(([value, icon]) => ({
        value,
        icon,
        // The colour code of the badges on the cards, for what calls for
        // attention: « info » looks like a type.
        tone: value === 'info' ? 'neutral' : value,
        label: this.t(`comments-severity-${value}`),
      }));
    },
  },
  created() {
    uid += 1;
    // Kept focusable while disabled, so that its reason is read from it.
    this.reasonId = `comments-approve-blocked-${uid}`;
  },
  methods: {
    focus() {
      this.$refs.text.focus();
    },
  },
  template: `
    <form class="comment-composer" :aria-busy="busy ? 'true' : 'false'" @submit.prevent="busy || !text.trim() || $emit('submit')">
      <mention-textarea
        ref="text"
        :value="text"
        :users="users"
        :label="t('comments-placeholder')"
        :placeholder="t('comments-placeholder')"
        :t="t"
        @input="$emit('input', $event)"
        @mention="$emit('mention', $event)"
      ></mention-textarea>
      <comment-choice class="comment-composer__type" :label="t('comments-type')" :value="category" :options="categories" @input="$emit('category', $event)"></comment-choice>
      <comment-choice class="comment-composer__priority" :label="t('comments-priority')" :value="severity" :options="severities" @input="$emit('severity', $event)"></comment-choice>
      <!-- Who may approve: below a rule across the foot (boards c3, c5). -->
      <div :class="{ 'comment-composer__approval': canApprove }">
      <p v-if="canApprove && approveBlocked" :id="reasonId" class="comment-composer__blocked">
        <span class="lucide lucide-alert-circle" aria-hidden="true"></span>{{ t('comments-approve-blocked') }}
      </p>
      <div class="comment-composer__actions">
        <button
          v-if="canApprove"
          type="button"
          class="qc-button qc-button--outline comment-composer__approve"
          :aria-disabled="approveBlocked || busy ? 'true' : 'false'"
          :aria-describedby="approveBlocked ? reasonId : null"
          @click="approveBlocked || busy || $emit('approve')"
        >
          <span class="lucide lucide-check-check" aria-hidden="true"></span>{{ t('comments-approve-email') }}
        </button>
        <button type="submit" class="qc-button qc-button--cta comment-composer__add" :disabled="busy || !text.trim()">{{ t('comments-add') }}</button>
      </div>
      </div>
    </form>
  `,
});

module.exports = { CommentComposer };
