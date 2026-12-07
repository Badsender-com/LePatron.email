'use strict';

/**
 * A text without the title it opens on, when that title is the item's own,
 * which whoever reads it already has: its first line that is not blank,
 * `# <title>`, and the blank lines after it. Any other `#` line is the
 * text's own and stays.
 *
 * @param {string} text
 * @param {string} title the item's title
 * @returns {string}
 */
function withoutTitle(text, title) {
  const lines = String(text || '').split('\n');
  const first = lines.findIndex((line) => line.trim());
  if (first === -1 || lines[first].trim() !== `# ${title}`.trim()) {
    return text;
  }
  const rest = lines.slice(first + 1);
  const body = rest.findIndex((line) => line.trim());
  return body === -1 ? '' : rest.slice(body).join('\n');
}

module.exports = { withoutTitle };
