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

/**
 * The options in the order a search shows them: the one whose code is what is
 * typed first, then those whose code starts with it, then the others, each
 * group in the list's order. `BE` puts Belgium before Bermuda and Benin.
 * Filtering stays with `matchesSearch`: this only orders.
 *
 * @param {Array<{text: string, value: *}>} items
 * @param {string} queryText
 * @returns {Array<{text: string, value: *}>}
 */
export function rankBySearch(items, queryText) {
  const query = normalizeSearch(queryText).trim();
  if (!query) return items;
  const exact = [];
  const prefix = [];
  const rest = [];
  items.forEach((item) => {
    const code = normalizeSearch(item.value);
    if (code === query) exact.push(item);
    else if (code.startsWith(query)) prefix.push(item);
    else rest.push(item);
  });
  return [...exact, ...prefix, ...rest];
}
