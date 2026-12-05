'use strict';

const { z } = require('zod');
const { findMailingsByWords } = require('../mailing/mailing-search.service.js');
const { siteOrigin } = require('../utils/site-origin.js');
const { versionLabel } = require('../ai-skill/services/version-helpers.js');
const { containingRegExp } = require('../utils/text-search.js');
const { withIdentity, success } = require('./mcp-identity.js');
const { tooLongSearch } = require('./mcp-service-refusals.js');
const { REFUSAL_CODES, failure } = require('./mcp-refusal-codes.js');
const { mailingOf, asPlainText } = require('./mcp-mailing-read.js');
const expertises = require('./mcp-expertises.js');
const {
  servedSkills,
  managedSkill,
  isTask,
  uriOf: skillUriOf,
  SKILL_KIND,
} = require('./mcp-skill-catalog.js');
const { readableSkill } = require('./mcp-skill-resources.js');
const { readerOf } = require('./mcp-skill-text.js');
const { versionTextOf } = require('./mcp-version-resources.js');
const { contractTextOf } = require('./mcp-skill-contract.js');
const { versionByNumber, versionTexts } = require('./mcp-previous-versions.js');
const { publishedAtOf } = require('./mcp-catalog-dates.js');
const { sourcesOf } = require('./mcp-sources.js');
const { publicationFor } = require('./mcp-publication-state.js');
const { MAILING_KIND } = require('./mcp-mailings.js');
const { READ_ONLY } = require('./mcp-tool-grammar.js');

// `search` and `fetch` in the shape ChatGPT expects for deep research and
// company knowledge (ADR 0012): a result is an id, a title and a URL, and
// `fetch` reads one back. Over the mailings the user may read, by what
// describes them, the expertises served, by their title and sections, and
// the skills served, by their id, title and description (ADR 0031), with
// the rules of find_skills and of the resources.

// Enough for an assistant to pick from; it narrows its words otherwise.
const MAX_MAILINGS = 20;
// What an assistant may send: bounded, like every input of this server.
const MAX_ID_LENGTH = 200;
const MAX_VERSION_LENGTH = 9;

// A few words, as a person types them; the search tries each one in every
// field it covers.
const MAX_QUERY_LENGTH = 200;
const MAX_WORDS = 10;

// The kinds of result, the first part of their id, are declared with what
// reads them: get_mailing and submit_feedback read these ids too.
const { EXPERTISE_KIND } = expertises;

// What fetch says of a skill or an expertise: the version read, and its
// publication date as the company sees it, a draft not dated; and where the
// item's publication stands, whatever version is read (ADR 0031).
const catalogMetadata = async (kind, found, group, options) => ({
  version: versionLabel(found.version),
  publishedAt: publishedAtOf(found.version, found.draft),
  sources: sourcesOf(found.version),
  ...(found.draft && { draft: true }),
  publication: await publicationFor(kind, found, group, options),
});

const editorUrlOf = (mailingId) => `${siteOrigin()}/editor/${mailingId}`;

const queryWords = (query) =>
  String(query).split(/\s+/).filter(Boolean).slice(0, MAX_WORDS);

