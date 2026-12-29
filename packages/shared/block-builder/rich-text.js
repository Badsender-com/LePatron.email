'use strict';

// Allow-list sanitiser for the text element.
//
// Text is edited with TinyMCE, so it arrives as markup: bold, italic, links,
// paragraphs, coloured words. Escaping it would show the tags; passing it through would ship
// whatever a paste carried.
//
// This REBUILDS rather than cleans. A cleaner looks for what is dangerous and
// removes it, which fails the day an attacker knows a trick the list does not.
// This walks the input and emits only what it recognises: a tag that is not on
// the list is not escaped, it is dropped, and its text content is kept. Anything
// the scanner does not understand ends up as escaped text, which is inert.
//
// Deliberately not DOMPurify: it needs a DOM, and this module lives in
// packages/shared, which has to load without one — the gallery script and the
// tests run it under plain Node. And the allow-list here is a dozen tags wide: a
// parser that small is easier to reason about — and to test — than a
// dependency configured down to the same dozen.
//
// LINEAR, on purpose. The input is whatever a paste or a stored state carries,
// and the generator runs on every keystroke of the preview. The tag and
// attribute regexes this replaced backtracked quadratically: a run of `<a` that
// no `>` ever closes, or one long attribute name, cost seconds per 100KB.

const {
  escapeText,
  escapeAttribute,
  isSafeUrl,
} = require('./escape-primitives.js');
const { tagEnds, readTag } = require('./rich-text-scanner.js');
const {
  keepStyles,
  SPAN_STYLES,
  LINK_STYLES,
} = require('./rich-text-styles.js');

// What an email text may contain: what the editor's text toolbar writes
// (ADR 0041). `styles` is a closed list of properties (rich-text-styles.js);
// no class, no other attribute.
const ALLOWED = {
  strong: { attributes: [] },
  b: { attributes: [] },
  em: { attributes: [] },
  i: { attributes: [] },
  u: { attributes: [] },
  sup: { attributes: [] },
  sub: { attributes: [] },
  br: { attributes: [], void: true },
  a: { attributes: ['href'], styles: LINK_STYLES },
  // Only there for its styles: without one, it is dropped.
  span: { attributes: [], styles: SPAN_STYLES, bare: false },
  p: { attributes: [], block: true },
};

// A paragraph's margins are written on it: no style sheet of the template
// reaches a composed block, and each client, Outlook first, has its own. The
// space goes between two paragraphs, never around the text, whose padding is a
// setting of the element.
const FIRST_PARAGRAPH = ' style="margin:0;"';
const NEXT_PARAGRAPH = ' style="margin:1em 0 0 0;"';

// Tags whose CONTENT must go too — dropping the tag and keeping the text would
// leak a script body or a style sheet into the output as visible text.
const DROP_CONTENT = new Set(['script', 'style', 'iframe', 'object', 'embed']);

// An attribute, read at a known position (`y`): a name, `=`, a value. Only ever
// tried where a name STARTS — see keepAttributes.
const ATTRIBUTE = /([a-zA-Z-]+)\s*=\s*("([^"]*)"|'([^']*)'|([^\s>]+))/y;
const ATTRIBUTE_NAME = /[a-zA-Z-]+/g;

