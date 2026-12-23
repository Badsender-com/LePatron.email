'use strict';

const Vue = require('vue/dist/vue.common');
const koMirror = require('../../mixins/ko-mirror');
const { RightPanelShell } = require('../right-panel/right-panel-shell');
const { TargetPath } = require('../right-panel/target-path');
const { CommentsList } = require('./comments-list');
const { CommentComposer } = require('./comment-composer');
const { CommentInlineForm } = require('./comment-inline-form');
const {
  approvalOf,
  isApproval,
} = require('../../../ext/comments/comments-thread');
const template = require('./comments-panel.template');

const MENTION = /@\[([^\]]+)\]\(([a-f0-9]+)\)/g;
const isRoot = (c) => !c._parentComment;
const cssEscape = (value) =>
  window.CSS && window.CSS.escape ? window.CSS.escape(value) : value;
// Frozen: Vue leaves them as the store gave them, without its getters.
const frozen = (items) => Object.freeze((items || []).slice());

/**
 * The comments panel, in Vue (ADR 0020): the shell, the path to what is read
 * and written on, the list and the form, out of the comments' store (ext/comments/comments-store.js).
 * What is written goes through the view model (ext/badsender-comments.js),
 * which the canvas and the quality control share: the draft and its target
 * are the store's, the reply and the edit under way are this panel's. The
 * store knows which comment they are on, so that a refresh leaves it as it is
 * while they are open; when it lets it go (the new comments shown), they
 * close.
 */
