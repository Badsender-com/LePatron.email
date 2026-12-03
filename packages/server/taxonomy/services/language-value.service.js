'use strict';

const {
  TaxonomyDimensions,
  TaxonomyItems,
} = require('../../common/models.common.js');
const { resolveEmailLocale } = require('./email-locale.service.js');
const { joinLocale } = require('../../../shared/locale/locale-codes.js');
const {
  isNested,
  offeredUnder,
} = require('../../../shared/taxonomy/availability.js');
const { StandardDimensions } = require('../../constant/taxonomy-type.js');

const NOT_FOUND = 'TRANSLATION_LANGUAGE_VALUE_NOT_FOUND';
const AMBIGUOUS = 'TRANSLATION_LANGUAGE_VALUE_AMBIGUOUS';

/**
 * The value of a company's taxonomy that says a language (ADR-0023), read for a
 * copy of an email in another language: the translation's copy.
 */
module.exports = { languageValuesFor, NOT_FOUND, AMBIGUOUS };

/**
 * The values an email's copy in `targetLanguage` carries: those of the email,
 * with the value of the dimension holding the language role, or the locale
 * role, replaced by the one matching the target. Never the market: a
 * translation does not move an email.
 *
 * - language role: the active value coded with the target's language (`en`
 *   for `en-gb`), offered under the email's parent value when the dimension is
 *   nested, by the rule the email's save applies;
 * - locale role: the active value coded with the target's language and the
 *   email's current country.
 *
 * With no such value, or several, the copy carries none of that dimension: a
 * guess would classify it wrongly without a word, so the caller says it.
 *
 * @param {Object} params
 * @param {Object} params.mailing the email, untouched
 * @param {string} params.targetLanguage a translation code, `nl`, `en-gb`
 * @returns {Promise<{taxonomyItemIds: Array, warning: (string|null)}>}
 */
async function languageValuesFor({ mailing, targetLanguage }) {
  const ids = [...(mailing._taxonomyItems || [])];
  const companyId = mailing._company?._id || mailing._company;
  if (!companyId) return { taxonomyItemIds: ids, warning: null };

  const dimensions = await TaxonomyDimensions.find({
    _company: companyId,
    isActive: true,
  })
    .select({ name: 1, role: 1, parentName: 1 })
    .lean();
  const targets = dimensions.filter(
    (dimension) => dimension.role === 'language' || dimension.role === 'locale'
  );
  if (targets.length === 0) return { taxonomyItemIds: ids, warning: null };

  const language = String(targetLanguage).split('-')[0].toLowerCase();
  const { country } = await resolveEmailLocale({ mailing });
  const carried = await TaxonomyItems.find({
    _id: { $in: ids },
    _company: companyId,
  })
    .select({ type: 1 })
    .lean();
  const carriedOf = (name) =>
    name === StandardDimensions.EMAIL_TYPE
      ? mailing._emailType
      : carried.find((item) => item.type === name)?._id;
  const activeNames = new Set(dimensions.map((dimension) => dimension.name));

  let taxonomyItemIds = ids;
  let warning = null;
  for (const dimension of targets) {
    const code =
      dimension.role === 'locale'
        ? joinLocale({ language, country })
        : language;
    const nested = isNested(dimension, activeNames);
    const candidates = await offered({
      companyId,
      dimension,
      code,
      nested,
      parentValue: nested ? carriedOf(dimension.parentName) : null,
    });

    const replaced = new Set(
      carried
        .filter((item) => item.type === dimension.name)
        .map((item) => String(item._id))
    );
    taxonomyItemIds = taxonomyItemIds.filter((id) => !replaced.has(String(id)));
    if (candidates.length === 1) {
      taxonomyItemIds = [...taxonomyItemIds, candidates[0]._id];
    } else {
      warning = warning || (candidates.length === 0 ? NOT_FOUND : AMBIGUOUS);
    }
  }

  return { taxonomyItemIds, warning };
}

// The active values of `dimension` coded `code` and offered under the email's
// parent value.
async function offered({ companyId, dimension, code, nested, parentValue }) {
  if (!code) return [];
  const values = await TaxonomyItems.find({
    _company: companyId,
    type: dimension.name,
    code,
    isActive: true,
  })
    .select({ _parents: 1 })
    .lean();
  return values.filter((value) => offeredUnder(value, parentValue, { nested }));
}