// The input is markup — TinyMCE writes `&nbsp;`, `&amp;` — so a character
// reference in it is text the browser will decode, not something to show.
// Kept as written in text; any other `&` is escaped. A reference only ever
// decodes to text, never to markup.
const CHARACTER_REFERENCE = /&(?:[a-z][a-z0-9]{1,31}|#\d{1,7}|#x[0-9a-f]{1,6});/gi;
// Holds each reference's place while the rest is escaped. A NUL has no
// business in an email text, so one already there is dropped.
const HOLD = String.fromCharCode(0);

function escapeMarkupText(text) {
  const references = [];
  const held = text
    .split(HOLD)
    .join('')
    .replace(CHARACTER_REFERENCE, (reference) => {
      references.push(reference);
      return HOLD;
    });
  const [first, ...rest] = escapeText(held).split(HOLD);
  return rest.reduce(
    (out, part, index) => out + references[index] + part,
    first
  );
}

// The references an href carries in practice. Decoded before the URL is
// judged, so the check sees what the browser will follow; anything else stays
// as written and is escaped with the rest — inert text in the URL.
const URL_REFERENCES = /&(amp|lt|gt|quot|apos|#\d{1,7}|#x[0-9a-f]{1,6});/gi;
const NAMED = { amp: '&', lt: '<', gt: '>', quot: '"', apos: "'" };

function decodeUrlReferences(value) {
  return value.replace(URL_REFERENCES, (match, ref) => {
    if (ref[0] !== '#') return NAMED[ref.toLowerCase()];
    const code =
      ref[1] === 'x' || ref[1] === 'X'
        ? parseInt(ref.slice(2), 16)
        : parseInt(ref.slice(1), 10);
    return code > 0 && code <= 0x10ffff ? String.fromCodePoint(code) : '';
  });
}

/**
 * @param {string} name a lowercased attribute name
 * @param {string} value its raw value
 * @returns {string} the value to emit, escaped, or '' to drop the attribute
 */
function safeAttributeValue(name, value) {
  // `href` is the only attribute on the list besides the styles, and it is the
  // one that can execute. A refused URL drops the attribute rather than the link, so the
  // words stay readable.
  if (name !== 'href') return escapeAttribute(value);
  const url = decodeUrlReferences(value).trim();
  return isSafeUrl(url) ? escapeAttribute(url) : '';
}

/**
 * @param {string} raw the attribute section of a tag
 * @param {Array<string>} allowed attribute names this tag may keep
 * @param {Object<string, RegExp>} [styles] the styles it may keep
 * @returns {string} the attributes to emit, already escaped
 */
function keepAttributes(raw, allowed, styles) {
  if (allowed.length === 0 && !styles) return '';

  const kept = [];
  // Tried only where a run of name characters starts. Started inside a run,
  // the attribute regex would read the same run to the same end and fail the
  // same way — once per character, which is what made a long name quadratic.
  ATTRIBUTE_NAME.lastIndex = 0;
  let name = ATTRIBUTE_NAME.exec(raw);
  while (name !== null) {
    ATTRIBUTE.lastIndex = name.index;
    const match = ATTRIBUTE.exec(raw);
    if (match) {
      const key = match[1].toLowerCase();
      const value = match[3] ?? match[4] ?? match[5] ?? '';
      let safe = '';
      if (allowed.indexOf(key) !== -1) safe = safeAttributeValue(key, value);
      else if (styles && key === 'style') safe = keepStyles(value, styles);
      if (safe !== '') kept.push(`${key}="${safe}"`);
      ATTRIBUTE_NAME.lastIndex = ATTRIBUTE.lastIndex;
    }
    name = ATTRIBUTE_NAME.exec(raw);
  }

  return kept.length ? ' ' + kept.join(' ') : '';
}

/**
 * The tags met and not yet closed. One that was not written — a span without a
 * style — is closed by nothing.
 */
class OpenTags {
  constructor() {
    this.tags = [];
    // At most one at a time: known without looking for it, or a run of tags
    // would be read again from each of them.
    this.hasBlock = false;
  }

  get last() {
    return this.tags.length ? this.tags[this.tags.length - 1].tag : null;
  }

  push(tag, written) {
    this.tags.push({ tag, written });
    if (ALLOWED[tag].block) this.hasBlock = true;
  }

  /** Closes down to the last `tag`, itself included, or all of them. */
  closeDownTo(tag) {
    let out = '';
    while (this.tags.length) {
      const closed = this.tags.pop();
      if (ALLOWED[closed.tag].block) this.hasBlock = false;
      if (closed.written) out += `</${closed.tag}>`;
      if (closed.tag === tag) break;
    }
    return out;
  }
}

/**
 * What one recognised tag contributes to the output, given the tags still open.
 *
 * @param {{ tag: string, isClose: boolean, attributes: string }} token
 * @param {OpenTags} open
 * @param {boolean} first whether nothing is written before it
 * @returns {string}
 */
function emitTag({ tag, isClose, attributes }, open, first) {
  if (!Object.prototype.hasOwnProperty.call(ALLOWED, tag)) {
    // Anything else: dropped, content kept.
    return '';
  }

  const rule = ALLOWED[tag];
  if (rule.void) return `<${tag} />`;

  // A paragraph ends what is open in it, and never holds another: that is how
  // a browser reads it.
  if (rule.block) {
    const closed = open.hasBlock ? open.closeDownTo(tag) : '';
    if (isClose) return closed;
    open.push(tag, true);
    return `${closed}<${tag}${first ? FIRST_PARAGRAPH : NEXT_PARAGRAPH}>`;
  }

  // Only close what was opened, so a stray `</strong>` cannot close a tag this
  // function emitted around it.
  if (isClose) return open.last === tag ? open.closeDownTo(tag) : '';

  const kept = keepAttributes(attributes, rule.attributes, rule.styles);
  const written = rule.bare !== false || kept !== '';
  open.push(tag, written);
  return written ? `<${tag}${kept}>` : '';
}

/**
 * @param {*} html
 * @returns {string} markup containing only allowed tags
 */
function sanitizeRichText(html) {
  if (typeof html !== 'string' || html === '') return '';

  const ends = tagEnds(html);
  let out = '';
  let lastIndex = 0;
  // Set while inside a tag whose content must be dropped, so its text is
  // swallowed until the matching close.
  let dropping = null;
  const open = new OpenTags();
  // Whether anything but white space is written yet.
  let started = false;
  const write = (markup) => {
    out += markup;
    started = started || markup.trim() !== '';
  };

  let start = html.indexOf('<');
  while (start !== -1) {
    const token = readTag(html, start, ends);
    if (token === null) {
      // Not a tag: the `<` stays in the text, and is escaped with it.
      start = html.indexOf('<', start + 1);
      continue;
    }

    if (!dropping) write(escapeMarkupText(html.slice(lastIndex, start)));
    lastIndex = token.end;

    if (dropping) {
      if (token.isClose && token.tag === dropping) dropping = null;
    } else if (DROP_CONTENT.has(token.tag)) {
      if (!token.isClose) dropping = token.tag;
    } else {
      write(emitTag(token, open, !started));
    }

    start = html.indexOf('<', token.end);
  }

  if (!dropping) write(escapeMarkupText(html.slice(lastIndex)));

  // Close what the input left open, so a block cannot bleed formatting into the
  // rest of the email.
  out += open.closeDownTo(null);

  return out;
}

module.exports = { sanitizeRichText, ALLOWED };
