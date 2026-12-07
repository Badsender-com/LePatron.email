'use strict';

// The template tags of Adobe Campaign, which an ESP fills in when it sends:
// `<%= expression %>` prints a value (a personalization variable), `<% code
// %>` runs code (a condition, a loop) and `<%@ directive %>` includes a
// block. The sanitised preview may hold them escaped, `&lt;%= … %&gt;`. A tag
// left open, or mistyped (`<;%=`), breaks the sending: it is told apart. Read
// for an assistant only: what a translation keeps intact is not changed.

// How long a variable's name and a broken tag's excerpt are told.
const MAX_NAME_LENGTH = 100;
const MAX_EXCERPT_LENGTH = 40;
// How far a mistyped opening looks for its closing to be told whole.
const MAX_MISTYPED_LENGTH = 100;
const MAX_BROKEN = 20;
// How many broken tags are looked at to find those told: past it, a content
// is told by its first ones and the rest is only read for its tags.
const MAX_BROKEN_READ = 10 * MAX_BROKEN;
const MAX_VARIABLES = 100;

const OPEN = '<%';
const CLOSE = '%>';
const MISTYPED = '<;%';
// A variable is a path to a value, such as `recipient.firstName` or
// `targetData.offers[0]`; any other expression is code the ESP runs.
const VARIABLE = /^[A-Za-z_][\w.]*(\[[^\]]{0,50}\])?$/;

const unescaped = (text) =>
  text.replace(/&lt;/g, '<').replace(/&gt;/g, '>').replace(/&amp;/g, '&');
const excerpt = (text, from, to = from + MAX_EXCERPT_LENGTH) =>
  text.slice(from, to).replace(/\s+/g, ' ').trim();

// The next index of a needle from a position that only moves forward: each
// needle is searched through the text once, whatever the number of tags.
function finder(text, needle) {
  let found = -2;
  return (from) => {
    if (found !== -1 && found < from) found = text.indexOf(needle, from);
    return found;
  };
}

// The first of two indexes, -1 meaning not found.
const firstOf = (a, b) => (a === -1 || (b !== -1 && b < a) ? b : a);

/**
 * The template tags of a content: the variables it prints, how many tags run
 * code (code blocks, directives, expressions that are not a variable), and
 * the tags that are broken. Read in one pass, in linear time.
 *
 * @param {string} content a subject and an HTML
 * @returns {{ expressions: string[], codeBlocks: number, broken: string[] }}
 */
function templateTagsOf(content) {
  const text = unescaped(String(content || ''));
  const nextOpen = finder(text, OPEN);
  const nextClose = finder(text, CLOSE);
  const nextMistyped = finder(text, MISTYPED);
  const expressions = new Set();
  const broken = new Set();
  let brokenRead = 0;
  // Each said once, up to its cap: the excerpt is not even cut past it.
  const tellBroken = (from, to) => {
    brokenRead += 1;
    if (broken.size < MAX_BROKEN && brokenRead <= MAX_BROKEN_READ) {
      broken.add(excerpt(text, from, to));
    }
  };
  let codeBlocks = 0;
  let at = 0;
  for (;;) {
    const open = nextOpen(at);
    const close = nextClose(at);
    const mistyped = nextMistyped(at);
    const next = firstOf(firstOf(open, close), mistyped);
    if (next === -1) break;
    if (next === mistyped) {
      // Told whole when its closing follows it closely, alone otherwise.
      const end = nextClose(mistyped + MISTYPED.length);
      const whole =
        end !== -1 &&
        end - mistyped <= MAX_MISTYPED_LENGTH &&
        !/[<>]/.test(text.slice(mistyped + MISTYPED.length, end));
      tellBroken(mistyped, whole ? end + CLOSE.length : undefined);
      at = whole ? end + CLOSE.length : mistyped + MISTYPED.length;
    } else if (next === close) {
      // A closing without its opening.
      tellBroken(close);
      at = close + CLOSE.length;
    } else {
      const end = nextClose(open + OPEN.length);
      const reopened = nextOpen(open + OPEN.length);
      if (end === -1 || (reopened !== -1 && reopened < end)) {
        // Left open: another tag, or the end, comes before its closing.
        tellBroken(open);
        at = open + OPEN.length;
      } else {
        const kind = text[open + OPEN.length];
        const inside = text.slice(open + OPEN.length + 1, end).trim();
        if (kind === '=' && VARIABLE.test(inside)) {
          if (expressions.size < MAX_VARIABLES) {
            expressions.add(inside.slice(0, MAX_NAME_LENGTH));
          }
        } else {
          codeBlocks += 1;
        }
        at = end + CLOSE.length;
      }
    }
  }
  return {
    expressions: [...expressions],
    codeBlocks,
    broken: [...broken],
  };
}

module.exports = { templateTagsOf, MAX_BROKEN, MAX_VARIABLES };
