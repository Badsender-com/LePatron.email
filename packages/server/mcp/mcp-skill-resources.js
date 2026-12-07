'use strict';

const { z } = require('zod');
const {
  ResourceTemplate,
  ResourceNotFoundError,
} = require('@modelcontextprotocol/server');
const { withOpenRetex } = require('./mcp-retex-counts.js');
const { withIdentity } = require('./mcp-identity.js');
const { versionLabel } = require('../ai-skill/services/version-helpers.js');
const {
  uriOf,
  natureOf,
  isTask,
  servedSkills,
  servedSkill,
  usesExpertise,
  EXPERTISE_NOTICE,
} = require('./mcp-skill-catalog.js');
const expertises = require('./mcp-expertises.js');
const {
  SkillNatureValues,
} = require('../ai-skill/constant/skill-constants.js');
const { draftNotice } = require('./mcp-drafts.js');
const { publicationsOf } = require('./mcp-publication-state.js');
const { sourcesSection } = require('./mcp-sources.js');
const { READ_ONLY } = require('./mcp-tool-grammar.js');
const {
  publishedAtOf,
  versionLine,
  lastModifiedOf,
} = require('./mcp-catalog-dates.js');

// What an assistant reads of a skill: a task skill's procedure and the
// expertises it consumes, a feature skill's instructions. An MCP prompt is only
// chosen by the user; a resource lets the assistant pick a skill itself. It
// lists only the consumed expertises the company may read, as the prompt does.
function asMarkdown(found, readableIds = []) {
  const { doc, version } = found;
  const notice = draftNotice(found);
  const body = isTask(version)
    ? version.procedure
    : [
        version.systemPrompt,
        version.skillBody,
        usesExpertise(version) && EXPERTISE_NOTICE,
      ]
        .filter(Boolean)
        .join('\n\n');
  const consumed = readableIds.map((id) => `- ${expertises.uriOf(id)}`);
  return [
    `# ${doc.title}`,
    '',
    versionLine(version, found.draft),
    '',
    ...(notice ? [notice, ''] : []),
    body,
    ...(consumed.length
      ? ['', '## Expertises to read first, in this order', '', ...consumed]
      : []),
    ...sourcesSection(version),
  ].join('\n');
}

/**
 * A skill the company is served, as Markdown, with the expertises to read
 * first among those it may read; null when it is not served to it. Read
 * through its resource, and through `fetch` (mcp-search.js).
 */
async function readableSkill(skillId, group, drafts = false) {
  const found = await servedSkill(skillId, group, drafts);
  if (!found) return null;
  return { found, text: await skillTextOf(found, group, drafts) };
}

/**
 * A skill at the version found, as Markdown, with the expertises to read
 * first among those the company may read.
 */
async function skillTextOf(found, group, drafts = false) {
  const readable = await expertises.consumedExpertises(
    found.version.consumedExpertiseIds,
    group,
    { drafts }
  );
  const readableIds = readable.map(({ doc }) => doc.expertiseId);
  return asMarkdown(found, readableIds);
}

function asResource({ doc, version, draft }) {
  const lastModified = lastModifiedOf(version);
  return {
    uri: uriOf(doc.skillId),
    name: doc.skillId,
    title: draft ? `${doc.title} (draft ${versionLabel(version)})` : doc.title,
    description: doc.description || undefined,
    mimeType: 'text/markdown',
    ...(lastModified && { annotations: { lastModified } }),
  };
}

function registerSkillResources(server) {
  server.registerResource(
    'skills',
    new ResourceTemplate('lepatron://skills/{skillId}', {
      list: withIdentity(async ({ group, drafts }) => ({
        resources: (await servedSkills(group, drafts)).map(asResource),
      })),
    }),
    {
      title: 'Skills',
      description:
        'Procedures written for an assistant, to run on what the user provides.',
      mimeType: 'text/markdown',
    },
    withIdentity(async ({ group, drafts }, uri, { skillId }) => {
      const read = await readableSkill(skillId, group, drafts);
      if (!read) throw new ResourceNotFoundError(uri.href);
      return {
        contents: [
          { uri: uri.href, mimeType: 'text/markdown', text: read.text },
        ],
      };
    })
  );
}

