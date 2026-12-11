'use strict';

const Vue = require('vue/dist/vue.common');
const { CommentText } = require('./comment-text');
const { authorOf } = require('../../../ext/comments/comments-thread');

/**
 * An approval in the thread (ADR 0020, boards v3-comments-c4 and c6): an
 * event, not a comment to resolve, nor to reply to. « X a approuvé
 * l'email », its text, « Modifier » for its author while they may still
 * approve, and « Retirer l'approbation » for its author or a moderator of the
 * comments. When it no longer holds, it says why: the comment that lifted it,
 * or a blocking comment open since. A reply written under it before it became
 * an event stays shown, and its author or a moderator may delete it.
 *
 * It only asks: each action is an event the panel carries out. The `edit`
 * slot holds the panel's form while its text is edited.
 */
const CommentApproval = Vue.component('CommentApproval', {
  components: { CommentText },
  props: {
    approval: { type: Object, required: true },
    // { by: name } or { blocking: true } when it no longer holds, or null.
    lifted: { type: Object, default: null },
    canWithdraw: { type: Boolean, default: false },
    // What the user may do: can('edit' | 'delete', comment).
    can: { type: Function, default: () => false },
    // Its text is being edited: the panel's form shows in the `edit` slot.
    editing: { type: Boolean, default: false },
    // Replies written under the approval before it became an event.
    replies: { type: Array, default: () => [] },
    t: { type: Function, required: true },
    formatDate: { type: Function, required: true },
  },
  computed: {
    author() {
      return this.authorOf(this.approval);
    },
    canEdit() {
      return this.can('edit', this.approval);
    },
  },
  methods: {
    authorOf(comment) {
      return authorOf(comment) || this.t('comments-anonymous');
    },
  },
  template: `
    <article class="comment-approval" :class="{ 'comment-approval--lifted': lifted }" tabindex="-1" :data-comment-id="approval._id">
      <span class="comment-approval__mark" aria-hidden="true"><span class="lucide lucide-check-circle"></span></span>
      <div class="comment-approval__body">
        <p class="comment-approval__head">
          <strong class="comment-approval__name">{{ author }}</strong> {{ t('comments-approved-the-email') }}
          <span class="comment-item__date"> · {{ formatDate(approval.createdAt) }}</span>
        </p>
        <p v-if="lifted" class="comment-approval__lifted" role="note">
          <span class="lucide lucide-triangle-alert" aria-hidden="true"></span>
          <span v-if="lifted.blocking">{{ t('comments-approval-held') }}</span>
          <span v-else>{{ t('comments-approval-lifted', { name: lifted.by || t('comments-anonymous') }) }}</span>
        </p>
        <slot v-if="editing" name="edit"></slot>
        <comment-text v-else-if="!lifted" class="comment-approval__text" :text="approval.text" :mentions="approval.mentions || []"></comment-text>
        <ul v-if="replies.length" class="comment-item__replies">
          <li v-for="reply in replies" :key="reply._id" class="comment-reply">
            <p class="comment-reply__head">
              <span class="comment-item__author">{{ authorOf(reply) }}</span>
              <span class="comment-item__date">{{ formatDate(reply.createdAt) }}</span>
              <button v-if="can('delete', reply)" type="button" class="qc-icon-button qc-icon-button--danger comment-reply__delete" :aria-label="t('comments-delete')" :title="t('comments-delete')" @click="$emit('delete', reply)">
                <span class="lucide lucide-trash-2" aria-hidden="true"></span>
              </button>
            </p>
            <comment-text :text="reply.text" :mentions="reply.mentions || []"></comment-text>
          </li>
        </ul>
        <p v-if="(canEdit && !editing) || canWithdraw" class="comment-approval__actions">
          <button v-if="canEdit && !editing" type="button" class="qc-icon-button comment-approval__edit" :aria-label="t('comments-edit')" :title="t('comments-edit')" @click="$emit('edit', approval)"><span class="lucide lucide-pencil" aria-hidden="true"></span></button>
          <button v-if="canWithdraw" type="button" class="qc-icon-button comment-approval__withdraw" :aria-label="t('comments-withdraw-approval')" :title="t('comments-withdraw-approval')" @click="$emit('withdraw', approval)"><span class="lucide lucide-undo-2" aria-hidden="true"></span></button>
        </p>
      </div>
    </article>
  `,
});

module.exports = { CommentApproval };
