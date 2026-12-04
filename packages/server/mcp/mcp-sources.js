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

function sourceLine({ url, title, author, date, isReference }) {
  const named = title ? `[${title}](${url})` : url;
  const facts = [author, date].filter(Boolean).join(', ');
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
