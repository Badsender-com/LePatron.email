'use strict';

/**
 * The email reading of the mailbox summary simulation (ADR 0042): the email
 * as a mailbox reads it, measured by the code, so that the model only
 * simulates.
 *
 * Read from the editor's rendering, as the email copy of text generation is
 * (ext/text-generation/email-copy.js): what the user sees, saved or not.
 * Unlike the email copy, nothing a mailbox reads is left out: the header and
 * the footer of the template are read too, text of their own included, and
 * marked as such. Left out all the same: a text the rendering hides, and a
 * field left at the template's sample value, which nobody wrote.
 */

const {
  isHeaderOrFooterBlock,
} = require('../../../../../shared/quality/header-footer-blocks.js');
const {
  textOf,
  textOfHtml,
  isHidden,
  roleOf,
} = require('../text-generation/email-copy');
const { BLOCK_ID } = require('../block-element-ids');

// The elements that end a run of text a template writes itself.
const BLOCK_LEVEL = /^(P|DIV|LI|H[1-6]|TD|TR|TABLE|TBODY|UL|OL|CENTER|BR)$/;

function areaOf(blockType) {
  if (!isHeaderOrFooterBlock(blockType)) return 'body';
  return /header/i.test(blockType) && !/footer/i.test(blockType)
    ? 'header'
    : 'footer';
}

/**
 * The blocks of one block of the email, in reading order: its editable
 * fields, and the text the template writes around them.
 */
function readBlock(block, blockType, { sampleFor, document }) {
  const area = areaOf(blockType);
  const prefix = `${block.id}_`;
  const view = document.defaultView;
  const read = [];
  let run = '';

  const flush = () => {
    const text = run.replace(/\s+/g, ' ').trim();
    if (text) read.push({ role: 'text', area, read: true, text });
    run = '';
  };

  const field = (element) => {
    const name = element.id.slice(prefix.length);
    const text = textOf(element);
    if (!text) return;
    const sample = sampleFor(blockType, name);
    if (sample !== undefined && textOfHtml(sample, document) === text) return;
    read.push({ role: roleOf(element, name), area, read: true, text });
  };

  const hidden = (element) => {
    if (element.hidden) return true;
    const style = view.getComputedStyle(element);
    return style.display === 'none' || style.visibility === 'hidden';
  };

  const walk = (node) => {
    if (node.nodeType === 3) {
      run += node.textContent;
      return;
    }
    if (node.nodeType !== 1 || hidden(node)) return;
    if (node.id && node.id.startsWith(prefix) && node.hasAttribute('contenteditable')) {
      flush();
      field(node);
      return;
    }
    const breaks = BLOCK_LEVEL.test(node.tagName);
    if (breaks) flush();
    node.childNodes.forEach(walk);
    if (breaks) flush();
  };

  block.childNodes.forEach(walk);
  flush();
  return read;
}

/**
 * @param {Element|Document} root the editor's canvas
 * @param {Object} [options]
 * @param {string} [options.subject]
 * @param {string} [options.preheader]
 * @param {(blockType: string, field: string) => (string|undefined)} [options.sampleFor]
 * @returns {{ subject?: string, preheader?: string, blocks: Object[] }}
 */
function readEmail(root, { subject, preheader, sampleFor = () => undefined } = {}) {
  const document = root.ownerDocument || root;
  const blocks = [];
  root.querySelectorAll('[id^="ko_"]').forEach((block) => {
    const match = BLOCK_ID.exec(block.id);
    if (!match || isHidden(block, root)) return;
    blocks.push(...readBlock(block, match[1], { sampleFor, document }));
  });
  return {
    ...(subject && subject.trim() && { subject: subject.trim() }),
    ...(preheader && preheader.trim() && { preheader: preheader.trim() }),
    blocks,
  };
}

module.exports = { readEmail };
