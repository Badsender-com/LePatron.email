'use strict';

/**
 * The sources of a version as an assistant reads them (ADR 0031, epic
 * #1662): a list in `fetch`'s metadata, and a section after the text in a
 * resource. The text itself never holds them.
 */

/** The sources of a version, as stored: an empty list when it has none. */
const sourcesOf = (version) =>
  (version?.sources || []).map(({ url, title, author, date, isReference }) => ({
    url,
    ...(title && { title }),
    ...(author && { author }),
    ...(date && { date }),
    isReference: Boolean(isReference),
  }));

// A source holds on one line of the list, its title and address read as
// such whatever they hold: the brackets of a title are escaped, the
// parentheses of an address encoded as a browser reads them.
const oneLine = (text) => String(text).replace(/[\r\n]+/g, ' ');
const linkText = (title) => oneLine(title).replace(/[\\[\]]/g, '\\$&');
const linkTarget = (url) =>
  oneLine(url).replace(/\(/g, '%28').replace(/\)/g, '%29');

function sourceLine({ url, title, author, date, isReference }) {
  const named = title
    ? `[${linkText(title)}](${linkTarget(url)})`
    : linkTarget(url);
  const facts = [author, date].filter(Boolean).map(oneLine).join(', ');
  return `- ${named}${facts ? `, ${facts}` : ''}${
    isReference ? ' (reference)' : ''
  }`;
}

/** The lines a resource ends with: its sources, or none. */
function sourcesSection(version) {
  const sources = sourcesOf(version);
  if (!sources.length) return [];
  return ['', '## Sources', '', ...sources.map(sourceLine)];
}

module.exports = { sourcesOf, sourcesSection };
