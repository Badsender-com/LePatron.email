'use strict';

// What a writing tool answers of a draft it wrote (ADR 0014): the difference
// with the active version, and what the tool adds to it, such as the test
// cases written. Both in the text and in the structured answer: a client may
// show the model only the structured answer of a tool with an output schema.

const { z } = require('zod');
const { Audiences } = require('../ai-skill/constant/skill-constants.js');
const { addressedRetex } = require('./mcp-authoring-retex.js');

// The structured answer of every writing tool of a draft.
const ANSWER = z.object({
  expertiseId: z.string().optional(),
  skillId: z.string().optional(),
  version: z.string(),
  status: z.enum(['draft']),
  audience: z.string().optional(),
  addressesRetex: addressedRetex,
  message: z
    .string()
    .describe('What was written, and its difference with the active version.'),
  notes: z
    .array(z.string())
    .describe('What the tool adds, such as warnings on the test cases.'),
});

// What the person reads of the difference: the diff, or why there is none.
function differenceSaid(diff, changed) {
  if (diff) {
    return `Its difference with the active version, for the person to read before publishing:\n${diff}`;
  }
  return changed
    ? 'Only spaces or blank lines differ from the active version.'
    : 'It does not differ from the active version.';
}

// The tool's result: the text says the message and the notes, and the
// structured answer says what was written, with the same message and notes.
function drafted({ answer, diff, differs: changed, notes = [] }) {
  const id = answer.expertiseId || answer.skillId;
  const kept =
    answer.audience === Audiences.ALL
      ? 'open to every company'
      : 'kept to the platform company';
  const said = differenceSaid(diff, changed);
  const message = `Draft ${answer.version} of "${id}" written, ${kept}: publish it with publish_draft once the user agrees, or in the back office. ${said}`;
  return {
    content: [{ type: 'text', text: [message, ...notes].join('\n') }],
    structuredContent: { ...answer, message, notes },
  };
}

module.exports = { drafted, ANSWER };
