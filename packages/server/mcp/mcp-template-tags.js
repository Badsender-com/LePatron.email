'use strict';

// The template tags of Adobe Campaign, which an ESP fills in when it sends:
// `<%= expression %>` prints a value (a personalization variable), `<% code
// %>` runs code (a condition, a loop) and `<%@ directive %>` includes a
// block. The sanitised preview may hold them escaped, `&lt;%= … %&gt;`. A tag
// left open, or mistyped (`<;%=`), breaks the sending: it is told apart. Read
// for an assistant only: what a translation keeps intact is not changed.

// What a tag holds, at most: found in linear time.
const MAX_TAG_LENGTH = 2000;
// How long a variable's name and a broken tag's excerpt are told.
const MAX_NAME_LENGTH = 100;
const MAX_EXCERPT_LENGTH = 40;
const MAX_BROKEN = 20;

const TAG = new RegExp(`<%([=@]?)([\\s\\S]{0,${MAX_TAG_LENGTH}}?)%>`, 'g');
// What is left of a tag once the well-formed ones are read: a mistyped
// opening with what follows it, or an opening or a closing alone.
const BROKEN = /<;%=?[^<>%]{0,100}%>|<;%|<%|%>/g;

const unescaped = (text) =>
  text.replace(/&lt;/g, '<').replace(/&gt;/g, '>').replace(/&amp;/g, '&');
const unique = (values) => [...new Set(values)];

/**
 * The template tags of a content: the expressions it prints, as variables,
 * how many code blocks it runs, and the tags that are broken.
 *
 * @param {string} content a subject and an HTML
 * @returns {{ expressions: string[], codeBlocks: number, broken: string[] }}
 */
function templateTagsOf(content) {
  const text = unescaped(String(content || ''));
  const expressions = [];
  let codeBlocks = 0;
  for (const [, kind, inside] of text.matchAll(TAG)) {
    if (kind === '=') {
      const name = inside.trim().slice(0, MAX_NAME_LENGTH);
      if (name) expressions.push(name);
    } else {
      codeBlocks += 1;
    }
  }
  const rest = text.replace(TAG, ' ');
  // A mistyped tag is told whole; an opening or a closing alone, with what
  // follows it.
  const broken = [...rest.matchAll(BROKEN)].map((match) =>
    (match[0].length > 2
      ? match[0]
      : rest.slice(match.index, match.index + MAX_EXCERPT_LENGTH)
    )
      .replace(/\s+/g, ' ')
      .trim()
  );
  return {
    expressions: unique(expressions),
    codeBlocks,
    broken: unique(broken).slice(0, MAX_BROKEN),
  };
}

module.exports = { templateTagsOf };
