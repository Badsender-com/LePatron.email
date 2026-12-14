'use strict';

const Vue = require('vue/dist/vue.common');

// The editor's own « Are you sure? », in place of the browser's window.confirm:
// the browser's box carries the address of the page, its own buttons and its
// own look, and it cannot say what the action will do in the user's words.
//
// confirmDialog(message, options) resolves true when the user confirms, false
// when they cancel, press Escape or click the backdrop. It sits over whatever
// is open (a modal included): it is appended to the body, above the modals'
// layer, and takes the Escape key before them.
//
// options:
//   t            the editor's translation: the default labels come from it
//   title        a heading; none by default (the message is the question)
//   confirmLabel the confirming button
//   cancelLabel  the other one
//   tone         'danger' (default) paints the confirming button red and puts
//                the focus on the cancelling one, as a destructive action
//                deserves; 'default' the other way round

let instances = 0;

const FALLBACK_LABELS = { confirm: 'Confirm', cancel: 'Cancel' };

const labelOf = (t, key, fallback) => {
  if (typeof t !== 'function') return fallback;
  const text = t(key);
  return text && text !== key ? text : fallback;
};

const FOCUSABLE =
  'button:not([disabled]), [href], input:not([disabled]), select:not([disabled]), textarea:not([disabled]), [tabindex]:not([tabindex="-1"])';

// The focus goes back where it was. When that element is gone, hidden or was
// the page itself (the dialog opened from a backdrop click, or the action
// closed what was under it), it goes to the modal still open under the
// dialog, if any, rather than staying on the page's body.
function restoreFocus(previous) {
  if (
    previous &&
    previous !== document.body &&
    previous.isConnected &&
    typeof previous.focus === 'function'
  ) {
    previous.focus();
    if (document.activeElement === previous) return;
  }
  const modals = document.querySelectorAll('.bs-modal-overlay:not(.bs-confirm)');
  const modal = modals[modals.length - 1];
  const target = modal && modal.querySelector(FOCUSABLE);
  if (target) target.focus();
}

const ConfirmDialog = Vue.extend({
  data: () => ({
    message: '',
    title: '',
    confirmLabel: '',
    cancelLabel: '',
    danger: true,
    // One per dialog: two open at once would share their ids.
    uid: 0,
  }),
  mounted() {
    this.previous = document.activeElement;
    this.onKey = (event) => {
      if (event.key === 'Escape') {
        // Before the modal under this one hears it.
        event.stopImmediatePropagation();
        event.preventDefault();
        this.answer(false);
      } else if (event.key === 'Tab') {
        const buttons = this.$refs.cancel && this.$refs.confirm
          ? [this.$refs.cancel, this.$refs.confirm]
          : [];
        if (!buttons.length) return;
        const at = buttons.indexOf(document.activeElement);
        const next = event.shiftKey
          ? buttons[(at <= 0 ? buttons.length : at) - 1]
          : buttons[(at + 1) % buttons.length];
        event.preventDefault();
        next.focus();
      }
    };
    document.addEventListener('keydown', this.onKey, true);
    this.$nextTick(() => {
      const first = this.danger ? this.$refs.cancel : this.$refs.confirm;
      if (first) first.focus();
    });
  },
  beforeDestroy() {
    document.removeEventListener('keydown', this.onKey, true);
    restoreFocus(this.previous);
  },
  methods: {
    answer(value) {
      this.$emit('answer', value);
    },
  },
  template: `
    <div class="bs-modal-overlay bs-confirm" @click.self="answer(false)">
      <div class="bs-modal-container" style="max-width: 420px">
        <div class="bs-modal-card" role="alertdialog" aria-modal="true" :aria-labelledby="title ? 'bs-confirm-title-' + uid : null" :aria-describedby="'bs-confirm-message-' + uid">
          <div class="bs-modal-content-wrapper"><div class="bs-confirm__body">
            <h2 v-if="title" :id="'bs-confirm-title-' + uid" class="bs-confirm__title">{{ title }}</h2>
            <p :id="'bs-confirm-message-' + uid" class="bs-confirm__message">{{ message }}</p>
          </div>
          <div class="bs-confirm__actions">
            <button ref="cancel" type="button" class="btn-flat" @click="answer(false)">{{ cancelLabel }}</button>
            <button ref="confirm" type="button" class="btn" :class="{ 'bs-confirm__danger': danger }" @click="answer(true)">{{ confirmLabel }}</button>
          </div>
          </div>
        </div>
      </div>
    </div>
  `,
});

/**
 * @param {string} message
 * @param {Object} [options]
 * @returns {Promise<boolean>}
 */
function confirmDialog(message, options = {}) {
  const { t, title = '', tone = 'danger' } = options;
  return new Promise((resolve) => {
    const dialog = new ConfirmDialog({
      data: {
        message,
        title,
        danger: tone !== 'default',
        uid: (instances += 1),
        confirmLabel:
          options.confirmLabel ||
          labelOf(t, 'confirm-dialog-confirm', FALLBACK_LABELS.confirm),
        cancelLabel:
          options.cancelLabel ||
          labelOf(t, 'confirm-dialog-cancel', FALLBACK_LABELS.cancel),
      },
    });
    dialog.$mount();
    document.body.appendChild(dialog.$el);
    dialog.$on('answer', (value) => {
      dialog.$destroy();
      if (dialog.$el.parentNode) dialog.$el.parentNode.removeChild(dialog.$el);
      resolve(value);
    });
  });
}

module.exports = { confirmDialog };
