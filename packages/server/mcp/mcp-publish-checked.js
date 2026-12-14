'use strict';

// The second step of publish_draft (ADR 0019): publishing on the key of the
// check, through the back office's own publication. For a client that can
// show a form, on the person's yes in it (ADR 0035); their no is kept with
// the version, as the back office keeps a cancellation.

const createError = require('http-errors');
const publication = require('../ai-skill/services/skills-publication.service.js');
const source = require('../ai-skill/services/skills-source-client.js');
const { readGuardKey, isoOf } = require('../ai-skill/services/guard-key.js');
const {
  versionLabel: label,
} = require('../ai-skill/services/version-helpers.js');
const { isRefusal } = require('./mcp-service-refusals.js');
const { REFUSAL_CODES } = require('./mcp-refusal-codes.js');
const { textsOf, termsOf } = require('./mcp-publication-texts.js');
const { draftFor } = require('./mcp-publication-draft.js');
const confirm = require('./mcp-user-confirmation.js');
const { publicationForm } = require('./mcp-publication-form.js');

const KEY_REFUSED =
  'This confirmation key is not valid for this draft, or has expired: call publish_draft without one to check the draft again.';
const DRAFT_CHANGED =
  'The draft changed after it was checked: call publish_draft without a confirmation to check it again.';
const TEXTS_CHANGED =
  'The changelog, release notes or pitch differ from the ones checked: give the same ones, or call publish_draft without a confirmation to check again.';
// The key checked: given by the assistant, or sent back by the client as
// the state of the person's form (ADR 0035).
function checkedKey(key, { draft, target }, user, texts) {
  let ran;
  try {
    ran = readGuardKey(key, target, user);
  } catch (err) {
    throw createError(400, KEY_REFUSED, {
      refusalCode: REFUSAL_CODES.INVALID_CONFIRMATION,
    });
  }
  if (ran.updatedAt !== isoOf(draft.updatedAt)) {
    throw createError(409, DRAFT_CHANGED);
  }
  if (ran.terms !== termsOf(texts)) throw createError(409, TEXTS_CHANGED);
  return ran;
}

// The person's yes, asked in their client when it can show a form (ADR
// 0035): the key alone publishes for a client that cannot. The form tells
// what the publication would warn of, read before it publishes.
function confirmationOf(args, checked, { user, ctx }) {
  const { doc, draft, target, texts } = checked;
  return confirm.confirmThrough(ctx, {
    tool: 'publish_draft',
    key: args.confirmation,
    user,
    verify: () => checkedKey(args.confirmation, checked, user, texts),
    form: async (ran) =>
      publicationForm(confirm.languageOf(user), {
        ...target,
        version: label(draft),
        guard: ran.guard,
        warnings: await publication.consumedWarningsOf(target, doc),
        releaseNotes: texts.releaseNotes,
        pitch: texts.pitch ?? doc.pitch,
        given: {
          releaseNotes: Boolean(args.releaseNotes),
          pitch: args.pitch !== undefined,
        },
      }),
  });
}

// A no is kept with the version, as the back office keeps a cancellation
// (ADR 0019): on a key and a form that still hold, never in the way of the
// answer.
async function recordNo(args, target, { user, application }) {
  try {
    await publication.cancelPublication(
      { ...target, guardKey: args.confirmation, application },
      user
    );
  } catch (err) {
    if (!isRefusal(err)) throw err;
  }
}

async function publishChecked(args, user, application, ctx) {
  const checked = await draftFor(args);
  const { draft, target } = checked;
  const texts = textsOf(args, draft);
  const confirmation = await confirmationOf(
    args,
    { ...checked, texts },
    { user, ctx }
  );
  if (confirmation.asking) return confirmation.asking;
  const version = label(draft);
  if (!confirmation.confirmed) {
    if (confirmation.stateHolds) {
      await recordNo(args, target, { user, application });
    }
    return { id: target.id, version, published: false, confirmed: false };
  }
  const ran = confirmation.verified;
  // On a copy, what is published there stays there, as the back office's
  // publication offers by default (ADR 0019).
  const keptOnCopy = source.isConfigured();
  const { doc: published, warnings } = await publication.publishVersion(
    {
      ...target,
      guardKey: args.confirmation,
      application,
      payload: {
        ...texts,
        // On the condition that the draft checked is the one written, up to
        // the write itself (ADR 0014).
        updatedAt: draft.updatedAt,
        ...(keptOnCopy && { keepOnCopy: true }),
      },
    },
    user
  );
  return {
    id: target.id,
    version,
    published: true,
    guard: ran.guard,
    keptOnCopy,
    // What a publication warns of, as on the item's page (ADR 0013).
    warnings: [
      ...warnings,
      ...(await publication.consumedWarningsOf(target, published)),
    ],
  };
}

module.exports = { publishChecked };
