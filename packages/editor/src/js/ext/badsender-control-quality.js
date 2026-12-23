const $ = require('jquery');
const { messageText } = require('./quality/message-params');

// The modals of the export gate (ext/quality/quality-gate.js): the wait for
// the server's checks, with its "Cancel", and the findings that stop the
// download or the ESP send. They reuse the editor's modal framework
// (.bs-modal-overlay / .bs-modal-card / .modal-content / .modal-footer /
// .btn / .btn-flat, badsender-modal.less). Everything is escaped: a message
// may quote the email's own content (a link label).

const escapeText = (s) =>
  String(s).replace(
    /[&<>"']/g,
    (c) =>
      ({
        '&': '&amp;',
        '<': '&lt;',
        '>': '&gt;',
        '"': '&quot;',
        "'": '&#39;',
      }[c])
  );

const SPINNER =
  '<div class="bs-modal-spinner quality-wait-modal__spinner" aria-hidden="true"><svg class="bs-modal-spinner-svg" viewBox="0 0 50 50"><circle class="bs-modal-spinner-circle" cx="25" cy="25" r="20" fill="none" stroke-width="4"></circle></svg></div>';

// The namespace of the document events a modal of the gate listens to.
const EVENTS = '.qualityModal';

// Tab and Shift+Tab loop over the modal's buttons.
function trapTab(evt, buttons, inside) {
  if (!buttons.length) return;
  const first = buttons[0];
  const last = buttons[buttons.length - 1];
  const active = document.activeElement;
  let target = null;
  if (!inside(active)) target = evt.shiftKey ? last : first;
  else if (evt.shiftKey && active === first) target = last;
  else if (!evt.shiftKey && active === last) target = first;
  if (!target) return;
  evt.preventDefault();
  target.focus();
}

/**
 * Appends a modal of the editor's framework, wires its closing and keeps
 * the focus in it.
 * @param {Object} options
 * @param {string} options.name - its class
 * @param {string} options.content - HTML of .modal-content, escaped
 * @param {string} options.footer - HTML of .modal-footer, escaped
 * @param {Function} options.onEscape - what the Escape key does
 * @param {boolean} [options.dismissible] - a click outside closes it
 * @returns {Object} the overlay, and `close()`
 */
function mountModal({ name, content, footer, onEscape, dismissible = false }) {
  // One modal of the gate at a time: a new one replaces the one before, its
  // keys and its hold on the focus with it.
  $('.bs-modal-overlay.quality-modal').remove();
  $(document).off(EVENTS);
  const $overlay = $(`
    <div class="bs-modal-overlay quality-modal ${name} small-modal" role="dialog" aria-modal="true" aria-labelledby="${name}-title">
      <div class="bs-modal-container">
        <div class="bs-modal-card">
          <div class="bs-modal-content-wrapper">
            <div class="modal-content">${content}</div>
            <div class="modal-footer">${footer}</div>
          </div>
        </div>
      </div>
    </div>
  `);
  const close = () => {
    $overlay.remove();
    $(document).off(EVENTS);
  };
  if (dismissible) {
    $overlay.on('click', (evt) => {
      if (evt.target === $overlay[0]) close();
    });
  }
  // The focus stays in the modal: the editor behind it cannot change the
  // email the gate is checking.
  const buttons = () => $overlay.find('button:not([disabled])').toArray();
  const inside = (node) => $overlay[0].contains(node);
  $(document).on(`keydown${EVENTS}`, (evt) => {
    if (evt.key === 'Escape') onEscape();
    if (evt.key === 'Tab') trapTab(evt, buttons(), inside);
  });
  $(document).on(`focusin${EVENTS}`, (evt) => {
    const [first] = buttons();
    if (first && !inside(evt.target)) first.focus();
  });
  $('body').append($overlay);
  return { $overlay, close };
}

/**
 * Shows that the export waits for the server's checks of the links and
 * images. "Cancel" (or Escape) abandons the export.
 * @param {Object} viewModel - for its translations
 * @param {Object} options
 * @param {number} options.seconds - how long the export waits at most
 * @param {Function} options.onCancel
 * @returns {{ close: Function }}
 */
function displayWaitingForChecks(viewModel, { seconds, onCancel }) {
  const t = (key, params) => viewModel.t(key, params);
  const cancel = () => {
    modal.close();
    onCancel();
  };
  const modal = mountModal({
    name: 'quality-wait-modal',
    content: `
      ${SPINNER}
      <h5 id="quality-wait-modal-title">${escapeText(
        t('Checking links and images…')
      )}</h5>
      <p class="quality-wait-modal__text">${escapeText(
        t('The export goes on once they are checked, within about __seconds__ seconds.', { seconds })
      )}</p>`,
    footer: `<button type="button" class="btn-flat waves-effect quality-wait-modal__cancel">${escapeText(
      t('quality-action-cancel')
    )}</button>`,
    onEscape: cancel,
  });
  modal.$overlay.attr('aria-busy', 'true');
  modal.$overlay.on('click', '.quality-wait-modal__cancel', cancel);
  modal.$overlay.find('.quality-wait-modal__cancel').focus();
  return { close: modal.close };
}

/**
 * Lists the findings that stop the download or the ESP send.
 * @param {Array} findings - findings with `blocking`, as the engine returns them
 * @param {Object} viewModel - for its translations
 * @param {Object} [options]
 * @param {Function} [options.onReveal] - "See in the quality control": shows
 *   the first of them in the drawer
 */
function displayBlockingFindings(findings, viewModel, { onReveal } = {}) {
  const t = (key, params) => viewModel.t(key, params);
  const items = findings
    .map((finding) => {
      const where = finding.blockLabel ? ` · ${finding.blockLabel}` : '';
      const message = messageText(t, finding.messageKey, finding.params);
      return `<li class="blocking-modal__item"><span class="blocking-modal__name"><strong>${escapeText(
        t(finding.titleKey)
      )}</strong>${escapeText(
        where
      )}</span><span class="blocking-modal__message">${escapeText(
        message
      )}</span></li>`;
    })
    .join('');
  const reveal = onReveal
    ? `<button type="button" class="btn waves-effect waves-light blocking-modal__reveal">${escapeText(
        t('See in the quality control')
      )}</button>`
    : '';
  const close = () => modal.close();
  const modal = mountModal({
    name: 'blocking-modal',
    content: `
      <h5 id="blocking-modal-title">${escapeText(
        t('This email cannot leave yet')
      )}</h5>
      <div class="qc-status qc-status--blocking">
        <span class="lucide lucide-lock qc-status__icon" aria-hidden="true"></span>
        <div class="qc-status__body"><p class="qc-status__text">${escapeText(
          t('Your company made these checks blocking: fix them before downloading or sending the email.')
        )}</p></div>
      </div>
      <ul class="blocking-modal__list">${items}</ul>`,
    footer: `<button type="button" class="btn-flat waves-effect blocking-modal__close">${escapeText(
      t('quality-action-close')
    )}</button>${reveal}`,
    onEscape: close,
    dismissible: true,
  });
  modal.$overlay.on('click', '.blocking-modal__close', close);
  modal.$overlay.on('click', '.blocking-modal__reveal', () => {
    close();
    onReveal();
  });
  modal.$overlay.find('.blocking-modal__close').focus();
}

module.exports = { displayBlockingFindings, displayWaitingForChecks };
