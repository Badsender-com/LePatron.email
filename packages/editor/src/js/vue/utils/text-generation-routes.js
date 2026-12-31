'use strict';

const {
  generateSubjects,
  generatePreheaders,
  correctText,
  simulateMailboxSummary,
  rephraseText,
} = require('./apis');

// The text generation routes the AI actions call, by the route name of their
// definition (ext/ai-panel/actions).
const TEXT_GENERATION_ROUTES = {
  subject: generateSubjects,
  preheader: generatePreheaders,
  corrections: correctText,
  'mailbox-summary': simulateMailboxSummary,
  rephrasings: rephraseText,
};

module.exports = { TEXT_GENERATION_ROUTES };
