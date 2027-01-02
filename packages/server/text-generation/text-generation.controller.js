'use strict';

const asyncHandler = require('express-async-handler');
const textGenerationService = require('./text-generation.service.js');
const textCorrectionService = require('./text-correction.service.js');
const mailboxSummaryService = require('./mailbox-summary.service.js');
const textRephrasingService = require('./text-rephrasing.service.js');

/**
 * @api {post} /text-generation/subject Subject proposals for an email
 * @apiPermission user
 * @apiName GenerateSubjects
 * @apiGroup TextGeneration
 *
 * @apiParam (Body) {String} mailingId the email being edited
 * @apiParam (Body) {Object[]} content its text as the editor shows it: `{ role, text }`
 * @apiParam (Body) {String} [currentSubject]
 * @apiParam (Body) {String} [brief] an instruction of the user
 * @apiParam (Body) {String[]} [avoid] proposals already seen
 *
 * @apiSuccess {Object[]} proposals `{ text, angle, facts }`
 * @apiSuccess {Number} dropped proposals set aside for breaking a rule
 */
async function generateSubject(req, res) {
  res.json(
    await textGenerationService.generateSubjects({
      user: req.user,
      body: req.body,
    })
  );
}

/**
 * @api {post} /text-generation/preheader Preheader proposals, built from the picked subject if any
 * @apiPermission user
 * @apiName GeneratePreheaders
 * @apiGroup TextGeneration
 *
 * @apiParam (Body) {String} mailingId the email being edited
 * @apiParam (Body) {Object[]} content its text as the editor shows it: `{ role, text }`
 * @apiParam (Body) {String} [subject] the subject the user picked; without it, the preheader carries the main point of the email
 * @apiParam (Body) {String} [currentPreheader]
 * @apiParam (Body) {String} [brief] an instruction of the user
 * @apiParam (Body) {String[]} [avoid] proposals already seen
 *
 * @apiSuccess {Object[]} proposals `{ text, angle, facts }`
 * @apiSuccess {Number} dropped proposals set aside for breaking a rule
 */
async function generatePreheader(req, res) {
  res.json(
    await textGenerationService.generatePreheaders({
      user: req.user,
      body: req.body,
    })
  );
}

/**
 * @api {post} /text-generation/corrections Spelling corrections of a block's fields
 * @apiPermission user
 * @apiName CorrectText
 * @apiGroup TextGeneration
 *
 * @apiParam (Body) {String} mailingId the email being edited
 * @apiParam (Body) {Object} target the block or block field: `{ kind, blockId, blockType, field? }`
 * @apiParam (Body) {Object[]} fields their visible text: `{ path, role, text }`,
 *   at most 40, a path once, 50,000 characters in all; a field target sends its
 *   field alone
 *
 * @apiSuccess {Object[]} corrections `{ field, before, after, reason }`
 * @apiSuccess {Number} dropped corrections the code could not place
 *
 * @apiError (400) INVALID_TEXT_GENERATION_REQUEST the body breaks the rules above
 * @apiError (403) TEXT_GENERATION_DISABLED text generation is off for the group
 * @apiError (404) mailing not found for the user
 * @apiError (429) AI rate limit reached, `retryAfterSeconds` in the body
 * @apiError (503) TEXT_GENERATION_UNAVAILABLE the skill or the engine is missing
 */
async function correctText(req, res) {
  res.json(
    await textCorrectionService.correctText({
      user: req.user,
      body: req.body,
    })
  );
}