// What an expertise is searched by: its title, its description and the
// headings of its sections.
function describes({ doc, version }) {
  const headings = String(version.body || '')
    .split('\n')
    .filter((line) => /^#+\s/.test(line))
    .join(' ');
  return `${doc.title} ${doc.description || ''} ${headings}`;
}

async function search({ user, group, drafts }, { query }) {
  const words = queryWords(query);
  if (words.length === 0) return success({ results: [] });
  let found;
  try {
    found = await Promise.all([
      findMailingsByWords(user, words, MAX_MAILINGS),
      expertises.searchableExpertises(group, drafts),
      servedSkills(group, drafts),
    ]);
  } catch (error) {
    return tooLongSearch(error);
  }
  const [mailings, served, skills] = found;
  const patterns = words.map(containingRegExp);
  const results = [
    ...mailings.map((mailing) => ({
      id: `${MAILING_KIND}:${mailing._id}`,
      title: mailing.name,
      url: editorUrlOf(mailing._id),
    })),
    ...served
      .filter((expertise) =>
        patterns.every((pattern) => pattern.test(describes(expertise)))
      )
      .map(({ doc }) => ({
        id: `${EXPERTISE_KIND}:${doc.expertiseId}`,
        title: doc.title,
        url: expertises.uriOf(doc.expertiseId),
      })),
    // A skill by the words of its id, title or description (ADR 0031).
    ...skills
      .filter(({ doc }) =>
        patterns.every((pattern) =>
          pattern.test(`${doc.skillId} ${doc.title} ${doc.description || ''}`)
        )
      )
      .map(({ doc }) => ({
        id: `${SKILL_KIND}:${doc.skillId}`,
        title: doc.title,
        url: skillUriOf(doc.skillId),
      })),
  ];
  return success({ results });
}

// An expertise or a skill read back by its version number (ADR 0031), or
// null when the user may not read that version.
// An expertise or a skill as a document, at the version found.
async function catalogDocumentOf(id, kind, found, text, group, options) {
  return {
    id,
    title: found.doc.title,
    text,
    url:
      kind === 'expertise'
        ? expertises.uriOf(found.doc.expertiseId)
        : skillUriOf(found.doc.skillId),
    metadata: await catalogMetadata(kind, found, group, options),
  };
}

async function versionDocumentOf(id, kind, key, version, identity) {
  const catalogKind = kind === EXPERTISE_KIND ? 'expertise' : 'skill';
  const found = await versionByNumber(catalogKind, key, version, identity);
  if (!found) return null;
  const document = await catalogDocumentOf(
    id,
    catalogKind,
    found,
    await versionTextOf(catalogKind, found, identity.group, readerOf(identity)),
    identity.group,
    { previous: true }
  );
  return {
    ...document,
    metadata: { ...document.metadata, ...versionTexts(found, identity.user) },
  };
}

// A skill as the user reads it: served, or for whoever manages the platform
// (ADR 0037) every feature skill, with its skill contract, outside the drafts
// mode, which serves what an assistant runs.
async function skillReadOf(key, identity) {
  const reader = readerOf(identity);
  const { group, drafts } = identity;
  if (!reader.consultant || drafts) {
    return readableSkill(key, group, drafts, reader);
  }
  const found = await managedSkill(key, group);
  if (!found) return null;
  if (isTask(found.version)) return readableSkill(key, group, false, reader);
  return { found, text: await contractTextOf(found, group, reader) };
}

// A search result read back as a document, or null when the user may not
// read it.
async function documentOf(id, identity, version) {
  const [kind, key] = String(id).split(/:(.*)/s);
  if (kind === MAILING_KIND && key) {
    const mailing = await mailingOf(key, identity);
    return (
      mailing && {
        id,
        title: mailing.name,
        text: asPlainText(mailing),
        url: editorUrlOf(mailing.id),
        metadata: {
          status: mailing.status,
          subject: mailing.subject,
          tags: mailing.tags,
          workspace: mailing.workspace.name,
          updatedAt: mailing.updatedAt,
        },
      }
    );
  }
  if ((kind === EXPERTISE_KIND || kind === SKILL_KIND) && key && version) {
    return versionDocumentOf(id, kind, key, version, identity);
  }
  if (kind === EXPERTISE_KIND && key) {
    const found = await expertises.readableExpertise(
      key,
      identity.group,
      identity.drafts
    );
    return (
      found &&
      catalogDocumentOf(
        id,
        'expertise',
        found,
        expertises.asMarkdown(found),
        identity.group
      )
    );
  }
  if (kind === SKILL_KIND && key) {
    const read = await skillReadOf(key, identity);
    return (
      read &&
      catalogDocumentOf(id, 'skill', read.found, read.text, identity.group)
    );
  }
  return null;
}

async function fetchDocument(identity, { id, version }) {
  const document = await documentOf(id, identity, version);
  if (!document) {
    return failure(
      REFUSAL_CODES.NOT_FOUND,
      'Not found: no such document, or this user may not read it.'
    );
  }
  return success(document);
}

const RESULT = z.object({ id: z.string(), title: z.string(), url: z.string() });
const SEARCH_INPUT = z.object({
  query: z
    .string()
    .max(MAX_QUERY_LENGTH)
    .describe(
      `A few words, as a person types them; only the first ${MAX_WORDS} are used. For the expertises and the skills, the words of their language.`
    ),
});
const SEARCH_OUTPUT = z.object({ results: z.array(RESULT) });
const FETCH_INPUT = z.object({
  id: z
    .string()
    .max(MAX_ID_LENGTH)
    .describe(
      'The id of a search result, as search gave it (mailing:…, expertise:… or skill:…).'
    ),
  version: z
    .string()
    .max(MAX_VERSION_LENGTH)
    .optional()
    .describe(
      'For an expertise or a skill, the number of the version to read, such as 2.1. Previous versions are read only by whoever manages the platform; anyone else reads the active version alone. Without it, the active version.'
    ),
});
const FETCH_OUTPUT = RESULT.extend({
  text: z.string(),
  metadata: z.record(z.string(), z.unknown()),
});

function registerSearchAndFetch(server) {
  server.registerTool(
    'search',
    {
      title: 'Search LePatron',
      description: `Searches the mailings the user may read, by words of their name, subject, tags or email type (not their content), the expertises, by words of their title or section headings, and the skills, by words of their id, title or description. Every word must match, whatever its case and accents; a word may be a part of a longer one. find_skills reads a sentence instead: it ranks the skills by its meaningful words. Search the expertises and the skills with the words of their language. At most ${MAX_MAILINGS} mailings are returned, the most recently updated first: narrow the words to find an older one. Read a result with fetch.`,
      inputSchema: SEARCH_INPUT,
      outputSchema: SEARCH_OUTPUT,
      annotations: READ_ONLY,
    },
    withIdentity(search)
  );
  server.registerTool(
    'fetch',
    {
      title: 'Read a search result',
      description:
        'Reads a result of search by its id: a mailing as text (its facts, then its content), an expertise or a skill as Markdown, with its version and publication date. Given a version number, an expertise or a skill at that version, with its release note. For an expertise or a skill, metadata.publication says where its publication stands, whatever version is read: status active with its active version and when it was published, or unpublished when it was never published. Check a publication with it. Whoever manages the platform reads every feature skill this way, with its skill contract (input template, input schema, output contract, model parameters): a LePatron feature calls it, so read it to change it, never run it yourself.',
      inputSchema: FETCH_INPUT,
      outputSchema: FETCH_OUTPUT,
      annotations: READ_ONLY,
    },
    withIdentity(fetchDocument)
  );
}

module.exports = { registerSearchAndFetch };
