'use strict';

const Vue = require('vue/dist/vue.common');
const { CommentText } = require('./comment-text');
const { authorOf } = require('../../../ext/comments/comments-thread');

/**
 * A comment of the panel and its replies (ADR 0020, board v3-comments-c1):
 * who and when, its priority while open, its type, what it is on (a block,
 * with « Aller au bloc », or the whole email), its text, then the actions the
 * user may take. A resolved comment shows folded until opened.
 *
 * It only asks: each action is an event the panel carries out. The slot below
 * the replies holds the reply being written (the panel's form).
 */
const CommentItem = Vue.component('CommentItem', {
  components: { CommentText },
  props: {
    comment: { type: Object, required: true },
    replies: { type: Array, default: () => [] },
    t: { type: Function, required: true },
    formatDate: { type: Function, required: true },
    // The label of a block by its id, and whether it is still in the email.
    labelOf: { type: Function, required: true },
    blockExists: { type: Function, required: true },
    // What the user may do with a comment: can('edit' | 'delete', comment).
    can: { type: Function, required: true },
  },
  data: () => ({ unfolded: false }),
  computed: {
    folded() {
      return this.comment.resolved && !this.unfolded;
    },
    author() {
      return authorOf(this.comment) || this.t('comments-anonymous');
    },
    category() {
      return this.t(`comments-category-${this.comment.category || 'general'}`);
    },
    // An open comment shows its priority when it is more than an info.
    severity() {
      const { severity, resolved } = this.comment;
      return !resolved && severity && severity !== 'info' ? severity : null;
    },
    onBlock() {
      return Boolean(this.comment.blockId);
    },
    // The repeated actions of each card say whose comment they act on.
    authorId() {
      return `comment-author-${this.comment._id}`;
    },
    bodyId() {
      return `comment-body-${this.comment._id}`;
    },
  },
  methods: {
    authorOf(reply) {
      return authorOf(reply) || this.t('comments-anonymous');
    },
  },
  template: `
    <article class="comment-item" :class="{ 'comment-item--resolved': comment.resolved, 'comment-item--blocking': severity === 'blocking' }" tabindex="-1" :data-comment-id="comment._id">
      <header class="comment-item__head">
        <span :id="authorId" class="comment-item__author">{{ author }}</span>
        <span class="comment-item__date">{{ formatDate(comment.createdAt) }}</span>
          <button
            v-if="comment.resolved"
            type="button"
            class="qc-icon-button comment-item__fold"
            :aria-expanded="folded ? 'false' : 'true'"
            :aria-controls="folded ? null : bodyId"
            :aria-label="t('comments-details', { name: author })"
            @click="unfolded = !unfolded"
          >
            <span :class="['lucide', folded ? 'lucide-chevron-right' : 'lucide-chevron-down']" aria-hidden="true"></span>
          </button>
      </header>

      <div v-if="!folded" :id="bodyId" class="comment-item__body">

        <slot name="body">
          <comment-text :text="comment.text" :mentions="comment.mentions || []"></comment-text>
        </slot>

        <!-- What the comment is about, apart from what it says: its kind and
             its block, on a line of their own under the text. -->
        <div class="comment-item__meta">
        <span class="comment-item__tags">
          <span v-if="severity" class="comment-badge" :class="'comment-badge--' + severity">
            <span :class="['lucide', severity === 'blocking' ? 'lucide-alert-circle' : 'lucide-triangle-alert']" aria-hidden="true"></span>{{ t('comments-severity-' + severity) }}
          </span>
          <span v-if="comment.decision === 'changes_requested'" class="comment-badge comment-badge--changes">
            <span class="lucide lucide-x" aria-hidden="true"></span>{{ t('comments-decision-changes-requested') }}
          </span>
          <span v-if="comment.resolved" class="comment-badge comment-badge--resolved">
            <span class="lucide lucide-check" aria-hidden="true"></span>{{ t('comments-resolved-badge') }}
          </span>
          <span class="comment-item__category">{{ category }}</span>
          </span>
        <p class="comment-item__target">
          <template v-if="onBlock">
            <span class="lucide lucide-box" aria-hidden="true"></span>
            <span class="comment-item__block">{{ labelOf(comment.blockId) }}</span>
            <span v-if="!blockExists(comment.blockId)" class="comment-item__gone">· {{ t('comments-block-deleted') }}</span>
          </template>
          <template v-else>
            <span class="lucide lucide-mail" aria-hidden="true"></span>
            <span>{{ t('comments-whole-email') }}</span>
          </template>
        </p>
        </div>

        <ul v-if="replies.length" class="comment-item__replies">
          <li v-for="reply in replies" :key="reply._id" class="comment-reply">
            <p class="comment-reply__head">
              <span :id="'comment-author-' + reply._id" class="comment-item__author">{{ authorOf(reply) }}</span>
              <span class="comment-item__date">{{ formatDate(reply.createdAt) }}</span>
              <button v-if="can('delete', reply)" type="button" class="qc-icon-button qc-icon-button--danger comment-reply__delete" :aria-label="t('comments-delete')" :aria-describedby="'comment-author-' + reply._id" :title="t('comments-delete')" @click="$emit('delete', reply)">
                <span class="lucide lucide-trash-2" aria-hidden="true"></span>
              </button>
            </p>
            <comment-text :text="reply.text" :mentions="reply.mentions || []"></comment-text>
          </li>
        </ul>

        <slot></slot>

        <div class="comment-item__actions">
          <template v-if="!comment.resolved">
            <button type="button" class="qc-icon-button" :aria-label="t('comments-reply')" :aria-describedby="authorId" :title="t('comments-reply')" @click="$emit('reply', comment)">
              <span class="lucide lucide-reply" aria-hidden="true"></span>
            </button>
            <button type="button" class="qc-icon-button qc-icon-button--success" :aria-label="t('comments-resolve')" :aria-describedby="authorId" :title="t('comments-resolve')" @click="$emit('resolve', comment)">
              <span class="lucide lucide-check" aria-hidden="true"></span>
            </button>
          </template>
          <button v-else type="button" class="qc-icon-button" :aria-label="t('comments-unresolve')" :aria-describedby="authorId" :title="t('comments-unresolve')" @click="$emit('unresolve', comment)">
            <span class="lucide lucide-rotate-ccw" aria-hidden="true"></span>
          </button>
          <button v-if="can('edit', comment)" type="button" class="qc-icon-button" :aria-label="t('comments-edit')" :aria-describedby="authorId" :title="t('comments-edit')" @click="$emit('edit', comment)">
            <span class="lucide lucide-pencil" aria-hidden="true"></span>
          </button>
          <button v-if="can('delete', comment)" type="button" class="qc-icon-button qc-icon-button--danger" :aria-label="t('comments-delete')" :aria-describedby="authorId" :title="t('comments-delete')" @click="$emit('delete', comment)">
            <span class="lucide lucide-trash-2" aria-hidden="true"></span>
          </button>
          <!-- At the end of the actions, whatever the block is called: the
               design system's comment card puts its link there. -->
          <button v-if="onBlock && blockExists(comment.blockId)" type="button" class="qc-link-button qc-link-button--go comment-item__go" :aria-describedby="authorId" @click="$emit('go-to-block', comment)">
            {{ t('comments-go-to-block') }}<span class="lucide lucide-arrow-right" aria-hidden="true"></span>
          </button>
        </div>
      </div>
    </article>
  `,
});

module.exports = { CommentItem };
