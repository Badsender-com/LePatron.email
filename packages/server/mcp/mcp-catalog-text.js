'use strict';

/**
 * The text of a skill or an expertise as `fetch` and the resources give it,
 * chosen in one place (ADR 0031, ADR 0037), by what it is read for and at
 * which version:
 *
 * - read to run it, what an assistant is served: a task skill, a feature
 *   skill marked for assistants, an expertise. Its active version asks for a
 *   retex; a previous version does not.
 * - read to change it: a feature skill, read by whoever manages the platform
 *   through `fetch` (`managed`), with its skill contract, and nothing that
 *   asks to run it: no expertises to find first, no retex.
 *
 * A draft says how it is read (`draftNotice`): by its name, or served by the
 * drafts mode.
 */

const expertises = require('./mcp-expertises.js');
const { isTask } = require('./mcp-skill-catalog.js');
const { skillTextOf, readerOf, PURPOSES } = require('./mcp-skill-text.js');
const { contractTextOf } = require('./mcp-skill-contract.js');

/**
 * What a skill is read for: to change it when it is a feature skill read to
 * be managed by whoever manages the platform, else to run it.
 *
 * @param {{ version: Object }} found
 * @param {{ consultant: boolean }} reader as `readerOf` gives it
 * @param {boolean} managed whether `fetch` reads it to be managed
 * @returns {string} one of `PURPOSES`
 */
const purposeOf = ({ version }, reader, managed) =>
  managed && reader.consultant && !isTask(version)
    ? PURPOSES.CHANGE
    : PURPOSES.RUN;

/**
 * @param {'skill'|'expertise'} kind
 * @param {{ doc, version, draft?: boolean, previous?: boolean }} found the
 *   item at the version read
 * @param {{ user: Object, group: Object }} identity
 * @param {{ managed?: boolean, drafts?: boolean }} [options] whether `fetch`
 *   reads it to be managed (ADR 0037); whether the drafts mode serves it,
 *   which serves the expertises a skill consumes at their draft too
 * @returns {Promise<string>} its text, in Markdown
 */
async function catalogTextOf(kind, found, identity, options = {}) {
  const { managed = false, drafts = false } = options;
  if (kind === 'expertise') return expertises.asMarkdown(found);
  const reader = readerOf(identity);
  if (purposeOf(found, reader, managed) === PURPOSES.CHANGE) {
    return contractTextOf(found, identity, reader);
  }
  return skillTextOf(found, identity.group, drafts, {
    reader,
    previous: Boolean(found.previous),
  });
}

module.exports = { catalogTextOf, purposeOf };