// What an assistant may send, and how many skills that match it is answered.
// Without a query, or when none matches, the list of the skills is answered.
const MAX_QUERY_LENGTH = 200;
const MAX_FOUND_SKILLS = 10;

// A blank query is none: every skill is listed, as the description promises.
const FIND_INPUT = z.object({
  query: z.preprocess(
    (query) => (typeof query === 'string' && !query.trim() ? undefined : query),
    z
      .string()
      .max(MAX_QUERY_LENGTH)
      .optional()
      .describe(
        'What the user wants to do, in French words. Without it, every skill is listed.'
      )
  ),
});
// Where a skill's publication stands, whatever version is listed (ADR 0031).
const PUBLICATION = z
  .object({
    status: z.enum(['active', 'unpublished']),
    version: z.string().nullable(),
    publishedAt: z.string().nullable(),
  })
  .describe(
    'Where its publication stands: active, with its active version and when it was published, in UTC; unpublished when no version was ever published.'
  );
const FIND_OUTPUT = z.object({
  skills: z.array(
    z.object({
      skillId: z.string(),
      title: z.string(),
      description: z
        .string()
        .describe('When to use the skill: for the assistant to choose.'),
      pitch: z
        .string()
        .nullable()
        .describe(
          'What the skill is for, one sentence for a person: show it to the user; null until written.'
        ),
      nature: z.enum(SkillNatureValues),
      version: z.string(),
      publishedAt: z
        .string()
        .nullable()
        .describe(
          'When this version was published, in UTC; null for a draft, or when it was never recorded.'
        ),
      draft: z.boolean().optional(),
      publication: PUBLICATION,
      uri: z.string(),
      openRetex: z
        .number()
        .optional()
        .describe(
          'For a super admin: its open retex. Two that converge make a change: read them with list_retex.'
        ),
    })
  ),
  matched: z.boolean(),
});

// Every word of the query, in the identifier, the title or the description,
// whatever the case.
function matching(query) {
  const words = query.toLowerCase().split(/\s+/).filter(Boolean);
  return ({ doc }) => {
    const haystack = `${doc.skillId} ${doc.title} ${
      doc.description || ''
    }`.toLowerCase();
    return words.every((word) => haystack.includes(word));
  };
}

function registerFindSkills(server) {
  server.registerTool(
    'find_skills',
    {
      title: 'Find skills',
      description: `Finds the skills whose identifier, title or description match what the user wants to do, ${MAX_FOUND_SKILLS} at most. They are written in French: search with French words. When nothing matches, or without a query, every skill is listed (matched is false then): pick by their descriptions, which say when to use each. Each gives its pitch too, one sentence telling the user what it is for: show the pitch to the user, not the description. Read the one that fits through its resource URI, then follow it.`,
      inputSchema: FIND_INPUT,
      outputSchema: FIND_OUTPUT,
      annotations: READ_ONLY,
    },
    withIdentity(async ({ user, group, drafts }, { query }) => {
      const served = await servedSkills(group, drafts);
      // Words of another language than the skills' match nothing: the whole
      // list is then answered, for the assistant to choose from (it is the
      // list of the skills' prompts and resources).
      const found = query ? served.filter(matching(query)) : [];
      const matched = found.length > 0;
      const listed = matched ? found.slice(0, MAX_FOUND_SKILLS) : served;
      const publications = await publicationsOf('skill', listed, group);
      const skills = await withOpenRetex(
        'skill',
        listed.map(({ doc, version, draft }) => ({
          skillId: doc.skillId,
          title: doc.title,
          description: doc.description || '',
          pitch: doc.pitch || null,
          nature: natureOf(version),
          version: versionLabel(version),
          publishedAt: publishedAtOf(version, draft),
          ...(draft && { draft: true }),
          publication: publications.get(doc.skillId),
          uri: uriOf(doc.skillId),
        })),
        'skillId',
        { user }
      );
      const answer = { skills, matched };
      return {
        content: [{ type: 'text', text: JSON.stringify(answer) }],
        structuredContent: answer,
      };
    })
  );
}

module.exports = {
  registerSkillResources,
  registerFindSkills,
  readableSkill,
  skillTextOf,
};
