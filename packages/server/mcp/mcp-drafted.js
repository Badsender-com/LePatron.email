'use strict';

// What a writing tool answers of a draft it wrote (ADR 0014): the difference
// with the active version, sent once, in the text every client reads, and
// what the tool adds to it, such as the test cases written.

const { Audiences } = require('../ai-skill/constant/skill-constants.js');

// What the person reads of the difference: the diff, or why there is none.
function differenceSaid(diff, changed) {
  if (diff) {
    return `Its difference with the active version, for the person to read before publishing:\n${diff}`;
  }
  return changed
    ? 'Only spaces or blank lines differ from the active version.'
    : 'It does not differ from the active version.';
}

// The tool's result: the difference is sent once, in the text every client
// reads, and the structured answer says what was written.
function drafted({ answer, diff, differs: changed, notes = [] }) {
  const id = answer.expertiseId || answer.skillId;
  const kept =
    answer.audience === Audiences.ALL
      ? 'open to every company'
      : 'kept to the platform company';
  const said = differenceSaid(diff, changed);
  return {
    content: [
      {
        type: 'text',
        text: [
          `Draft ${answer.version} of "${id}" written, ${kept}: publish it with publish_draft once the user agrees, or in the back office. ${said}`,
          ...notes,
        ].join('\n'),
      },
    ],
    structuredContent: answer,
  };
}

module.exports = { drafted };
