'use strict';

// Publishing a draft from an assistant (ADR 0019, amending ADR 0014), in two
// steps. The first starts the publication guard on the server and publishes
// nothing; the check is read again until it is done, with the before and
// after and its key (guard-key.js), bound to the draft as it was, to the
// person, to an hour, and to the changelog and release notes asked for. The
// second publishes on that key, through the back office's own publication.

const createError = require('http-errors');
const publication = require('../ai-skill/services/skills-publication.service.js');
const guardRuns = require('../ai-skill/services/guard-runs.js');
const { draftFor } = require('./mcp-publication-draft.js');
const { publishChecked } = require('./mcp-publish-checked.js');
const { withIdentity, mayWrite } = require('./mcp-identity.js');
const { isRefusal, refused } = require('./mcp-service-refusals.js');
const { REFUSAL_CODES, failure } = require('./mcp-refusal-codes.js');
const {
  ANSWER,
  CHECK_INPUT,
  PUBLISH_INPUT,
} = require('./mcp-publication.schemas.js');
const { OVERWRITING, READ_ONLY } = require('./mcp-tool-grammar.js');
const { toldOfTexts, textsOf, termsOf } = require('./mcp-publication-texts.js');
const { answerOrForm } = require('./mcp-user-confirmation.js');

const CHECK_NOT_FOUND =
  'No check of yours has this guardId any more: call publish_draft without a confirmation to start one.';

// A check as the assistant reads it: running, to read again, or done, with
// its cases and the key. A batch of the back office is not one.
function answerOf(run) {
  const [target] = run.targets;
  if (run.targets.length !== 1) throw createError(404, CHECK_NOT_FOUND);
  if (run.status === 'failed') {
    throw createError(
      409,
      `The check did not end (${run.code}): call publish_draft without a confirmation to start it again.`
    );
  }
  const { usedBy, calls, maxCalls, notReplayed, missing, cases } = run;
  const answer = {
    id: target.id,
    version: target.version,
    published: false,
    status: run.status,
    guardId: run.id,
    guard: { usedBy, calls, maxCalls, notReplayed, missing },
  };
  if (run.status === 'running') {
    return {
      ...answer,
      next: `The check runs on the server, about ${calls} AI calls: read it again in a minute or two with read_publication_check.`,
    };
  }
  return {
    ...answer,
    guard: { ...answer.guard, cases },
    confirmation: run.key,
    next:
      'Show the user each test case before and after, then call publish_draft again with the confirmation once they agree.',
  };
}

async function startCheck(args, user) {
  const { doc, draft, target } = await draftFor(args);
  const texts = textsOf(args, draft);
  // What the publication would refuse anyway, before the guard costs a call.
  await publication.checkPublication(target, doc, texts);
  const plan = await publication.planPublication(target);
  const run = await guardRuns.startGuard(
    {
      targets: [target],
      plan,
      run: () =>
        publication.guardPublication(target, user, { terms: termsOf(texts) }),
    },
    user
  );
  // What publishing it would warn of, told before the person agrees.
  const warnings = await publication.consumedWarningsOf(target, doc);
  return { ...answerOf(run), warnings };
}

async function readCheck({ guardId }, user) {
  try {
    return answerOf(await guardRuns.readGuard(guardId, user));
  } catch (err) {
    if (err.status === 404) throw createError(404, CHECK_NOT_FOUND);
    throw err;
  }
}

const REFUSED =
  'Not allowed: publishing skills and expertises needs the skills:write scope, the right to manage the platform, and a connection to the platform company.';

// Who calls is checked first (`withIdentity`), then whether they may still
// publish; what the services refuse is answered, anything else is logged.
function asPublisher(step) {
  return withIdentity(async ({ user, group }, args, ctx) => {
    const authInfo = ctx?.http?.authInfo;
    if (!mayWrite(user, group, authInfo))
      return failure(REFUSAL_CODES.NOT_ALLOWED, REFUSED);
    try {
      return answerOrForm(await step(args, user, authInfo?.clientId, ctx));
    } catch (err) {
      if (isRefusal(err)) return refused(toldOfTexts(err));
      throw err;
    }
  });
}

function registerPublicationTools(server) {
  server.registerTool(
    'publish_draft',
    {
      title: 'Publish a draft',
      description:
        'Publishes a draft of a skill or an expertise, in two steps. Without a confirmation, it starts the publication guard on the server and publishes nothing: the check replays the test cases of the features that use it, which takes a minute or more, so read it again with read_publication_check until it is done. Then show the user each test case before and after, and what the publication warns of, and call again with the confirmation key only once they agree; a client that can show a form then asks the user there, and publishes on their yes only. A difference warns, it never blocks. Publishing changes what LePatron features read at once; it does not open the version to every company.',
      inputSchema: PUBLISH_INPUT,
      outputSchema: ANSWER,
      annotations: OVERWRITING,
    },
    asPublisher((args, user, application, ctx) =>
      args.confirmation
        ? publishChecked(args, user, application, ctx)
        : startCheck(args, user)
    )
  );
  server.registerTool(
    'read_publication_check',
    {
      title: 'Read a publication check',
      description:
        'Reads the check publish_draft started: still running, or done with each test case before and after and the confirmation key to publish.',
      inputSchema: CHECK_INPUT,
      outputSchema: ANSWER,
      annotations: READ_ONLY,
    },
    asPublisher((args, user) => readCheck(args, user))
  );
}

module.exports = { registerPublicationTools };
