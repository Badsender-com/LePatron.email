'use strict';

const {
  toMarkedText,
} = require('../../../../../../shared/text-rephrasing/marked-text');
const {
  MAX_FIELDS,
  MAX_FIELD_LENGTH,
  MAX_TOTAL_LENGTH,
} = require('../../../../../../shared/text-rephrasing/rephrasing-limits');

/**
 * The texts a target rephrases (ADR 0043), marked, and those left aside.
 * - A field: the one the user points at, sample text or not.
 * - A block: the texts its rendering shows, without those still holding the
 *   template's sample.
 * An alternative text is never one: it describes an image the model does not
 * see.
 *
 * @param {{ textFieldsOf: Function }} editor
 * @param {{ kind: string, blockId: string, field?: string }} target
 * @returns {{
 *   fields: Array<{ path: string, role: string, text: string, losesStyle: boolean }>,
 *   aside: Array<{ role: string, reason: 'unsupported' | 'tooLong' }>,
 *   error: string | null,   why nothing can be sent, a translation key
 * }}
 */
function readTexts(editor, target) {
  const isField = target.kind === 'blockField';
  const texts = editor
    .textFieldsOf(target.blockId)
    .filter(({ role }) => role !== 'alt');
  const shown = isField
    ? texts.filter(({ path }) => path === target.field)
    : texts.filter(({ hidden }) => !hidden);
  const own = isField ? shown : shown.filter(({ atDefault }) => !atDefault);

  const fields = [];
  const aside = [];
  own.forEach(({ path, role, html }) => {
    const { text, losesStyle, supported } = toMarkedText(html);
    if (!supported) aside.push({ role, reason: 'unsupported' });
    else if (text.length > MAX_FIELD_LENGTH) {
      aside.push({ role, reason: 'tooLong' });
    } else if (text.trim()) fields.push({ path, role, text, losesStyle });
  });
  return { fields, aside, error: errorOf({ fields, aside, shown, own }) };
}

function errorOf({ fields, aside, shown, own }) {
  const total = fields.reduce((sum, { text }) => sum + text.length, 0);
  if (fields.length > MAX_FIELDS || total > MAX_TOTAL_LENGTH) {
    return 'ai-rephrase-error-too-long';
  }
  if (fields.length) return null;
  if (aside.length) {
    return aside.some(({ reason }) => reason === 'tooLong')
      ? 'ai-rephrase-error-too-long'
      : 'ai-rephrase-error-unsupported';
  }
  return shown.length > own.length
    ? 'ai-rephrase-error-sample'
    : 'ai-rephrase-error-empty';
}

module.exports = { readTexts };
