/**
 * The search of a long list of options (the languages, the countries): what
 * is typed is found in the name or in the code, whatever its case and its
 * accents, so `belg`, `BE` and `bélarus` all find what they mean.
 */

/**
 * @param {*} text
 * @returns {string} lower case, without accents
 */
export function normalizeSearch(text) {
  return (text == null ? '' : String(text))
    .toLowerCase()
    .normalize('NFD')
    .replace(/[̀-ͯ]/g, '');
}

/**
 * Whether an option answers what is typed: its text or its value holds it.
 * Shaped as Vuetify's `filter` of an autocomplete.
 *
 * @param {{text: string, value: *}} item
 * @param {string} queryText
 * @returns {boolean}
 */
export function matchesSearch(item, queryText) {
  const query = normalizeSearch(queryText).trim();
  if (!query) return true;
  return [item.text, item.value].some((field) =>
    normalizeSearch(field).includes(query)
  );
}
