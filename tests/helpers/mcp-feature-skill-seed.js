'use strict';

/**
 * Feature skills with a history, a draft and test cases (ADR 0037, epic
 * #1805), to read their skill contract and compare their versions:
 *
 * - `redaction.subject-lines`, open to every company, not marked for
 *   assistants: 1.0 published on 2026-10-01, 1.1 on 2026-11-10, active; a
 *   draft 1.2 that names an input schema this instance's code does not
 *   declare, a field `tone` in its template, and two test cases of the same
 *   name.
 * - `redaction.spelling`, open to every company, marked for assistants: 1.0
 *   active. A client reads its prompt and body, as today, nothing more.
 * - `redaction.internal-check`, kept to the platform company: 1.0 active, a
 *   draft 1.1. Through a client company's connection, not found.
 * - `redaction.subject-sketch`, never published: its draft 1.0 only.
 *
 * The schemas are the ones this instance's code declares: `genericTextInput`
 * (`prompt` required, `context` optional) and `genericTextOutput` (`text`).
 */

const f = require('./mcp-fixtures');
const s = require('./mcp-catalog-changes-seed');

const at = (iso) => new Date(iso);

const SUBJECT_LINES = 'redaction.subject-lines';
const SPELLING = 'redaction.spelling';
const INTERNAL_CHECK = 'redaction.internal-check';
const SKETCH = 'redaction.subject-sketch';
const UNDECLARED_SCHEMA = 'subjectLinesInputV2';

// What a test case may hold before the text read cuts it.
const LONG_BRIEF = `Un brief très long. ${'Une phrase de plus. '.repeat(300)}`;

// A feature skill's version: a prompt, a body, a template, schemas and model
// parameters, no procedure.
const feature = (label, status, fields = {}) =>
  s.version(label, status, {
    nature: 'feature',
    body: '',
    systemPrompt: 'Tu écris des objets d’email.',
    inputSchemaId: 'genericTextInput',
    outputSchemaId: 'genericTextOutput',
    ...fields,
  });

const SHORT_BRIEF_1_0 = {
  name: 'short brief',
  input: { prompt: 'Soldes d’hiver' },
  expectedOutput: { text: 'Soldes : -30 %' },
};
const SHORT_BRIEF = {
  name: 'short brief',
  input: { prompt: 'Soldes d’hiver' },
  expectedOutput: { text: 'Soldes : -40 %' },
};
const WITH_CONTEXT = {
  name: 'with context',
  input: { prompt: 'Rentrée', context: 'Fournitures scolaires' },
  expectedOutput: { text: 'La rentrée, prête' },
  notes: 'The context shapes the promise.',
};
const LONG = { name: 'long brief', input: { prompt: LONG_BRIEF } };

const SUBJECT_LINES_SKILL = s.skill(
  SUBJECT_LINES,
  'Subject line generation',
  [
    feature('1.0', 'ARCHIVED', {
      skillBody: '## Length\n\nUnder 60 characters.',
      inputTemplate: 'Brief: {{prompt}}',
      modelHints: { temperature: 0.7, maxTokens: 200 },
      testCases: [SHORT_BRIEF_1_0],
      activatedAt: at('2026-10-01T08:00:00Z'),
      releaseNotes: 'First version.',
    }),
    feature('1.1', 'ACTIVE', {
      skillBody: '## Length\n\nUnder 45 characters.',
      inputTemplate: 'Brief: {{prompt}}\nContext: {{context}}',
      modelHints: { temperature: 0.4, maxTokens: 300, topP: 0.9 },
      testCases: [SHORT_BRIEF, WITH_CONTEXT, LONG],
      activatedAt: at('2026-11-10T08:00:00Z'),
      releaseNotes: 'Uses the context.',
    }),
    feature('1.2', 'DRAFT', {
      skillBody: '## Length\n\nUnder 45 characters.\n\n## Tone\n\nOne promise.',
      inputTemplate: 'Brief: {{prompt}}\nContext: {{context}}\nTone: {{tone}}',
      inputSchemaId: UNDECLARED_SCHEMA,
      modelHints: { temperature: 0.4, maxTokens: 300, topP: 0.9 },
      testCases: [
        SHORT_BRIEF,
        WITH_CONTEXT,
        {
          ...WITH_CONTEXT,
          input: { ...WITH_CONTEXT.input, tone: 'enjoué' },
          expectedOutput: { text: 'La rentrée, en fanfare' },
        },
      ],
    }),
  ],
  {
    servedToAssistants: false,
    audienceHistory: [s.opened('2026-10-01T09:00:00Z')],
  }
);

const SPELLING_SKILL = s.skill(
  SPELLING,
  'Spelling correction',
  [
    feature('1.0', 'ACTIVE', {
      systemPrompt: 'Corrige l’orthographe.',
      skillBody: '## Rules\n\nKeep the tone.',
      inputTemplate: 'Text to correct: {{prompt}}',
      modelHints: { temperature: 0 },
      testCases: [{ name: 'a missing accent', input: { prompt: 'a tous' } }],
      activatedAt: at('2026-10-15T08:00:00Z'),
    }),
  ],
  {
    servedToAssistants: true,
    audienceHistory: [s.opened('2026-10-15T09:00:00Z')],
  }
);

const INTERNAL_CHECK_SKILL = s.skill(
  INTERNAL_CHECK,
  'Internal check',
  [
    feature('1.0', 'ACTIVE', {
      skillBody: '## Check\n\nThe platform company only.',
      inputTemplate: 'Check: {{prompt}}',
      activatedAt: at('2026-11-01T08:00:00Z'),
    }),
    feature('1.1', 'DRAFT', {
      skillBody: '## Check\n\nA draft of the platform company.',
      inputTemplate: 'Check: {{prompt}}',
    }),
  ],
  { audience: 'platform', servedToAssistants: false }
);

const SKETCH_SKILL = s.skill(
  SKETCH,
  'Subject line sketch',
  [
    feature('1.0', 'DRAFT', {
      skillBody: '## Length\n\nA sketch.',
      inputTemplate: 'Brief: {{prompt}}',
    }),
  ],
  { audience: 'platform', servedToAssistants: false }
);

const SEED = {
  ...f.SEED,
  skills: [
    ...f.SKILLS,
    SUBJECT_LINES_SKILL,
    SPELLING_SKILL,
    INTERNAL_CHECK_SKILL,
    SKETCH_SKILL,
  ],
};

module.exports = {
  SEED,
  SUBJECT_LINES,
  SPELLING,
  INTERNAL_CHECK,
  SKETCH,
  UNDECLARED_SCHEMA,
  LONG_BRIEF,
};
