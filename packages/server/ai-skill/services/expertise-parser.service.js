'use strict';

const { SectionIdRegex } = require('../constant/skill-constants.js');

// A level-2 heading, `## Title`, or `##` alone, an empty one.
const H2_LINE = /^##(?:\s+(.*))?$/;
const BRACKET_PREFIX = /^\[([^\]]+)\]\s*(.*)$/;

// The level-2 headings of a Markdown text, by their content, read line by
// line.
const headingsOf = (markdown) =>
  typeof markdown === 'string' && markdown.length
    ? markdown.split(/\r?\n/).flatMap((line) => {
        const match = H2_LINE.exec(line.trim());
        return match ? [(match[1] || '').trim()] : [];
      })
    : [];

/**
 * The level-2 headings that do not start with their `[section-id]`.
 *
 * @param {string} markdown
 * @returns {string[]} their content, as written
 */
const untitledHeadingsOf = (markdown) =>
  headingsOf(markdown).filter((heading) => !BRACKET_PREFIX.test(heading));

/**
 * Parse a Markdown body and extract `[section-id] Title` H2 sections.
 *
 * Convention (see PLAN §3.2):
 *   ## [urgency-strategy] Stratégie d'urgence
 *
 * @param {string} markdown
 * @returns {{ sections: Array<{id: string, title: string, position: number}>, errors: string[] }}
 *
 * Errors detected:
 * - section-id that does not match ^[a-z0-9-]+$ (hard error)
 * - duplicate section-id within the same document (hard error)
 * - H2 without bracket prefix (warning string, still listed; does not block)
 */
function parseSections(markdown) {
  const sections = [];
  const errors = [];
  const warnings = [];
  const seenIds = new Set();

  let position = 0;

  for (const h2Content of headingsOf(markdown)) {
    const bracketMatch = BRACKET_PREFIX.exec(h2Content);

    if (!bracketMatch) {
      warnings.push(`H2 without [section-id] prefix: "${h2Content}"`);
      continue;
    }

    const id = bracketMatch[1].trim();
    const title = bracketMatch[2].trim();

    if (!SectionIdRegex.test(id)) {
      errors.push(
        `Section id "${id}" is not a valid slug (must match ^[a-z0-9-]+$)`
      );
      continue;
    }

    if (seenIds.has(id)) {
      errors.push(`Duplicate section id "${id}"`);
      continue;
    }

    seenIds.add(id);
    sections.push({ id, title, position });
    position += 1;
  }

  return { sections, errors, warnings };
}

module.exports = { parseSections, untitledHeadingsOf };
