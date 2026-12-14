const { CATEGORY_KEYS } = require('./quality-meta');
const { messageText } = require('../../../ext/quality/message-params');

// The rows of the quality drawer, built from what the engine returns: one per
// finding, and one per check that passed or could not run.

/**
 * @param {Array} findings - findings of the engine
 * @param {Function} t - translation
 * @param {string} [locale] - the reader's language, the page's by default
 * @returns {Array} rows carrying their finding
 */
function findingItems(findings, t, locale) {
  const seen = {};
  return findings.map((finding) => {
    seen[finding.fingerprint] = (seen[finding.fingerprint] || 0) + 1;
    return {
      id: `${finding.fingerprint}#${seen[finding.fingerprint]}`,
      severity: finding.severity,
      title: t(finding.titleKey),
      description: messageText(t, finding.messageKey, finding.params, {
        locale,
      }),
      category: t(CATEGORY_KEYS[finding.category]),
      blockId: finding.blockId,
      blockLabel: finding.blockLabel,
      finding,
    };
  });
}

// What a check with no finding says of itself.
function checkDescription(check, t, locale) {
  if (check.status === 'passed') {
    return messageText(t, check.passKey, check.passParams, { locale });
  }
  if (check.status === 'cancelled') return t('This check was cancelled');
  return t('This check could not run');
}

/**
 * @param {Array} checks - checks of the engine
 * @param {Function} t - translation
 * @param {string} [locale] - the reader's language, the page's by default
 * @returns {Array} rows of the checks with no finding
 */
function checkItems(checks, t, locale) {
  return checks
    .filter((check) => check.status !== 'failed')
    .map((check) => ({
      id: `check:${check.ruleId}`,
      // A check that could not run is shown, never counted as passed.
      severity: check.status === 'passed' ? 'success' : 'not-run',
      title: t(check.titleKey),
      description: checkDescription(check, t, locale),
      category: t(CATEGORY_KEYS[check.category]),
      blockId: null,
      blockLabel: null,
      finding: null,
    }));
}

/**
 * The id of a row's unfolded panel, unique in the page.
 * @param {string} itemId - `id` of a row
 * @returns {string}
 */
const rowPanelId = (itemId) => `qc-row-${itemId.replace(/[^\w-]/g, '_')}`;

/**
 * What the collapsed line of a row reads, in order: its title, then its
 * block. Only the parts that say something, so no separator stands alone.
 * @param {{ title: ?string, blockLabel: ?string }} item - a row
 * @returns {Array<{ text: string, className: string }>}
 */
function lineParts(item) {
  return [
    { text: item.title, className: 'qc-row__title' },
    { text: item.blockLabel, className: 'qc-row__block' },
  ].filter((part) => part.text);
}

const pad = (n) => String(n).padStart(2, '0');

/**
 * The time of day a run happened, `HH:mm`: an absolute time stays true,
 * where "just now" would have to be refreshed.
 * @param {Date} date
 * @returns {string}
 */
function formatTime(date) {
  return `${pad(date.getHours())}:${pad(date.getMinutes())}`;
}

module.exports = {
  findingItems,
  checkItems,
  formatTime,
  rowPanelId,
  lineParts,
};
