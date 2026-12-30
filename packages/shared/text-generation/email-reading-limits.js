'use strict';

// What the email reading of the mailbox summary simulation may hold (ADR
// 0042): it is sent whole to the model on the company's key. The server
// refuses beyond; the editor cuts the reading to fit before sending it.
const EMAIL_READING_LIMITS = Object.freeze({
  maxBlocks: 400,
  maxTextLength: 5000,
  maxAltLength: 1000,
  // The subject and the preheader, each.
  maxLineLength: 500,
  // The texts and the alternative texts together.
  maxTotalLength: 60000,
});

/** The characters a block counts for: its text and its alternative text. */
const lengthOf = ({ text = '', alt = '' }) => text.length + alt.length;

const fitText = (value, max) => value.slice(0, max).trim();

/**
 * The reading cut to the limits, keeping the beginning of the email: a text
 * too long is cut, and the blocks that no longer fit are left out. Each block
 * keeps the position measured on the whole email.
 *
 * @param {{ subject?: string, preheader?: string, blocks: Object[] }} reading
 * @returns {{ reading: Object, isCut: boolean }} `isCut` when anything of the
 *   email was left out, for the panel to say so
 */
function fitEmailReading(reading) {
  const limits = EMAIL_READING_LIMITS;
  let isCut = false;
  const fit = (value, max) => {
    if (value.length <= max) return value;
    isCut = true;
    return fitText(value, max);
  };

  const blocks = [];
  let left = limits.maxTotalLength;
  for (const block of reading.blocks) {
    if (blocks.length === limits.maxBlocks || left <= 0) {
      isCut = true;
      break;
    }
    const fitted = { ...block };
    if (block.text) {
      fitted.text = fit(block.text, Math.min(limits.maxTextLength, left));
      // Nothing left of it but spaces: a text without text is refused.
      if (!fitted.text) break;
    }
    if (block.alt) {
      fitted.alt = fit(block.alt, Math.min(limits.maxAltLength, left));
    }
    blocks.push(fitted);
    left -= lengthOf(fitted);
  }

  const fittedReading = { ...reading, blocks };
  ['subject', 'preheader'].forEach((line) => {
    if (reading[line]) {
      fittedReading[line] = fit(reading[line], limits.maxLineLength);
    }
  });
  return { reading: fittedReading, isCut };
}

module.exports = { EMAIL_READING_LIMITS, lengthOf, fitEmailReading };