const CommentsPanel = Vue.component('CommentsPanel', {
  components: {
    RightPanelShell,
    TargetPath,
    CommentsList,
    CommentComposer,
    CommentInlineForm,
  },
  mixins: [koMirror],
  props: {
    vm: { type: Object, required: true },
  },
  data: () => ({
    comments: [],
    allComments: [],
    status: false,
    loadFailed: false,
    pendingCount: 0,
    unresolved: 0,
    target: null,
    text: '',
    category: 'general',
    severity: 'info',
    selectedId: null,
    users: [],
    openBlocking: false,
    // Whom the rights are read for: they change once the user is known.
    userKey: 0,
    blocksVersion: 0,
    busy: false,
    reply: null,
    edit: null,
    // What was written, said to screen readers (ext/badsender-comments.js).
    announcement: '',
  }),
  created() {
    const { vm } = this;
    const store = vm.commentsStore;
    this.mirror(store.comments, (v) => (this.comments = frozen(v)));
    this.mirror(store.allComments, (v) => (this.allComments = frozen(v)));
    this.mirror(store.status, (v) => (this.status = v));
    this.mirror(store.loadFailed, (v) => (this.loadFailed = v));
    this.mirror(store.pendingCount, (v) => (this.pendingCount = v));
    this.mirror(store.unresolvedCount, (v) => (this.unresolved = v));
    this.mirror(store.target, (v) => (this.target = v));
    this.mirror(store.draftText, (v) => (this.text = v));
    this.mirror(store.draftCategory, (v) => (this.category = v));
    this.mirror(store.draftSeverity, (v) => (this.severity = v));
    this.mirror(vm.hasOpenBlocking, (v) => (this.openBlocking = v));
    // Emptied first, written on the next tick: Knockout clears then fills it
    // at once, which Vue would draw as no change, and the same words said
    // twice (a second comment resolved) would be read once.
    this.mirror(
      vm.commentsAnnouncement,
      (v) => {
        this.announcement = '';
        if (v) this.$nextTick(() => (this.announcement = v));
      },
      null,
      { optional: true }
    );
    this.mirror(vm.groupUsers, (v) => (this.users = frozen(v)));
    this.mirror(vm.selectedBlock, (block) => {
      const id = block && (typeof block.id === 'function' ? block.id() : block.id);
      this.selectedId = id || null;
    });
    this.mirror(vm.currentUser, () => (this.userKey += 1));
    // The store let the comment go: what was written on it closes.
    this.mirror(store.replyingTo, (c) => {
      if (!c) this.reply = null;
    });
    this.mirror(store.editingComment, (c) => {
      if (!c) this.edit = null;
    });
    // Blocks added, moved, deleted or restored: their labels and whether they
    // still exist are read again (Vue does not follow the email's model).
    this.mirror(vm.commentBlocksVersion, () => (this.blocksVersion += 1));
  },
  computed: {
    approved() {
      return approvalOf(this.allComments).approved;
    },
    // Root comments, approvals left out: what the filter counts.
    roots() {
      return this.comments.filter((c) => isRoot(c) && !isApproval(c));
    },
    // The whole email, then, in the email's order, the blocks commented, the
    // block selected and the block targeted (from the quality control or a
    // marker), each with its count of comments. A deleted block comes last.
    levels() {
      const counts = new Map();
      [this.selectedId, this.target, ...this.roots.map((c) => c.blockId)]
        .filter(Boolean)
        .forEach((id) => counts.set(id, 0));
      this.roots
        .filter((c) => c.blockId)
        .forEach((c) => counts.set(c.blockId, counts.get(c.blockId) + 1));
      const order = this.blocksVersion >= 0 ? this.vm.commentBlockOrder() : [];
      const placeOf = (id) => {
        const place = order.indexOf(id);
        return place === -1 ? order.length : place;
      };
      const block = (id) => {
        const label = this.labelOf(id);
        const deleted = this.t('comments-block-deleted');
        return {
          value: id,
          label: this.blockExists(id) ? label : `${label} (${deleted})`,
          hint: String(counts.get(id)),
          icon: 'lucide-box',
          depth: 1,
        };
      };
      return [
        {
          value: null,
          label: this.t('comments-whole-email'),
          hint: String(this.roots.length),
          icon: 'lucide-mail',
          depth: 0,
        },
        ...Array.from(counts.keys())
          .sort((a, b) => placeOf(a) - placeOf(b))
          .map(block),
      ];
    },
    canApprove() {
      return this.userKey >= 0 && this.vm.canPostDecision();
    },
    countLabel() {
      return this.t(
        this.unresolved === 1 ? 'panel-rail-unresolved-one' : 'panel-rail-unresolved',
        { count: this.unresolved }
      );
    },
  },
  methods: {
    t(key, params) {
      return this.vm.t(key, params);
    },
    formatDate(date) {
      return this.vm.formatDate(date);
    },
    labelOf(blockId) {
      return this.blocksVersion >= 0 && this.vm.commentBlockLabel(blockId);
    },
    blockExists(blockId) {
      return this.blocksVersion >= 0 && this.vm.blockExists(blockId);
    },
    can(action, comment) {
      if (this.userKey < 0) return false;
      if (action === 'delete') return this.vm.canDeleteComment(comment);
      // An approval, only while its author may still approve (ADR 0020).
      return this.vm.canEditComment(comment);
    },
    close() {
      this.vm.rightPanel.hide();
    },
    // Set before waiting: a double click sends one comment.
    send(write) {
      if (this.busy) return Promise.resolve(false);
      this.busy = true;
      return Promise.resolve()
        .then(write)
        .catch(() => false)
        .then((done) => {
          this.busy = false;
          return done;
        });
    },
    // The control that had the focus went with its comment: the title takes
    // it, and says where the user is.
    refocus() {
      if (this.$refs.shell) this.$refs.shell.focusTitle();
    },
    submit() {
      this.send(() => this.vm.createComment());
    },
    // The approval, once posted, takes the focus: the button goes.
    approve() {
      this.send(() => this.vm.createComment('approved')).then((done) => {
        if (!done) return;
        // It concerns the whole email: a block's list does not show it.
        this.vm.commentsStore.setTarget(null);
        this.$nextTick(() => {
          const approval = this.$el.querySelector('.comment-approval');
          if (approval) approval.focus();
          else this.refocus();
        });
      });
    },
    mention(mention) {
      const tracked = this.vm.trackedMentions;
      if (!tracked().some((m) => m.userId === mention.userId)) tracked.push(mention);
    },
    // A reply under its comment; the reply button gets the focus back.
    startReply(comment) {
      this.protect({ reply: comment });
      this.edit = null;
      this.reply = { comment, text: '', mentions: [] };
    },
    // The text as written, mentions shown « @Name » and known again.
    startEdit(comment) {
      this.protect({ edit: comment });
      this.reply = null;
      const mentions = [];
      const text = (comment.text || '').replace(MENTION, (match, name, userId) => {
        mentions.push({ name, userId, displayText: `@${name}` });
        return `@${name}`;
      });
      this.edit = { comment, text, mentions };
    },
    // The comment replied to or edited, kept from the refresh (ADR 0020).
    protect({ reply = null, edit = null }) {
      const store = this.vm.commentsStore;
      store.replyingTo(reply);
      store.editingComment(edit);
    },
    addMention(draft, mention) {
      if (!draft.mentions.some((m) => m.userId === mention.userId)) {
        draft.mentions.push(mention);
      }
    },
    sendReply() {
      const { comment, text, mentions } = this.reply;
      this.send(() => this.vm.replyToComment(comment, text, mentions)).then((done) => {
        if (done) this.stopWriting(comment);
      });
    },
    sendEdit() {
      const { comment, text, mentions } = this.edit;
      this.send(() => this.vm.editComment(comment, text, mentions)).then((done) => {
        if (done) this.stopWriting(comment);
      });
    },
    // Back to the comment the reply or the edit was written on.
    stopWriting(comment) {
      this.protect({});
      this.reply = null;
      this.edit = null;
      this.$nextTick(() => {
        const item = this.$el.querySelector(
          `[data-comment-id="${cssEscape(comment._id)}"]`
        );
        if (item) item.focus();
      });
    },
    // The cards of the list, in the order drawn: the comments and the
    // approvals, not their replies.
    cardIds() {
      return Array.from(
        this.$el.querySelectorAll('.comments-list [data-comment-id]')
      ).map((card) => card.dataset.commentId);
    },
    cardOf(id) {
      return this.$el.querySelector(
        `.comments-list [data-comment-id="${cssEscape(id)}"]`
      );
    },
    // A deleted, resolved or reopened comment leaves its place in the list:
    // the focus goes to the next card, the one before when it was the last,
    // the title when none is left. A reply leaves its card where it is.
    act(name, comment) {
      if (name === 'go-to-block') {
        this.vm.goToCommentBlock(comment);
        return;
      }
      // One request at a time for a comment: a double click sends one.
      const acting = this.$_acting || (this.$_acting = new Set());
      if (acting.has(comment._id)) return;
      acting.add(comment._id);
      const write = {
        delete: 'remove',
        resolve: 'resolve',
        unresolve: 'unresolve',
      }[name];
      const before = this.cardIds();
      const at = before.indexOf(comment._id);
      this.vm.commentsActions[write](comment)
        .then(
          (done) => {
            if (done === false) return;
            this.$nextTick(() => this.focusAfter(comment, before, at));
          },
          () => {}
        )
        .then(() => acting.delete(comment._id));
    },
    focusAfter(comment, before, at) {
      if (comment._parentComment) {
        const parent = this.cardOf(comment._parentComment);
        if (parent) {
          parent.focus();
          return;
        }
      }
      const shown = new Set(this.cardIds());
      const still = (id) => id !== comment._id && shown.has(id);
      const next =
        at === -1
          ? null
          : before.slice(at + 1).find(still) ||
            before.slice(0, at).reverse().find(still);
      const card = next && this.cardOf(next);
      if (card) card.focus();
      else this.refocus();
    },
  },
  // The panel goes: nothing is written any more, the store lets go.
  beforeDestroy() {
    if (this.reply || this.edit) this.protect({});
  },
  template,
});

module.exports = { CommentsPanel };
