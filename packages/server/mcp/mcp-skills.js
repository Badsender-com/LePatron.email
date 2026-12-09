'use strict';

const {
  ProtocolError,
  ProtocolErrorCode,
} = require('@modelcontextprotocol/server');
const {
  buildPrompt,
} = require('../ai-skill/services/prompt-builder.service.js');
const { withIdentity } = require('./mcp-identity.js');
const {
  isTask,
  servedSkills,
  servedSkill,
  argumentsOf,
  inputOf,
  isSent,
} = require('./mcp-skill-catalog.js');
const expertises = require('./mcp-expertises.js');
const {
  asMarkdown,
  readableConsumed,
  readerOf,
} = require('./mcp-skill-text.js');

function asPrompt(found) {
  return {
    name: found.doc.skillId,
    title: found.draft ? `${found.doc.title} (draft)` : found.doc.title,
    description: found.doc.description || undefined,
    arguments: argumentsOf(found),
  };
}

const text = (content) => ({
  role: 'user',
  content: { type: 'text', text: content },
});

// A task skill: its text as its resource says it (ADR 0034), then the active
// version of each expertise it consumes, in its order, attached so it runs as
// the platform wrote it (ADR 0013). One the company may not read, or no
// longer published, is left out. In drafts mode, each is served at its open
// draft.
async function taskMessages(found, identity) {
  const { group, drafts } = identity;
  const consumed = await readableConsumed(found, group, drafts, {
    content: true,
  });
  const framed = asMarkdown(
    found,
    consumed.map(({ doc }) => doc.expertiseId),
    { reader: readerOf(identity), attached: true }
  );
  return [
    text(framed),
    ...consumed.map((found) => ({
      role: 'user',
      content: {
        type: 'resource',
        resource: {
          uri: expertises.uriOf(found.doc.expertiseId),
          mimeType: 'text/markdown',
          text: expertises.asMarkdown(found),
        },
      },
    })),
  ];
}

// A feature skill: its text as its resource says it (ADR 0034), with the
// template the skill invocation fills (prompt-builder.service.js), the user's
// input fenced, and never its JSON output contract, which only LePatron
// reads. An MCP prompt has no system role: the instructions come first, as
// the user's.
function featureMessages(found, args, identity) {
  const missing = argumentsOf(found).filter(
    (argument) =>
      argument.required && !(isSent(args, argument.name) && args[argument.name])
  );
  if (missing.length) {
    throw new ProtocolError(
      ProtocolErrorCode.InvalidParams,
      `Missing required argument: ${missing.map((a) => a.name).join(', ')}`
    );
  }
  const { messages } = buildPrompt({
    version: found.version,
    input: inputOf(found, args),
  });
  const filled = messages.find(({ role }) => role === 'user').content;
  return [text(asMarkdown(found, [], { reader: readerOf(identity), filled }))];
}

async function listPrompts({ group, drafts }) {
  return { prompts: (await servedSkills(group, drafts)).map(asPrompt) };
}

async function getPrompt(identity, request) {
  const { group, drafts } = identity;
  const { name, arguments: input = {} } = request.params;
  const found = await servedSkill(name, group, drafts);
  if (!found) {
    throw new ProtocolError(
      ProtocolErrorCode.InvalidParams,
      `Prompt not found: ${name}`
    );
  }
  return {
    description: found.doc.description || undefined,
    messages: isTask(found.version)
      ? await taskMessages(found, identity)
      : featureMessages(found, input, identity),
  };
}

/**
 * Skills change in the back office while the server runs, so their prompts
 * are answered from the database on each request, rather than registered
 * once like the tools.
 */
function registerSkillPrompts(server) {
  server.server.registerCapabilities({ prompts: {} });
  server.server.setRequestHandler('prompts/list', withIdentity(listPrompts));
  server.server.setRequestHandler('prompts/get', withIdentity(getPrompt));
}

module.exports = { registerSkillPrompts };