/**
 * @api {post} /text-generation/mailbox-summary What the mailbox summaries would keep of an email
 * @apiPermission user
 * @apiName SimulateMailboxSummary
 * @apiGroup TextGeneration
 *
 * @apiParam (Body) {String} mailingId the email being edited
 * @apiParam (Body) {Object} reading the email reading the editor measured:
 *   `{ subject?, preheader?, blocks: [{ role, area, read, text?, alt?, linked?, main?, position? }] }`
 * @apiParam (Body) {String} [emailLanguage] ISO 639-1, when the editor knows it
 *
 * @apiSuccess {Object[]} simulations `{ restitution, lead?, points?, understoodAction }`,
 *   one per restitution: Apple Mail in the list, Apple Mail at the opening,
 *   Gmail (`points` alone), Outlook (`lead` and `points`)
 * @apiSuccess {Object[]} keyFacts `{ fact, keptIn }`: the restitutions whose
 *   summary keeps each key fact of the email
 * @apiSuccess {Object[]} unread `{ content, information }`: what the
 *   mailboxes do not read (an image, its alternative text), and what of the
 *   offer it carries
 * @apiSuccess {Object[]} factsAtRisk `{ fact, risk, advice, mailboxes, rules }`:
 *   a fact of the offer a summary may lose (`not-read`, `left-out`) or
 *   distort (`ambiguous`), and the rules that fix it, `{ id, title }`
 * @apiSuccess {String[]} limits what weighs on this simulation of this email
 * @apiSuccess {String} [emailLanguage] the email's language, given or detected
 * @apiSuccess {String} [verifiedOn] YYYY-MM-DD, the publication of the
 *   expertise on how the mailboxes read
 *
 * @apiError (400) INVALID_TEXT_GENERATION_REQUEST the body breaks the rules above
 * @apiError (403) TEXT_GENERATION_DISABLED text generation is off for the group
 * @apiError (404) mailing not found for the user
 * @apiError (429) AI rate limit reached, `retryAfterSeconds` in the body
 * @apiError (502) TEXT_GENERATION_FAILED the model answered out of contract
 * @apiError (503) TEXT_GENERATION_UNAVAILABLE the skill or the engine is missing
 */
async function simulateMailboxSummary(req, res) {
  res.json(
    await mailboxSummaryService.simulateMailboxSummary({
      user: req.user,
      body: req.body,
    })
  );
}

/**
 * @api {post} /text-generation/rephrasings Another way of saying a text field or a block
 * @apiPermission user
 * @apiName RephraseText
 * @apiGroup TextGeneration
 *
 * @apiParam (Body) {String} mailingId the email being edited
 * @apiParam (Body) {Object} target the block or block field: `{ kind, blockId, blockType, field? }`
 * @apiParam (Body) {Object[]} fields their marked text: `{ path, role, text }`,
 *   a link as `{link1}words{/link1}`, never its address
 * @apiParam (Body) {Object[]} [content] the text of the email: `{ role, text }`
 * @apiParam (Body) {String} [orientation] one of the eleven orientations;
 *   without it, an instruction is required
 * @apiParam (Body) {String} [instruction] an instruction of the user
 * @apiParam (Body) {Object[]} [answers] `{ question, answer }`; present, even
 *   empty, once the user was asked: no more question is answered then
 * @apiParam (Body) {String[]} [avoid] versions already seen
 *
 * @apiSuccess {Object[]} versions `{ angle, fields, leftOut }`: three at most
 *   for a field, one for a block. `fields`: `{ path, text, newFigures }`;
 *   `leftOut`: `{ path, rule }`, the fields that keep their text, `rule` one of
 *   `link`, `variable`, `bold`, `language`, `empty`, `missing`, `unchanged`
 * @apiSuccess {Object[]} questions `{ question, hint? }`, in place of versions
 * @apiSuccess {Number} dropped versions of which nothing could be kept
 *
 * @apiError (400) INVALID_TEXT_GENERATION_REQUEST the body breaks the rules above
 * @apiError (403) TEXT_GENERATION_DISABLED text generation is off for the group
 * @apiError (404) mailing not found for the user
 * @apiError (429) AI rate limit reached, `retryAfterSeconds` in the body
 * @apiError (502) TEXT_GENERATION_FAILED the model answered out of contract, or
 *   asked a second time
 * @apiError (503) TEXT_GENERATION_UNAVAILABLE the skill or the engine is missing
 */
async function rephraseText(req, res) {
  res.json(
    await textRephrasingService.rephraseText({
      user: req.user,
      body: req.body,
    })
  );
}

module.exports = {
  generateSubject: asyncHandler(generateSubject),
  generatePreheader: asyncHandler(generatePreheader),
  correctText: asyncHandler(correctText),
  simulateMailboxSummary: asyncHandler(simulateMailboxSummary),
  rephraseText: asyncHandler(rephraseText),
};
