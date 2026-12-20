'use strict';

const cheerio = require('cheerio');
const {
  VARIABLE_NAME_PATTERNS,
} = require('../translation/variable-placeholder.utils.js');
const { templateTagsOf } = require('./mcp-template-tags.js');

// What an assistant reads of a mailing (#1304): its words in reading order,
// headings and links kept as Markdown, never a tag nor a style. Read from the
// sanitised preview, the very HTML the app serves.

const SKIPPED = new Set(['head', 'title', 'style', 'script', 'noscript']);
const BLOCKS = new Set([
  'p',
  'div',
  'td',
  'th',
  'tr',
  'table',
  'li',
  'ul',
  'ol',
  'center',
  'blockquote',
  'section',
  'header',
  'footer',
]);
const HEADING = /^h([1-6])$/;
// The padding a preheader carries so that the client shows nothing after it.
const INVISIBLE = new RegExp(
  [0x200b, 0x200c, 0x200d, 0x034f, 0x00ad, 0x2060, 0xfeff]
    .map((code) => String.fromCharCode(code))
    .join('|'),
  'g'
);
const LINKABLE = /^(https?:|mailto:|tel:|\{\{|%%|\[\[)/i;

// One line of words, its spaces collapsed.
const tidy = (text) => text.replace(INVISIBLE, '').replace(/\s+/g, ' ').trim();
// A block's lines, each tidied, the empty ones dropped.
const tidyLines = (text) => text.split('\n').map(tidy).filter(Boolean);

const styleOf = (node) => (node.attribs && node.attribs.style) || '';
const isHidden = (node) => /display\s*:\s*none/i.test(styleOf(node));
// How a template hides its preheader, beyond `display: none`: a block also
// hidden for the clients that ignore it. A mobile-only block shows itself
// through a media query instead.
const PREHEADER_SIGNS = /max-height\s*:\s*0|opacity\s*:\s*0|font-size\s*:\s*[01]px|line-height\s*:\s*[01]px|visibility\s*:\s*hidden/i;
const isBlock = (node) =>
  node.type === 'tag' && (BLOCKS.has(node.name) || HEADING.test(node.name));
const holdsBlocks = (node) =>
  (node.children || []).some((child) => isBlock(child) || holdsBlocks(child));
const hrefOf = (node) =>
  node.name === 'a' ? ((node.attribs && node.attribs.href) || '').trim() : '';

// A tracking pixel: an image a pixel wide or high, which shows nothing.
const isPixel = (node) =>
  ['width', 'height'].some((side) =>
    /^[01](px)?$/i.test(((node.attribs && node.attribs[side]) || '').trim())
  );

// An image, marked as one: its alternative text is not the email's text, and
// an inbox's AI summary never reads it. `![]` when it has none.
function imageOf(node) {
  if (isPixel(node)) return '';
  return ` ![${tidy((node.attribs && node.attribs.alt) || '')}] `;
}

// The visible words of an element, images marked with their alternative text.
function textOfNode(node) {
  if (node.type === 'text') return node.data;
  if (node.type !== 'tag' || SKIPPED.has(node.name) || isHidden(node)) {
    return '';
  }
  if (node.name === 'img') return imageOf(node);
  if (node.name === 'br') return ' ';
  const words = (node.children || []).map(textOfNode).join('');
  return isBlock(node) ? ` ${words} ` : words;
}

/**
 * The text of a mailing's HTML, as Markdown blocks: a heading after `#`, a link
 * as `[label](href)`, an image as `![alternative text]` (`![]` without one,
 * nothing for a tracking pixel). Hidden elements are
 * left out; the first one, before any visible word and hidden the way a
 * preheader is, is the preheader.
 *
 * @param {string} html
 * @returns {{ preheader: string|null, body: string }}
 */
function textOfHtml(html) {
  const $ = cheerio.load(html);
  const blocks = [];
  let line = '';
  let prefix = '';
  let preheader = null;
  let seenHidden = false;

  const flush = () => {
    const lines = tidyLines(line);
    if (lines.length) {
      // A heading stays one line, whatever breaks it.
      blocks.push(prefix ? `${prefix}${lines.join(' ')}` : lines.join('\n'));
    }
    line = '';
    prefix = '';
  };

  const walk = (node) => {
    if (node.type === 'text') {
      line += node.data;
      return;
    }
    if (node.type !== 'tag' || SKIPPED.has(node.name)) return;
    if (isHidden(node)) {
      const first = !seenHidden && blocks.length === 0 && !tidy(line);
      seenHidden = true;
      if (first && PREHEADER_SIGNS.test(styleOf(node))) {
        preheader = tidy(textOfNode({ ...node, attribs: {} })) || null;
      }
      return;
    }
    if (node.name === 'br') {
      line += '\n';
      return;
    }
    if (node.name === 'img') {
      line += textOfNode(node);
      return;
    }
    const href = hrefOf(node);
    if (href && LINKABLE.test(href)) {
      if (holdsBlocks(node)) {
        // A card wrapped in one link: its blocks as they are, then the link.
        flush();
        (node.children || []).forEach(walk);
        flush();
        blocks.push(`→ ${href}`);
        return;
      }
      const label = tidy(textOfNode(node));
      line += label ? ` [${label}](${href}) ` : ` ${href} `;
      return;
    }
    const heading = HEADING.exec(node.name);
    if (isBlock(node)) {
      flush();
      if (heading) prefix = `${'#'.repeat(Number(heading[1]))} `;
      (node.children || []).forEach(walk);
      flush();
      return;
    }
    (node.children || []).forEach(walk);
  };

  const root = $('body')[0] || $.root()[0];
  (root.children || []).forEach(walk);
  flush();
  return { preheader, body: blocks.join('\n\n') };
}

// The template's own preheader (`preheaderText` in its data), when it holds
// one: an empty field leaves the inbox showing what the HTML opens with.
function declaredPreheader(mailing) {
  const declared = mailing.data && mailing.data.preheaderText;
  return typeof declared === 'string' ? tidy(declared) : '';
}

/**
 * A mailing's preheader, the text an inbox shows after the subject: the
 * template's own field when it holds one, else the hidden text its HTML opens
 * with; empty when there is none (#1803), null when the HTML was not read and
 * the field holds nothing: what the inbox shows is then unknown.
 *
 * @param {{ data?: Object }} mailing
 * @param {{ preheader: string|null }|null} read its HTML read (`htmlText`),
 *   null when it was not
 * @returns {string|null}
 */
function preheaderOf(mailing, read) {
  const declared = declaredPreheader(mailing);
  if (declared) return declared;
  if (!read) return null;
  return read.preheader || '';
}

/**
 * A mailing's text: its subject and preheader, then its body.
 *
 * @param {{ subject?: string|null, data?: Object }} mailing
 * @param {{ preheader: string|null, body: string }} read its HTML read
 *   (`htmlText`)
 * @returns {string}
 */
function mailingText(mailing, read) {
  const preheader = preheaderOf(mailing, read);
  return [
    mailing.subject && `Subject: ${tidy(mailing.subject)}`,
    preheader && `Preheader: ${preheader}`,
    read.body,
  ]
    .filter(Boolean)
    .join('\n\n');
}

// What a mailing's variables and template tags are read in: its subject and
// its HTML.
const mailingContent = (mailing, html) =>
  `${mailing.subject || ''}\n${html || ''}`;

// The control words of a template language, not variables.
const CONTROL = /^[#/^!>]|^else\b/;

/**
 * The personalization variables of a mailing, by name, each once, in the
 * order they appear: in its subject and its HTML, text and attributes alike,
 * whatever format is read. Their syntaxes are the ones a translation keeps
 * intact: `{{firstname}}` or `{{{firstname}}}`, `%%FirstName%%`,
 * `[[firstname]]`; then the expressions Adobe Campaign prints,
 * `<%= recipient.firstName %>`.
 *
 * @param {{ subject?: string|null }} mailing
 * @param {string|null} html its sanitised preview
 * @param {{ expressions: string[] }} [tags] its template tags, when they are
 *   already read
 * @returns {string[]}
 */
function variablesOf(mailing, html, tags) {
  const content = mailingContent(mailing, html);
  const found = VARIABLE_NAME_PATTERNS.flatMap((pattern) => [
    ...content.matchAll(pattern),
  ])
    .sort((a, b) => a.index - b.index)
    .map((match) => match[1].trim());
  return [
    ...new Set([
      ...found.filter((name) => name && !CONTROL.test(name)),
      ...(tags || templateTagsOf(content)).expressions,
    ]),
  ];
}

module.exports = {
  htmlText: textOfHtml,
  mailingText,
  preheaderOf,
  variablesOf,
  mailingContent,
};
