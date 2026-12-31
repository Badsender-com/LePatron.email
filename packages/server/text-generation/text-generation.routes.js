'use strict';

const express = require('express');

const { GUARD_CAN } = require('../account/auth.guard.js');
const { CAPABILITIES: C } = require('../../shared/access/roles.js');
const { aiRateLimit } = require('../ai-usage/ai-rate-limit.js');
const textGeneration = require('./text-generation.controller.js');

const router = express.Router();

// Whoever may edit an email's content (ADR 0004): a proposal is written into
// it. The controller checks access to the mailing itself. The AI rate limit
// counts the request before it reaches a provider.
router.post(
  '/subject',
  GUARD_CAN(C.MAILING_EDIT_CONTENT),
  aiRateLimit(),
  textGeneration.generateSubject
);

router.post(
  '/preheader',
  GUARD_CAN(C.MAILING_EDIT_CONTENT),
  aiRateLimit(),
  textGeneration.generatePreheader
);

// Spelling corrections of the fields of a block, or of a few consecutive
// blocks (ADR 0011): accepted, they are written into the email, as a proposal
// is.
router.post(
  '/corrections',
  GUARD_CAN(C.MAILING_EDIT_CONTENT),
  aiRateLimit(),
  textGeneration.correctText
);

// The mailbox summary simulation (ADR 0042): an analysis that writes nothing,
// offered to whoever may run the other actions of text generation.
router.post(
  '/mailbox-summary',
  GUARD_CAN(C.MAILING_EDIT_CONTENT),
  aiRateLimit(),
  textGeneration.simulateMailboxSummary
);

// The rephrasing of a text field or a block (ADR 0043).
router.post(
  '/rephrasings',
  GUARD_CAN(C.MAILING_EDIT_CONTENT),
  aiRateLimit(),
  textGeneration.rephraseText
);

module.exports = router;
