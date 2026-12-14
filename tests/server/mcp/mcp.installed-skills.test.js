/**
 * @jest-environment ./tests/helpers/node-globals-environment.js
 */
'use strict';

// Skills over MCP (ADR 0034, epic #1757): the skills `find_skills` serves,
// served as installable skills through the MCP Skills extension, each with
// the expertises it consumes as references; private to the connection, kept
// an hour, not at all in the drafts mode; the clients told when the catalog
// changes; and a usage skill, written with the code, on how to use LePatron.
// Read as a client of today reads them: in the 2026 protocol, through the
// MCP endpoint's handler, with the SDK's skills client, which checks every
// file against its digest.

const harness = require('../../helpers/mcp-harness');
const f = require('../../helpers/mcp-fixtures');
const { SkillsClient } = require('@modelcontextprotocol/client/ext/skills');
const { ProtocolErrorCode } = require('@modelcontextprotocol/client');
const logger = require('../../../packages/server/utils/logger.js');
const { SCOPES } = require('../../../packages/server/mcp/mcp-identity.js');
const guidance = require('../../../packages/server/mcp/mcp-guidance.js');
// The stand-ins the harness put in place of the models.
const models = require('../../../packages/server/common/models.common.js');

const HOUR = 3600 * 1000;
const WRITE = ['mcp:read', 'skills:write'];
const GRANT = 'grant-of-alice';

const REPORT = 'qc.read-sending-report';
const REPORT_NAME = 'qc-read-sending-report';
const REPORT_URI = `skill://lepatron/${REPORT_NAME}/SKILL.md`;
const REPORT_PITCH = 'Read a sending report and tell what stands out.';
const PUBLISHED_PROCEDURE = '1. Describe the report before reading it.';
const DRAFT_PROCEDURE = '1. A draft procedure nobody validated.';
const PLATFORM_ONLY = 'qc.platform-only';
const PLATFORM_NOTES = 'crm.platform-notes';
const USAGE_URI = 'skill://lepatron/using-lepatron/SKILL.md';

// An expertise only the platform company reads.
const platformNotes = {
  ...f.EXPERTISES.find((e) => e.expertiseId === 'deliverability.spam-words'),
  _id: '507f1f77bcf86cd799439811',
  expertiseId: PLATFORM_NOTES,
  title: 'Platform notes',
  audience: 'platform',
  versions: [
    {
      versionMajor: 1,
      versionMinor: 0,
      status: 'ACTIVE',
      body: '## Notes\n\nFor the platform only.',
    },
  ],
};

const taskVersion = (minor, status, procedure) => ({
  versionMajor: 1,
  versionMinor: minor,
  status,
  nature: 'task',
  procedure: `## Steps\n\n${procedure}`,
  consumedExpertiseIds: [
    'deliverability.spam-words',
    'redaction.subject-line',
    PLATFORM_NOTES,
  ],
  activatedAt: status === 'ACTIVE' ? f.daysFrom(-10) : undefined,
});

const taskSkill = (fields) => ({
  category: 'qc',
  status: 'ACTIVE',
  audience: 'all',
  activeVersion: { major: 1, minor: 0 },
  versions: [taskVersion(0, 'ACTIVE', PUBLISHED_PROCEDURE)],
  ...fields,
});

const REPORT_SKILL = taskSkill({
  _id: '507f1f77bcf86cd799439921',
  skillId: REPORT,
  title: 'Read a sending report',
  description: 'Reads a report the user provides and lists what stands out.',
  pitch: REPORT_PITCH,
  versions: [
    taskVersion(0, 'ACTIVE', PUBLISHED_PROCEDURE),
    taskVersion(1, 'DRAFT', DRAFT_PROCEDURE),
  ],
});
const PLATFORM_ONLY_SKILL = taskSkill({
  _id: '507f1f77bcf86cd799439922',
  skillId: PLATFORM_ONLY,
  title: 'Kept for the platform',
  description: 'A procedure the platform company tries first.',
  pitch: 'Tried by the platform company first.',
  audience: 'platform',
});
const PITCH_ONLY_SKILL = taskSkill({
  _id: '507f1f77bcf86cd799439923',
  skillId: 'qc.pitch-only',
  title: 'Only a pitch',
  description: '',
  pitch: 'Says what it is for in one sentence.',
});
// A skill only ever drafted, kept to the platform company: no list shows it.
const NEVER_PUBLISHED_SKILL = taskSkill({
  _id: '507f1f77bcf86cd799439928',
  skillId: 'qc.never-published',
  title: 'Never published',
  description: 'A procedure still drafted.',
  pitch: 'Still drafted.',
  audience: 'platform',
  status: 'DRAFT',
  activeVersion: { major: null, minor: 0 },
  versions: [taskVersion(0, 'DRAFT', DRAFT_PROCEDURE)],
});
const UNMARKED_FEATURE = {
  ...f.SKILLS[0],
  _id: '507f1f77bcf86cd799439924',
  skillId: 'redaction.correction',
  title: 'Correct the spelling',
  servedToAssistants: false,
};
// A category whose id holds an underscore, which a skill name may not.
const UNDERSCORED = taskSkill({
  _id: '507f1f77bcf86cd799439927',
  skillId: 'html_integration.measure-weight',
  title: 'Measure the weight of an email',
  description: 'Measures an email and where Gmail clips it.',
  category: 'html_integration',
});
// Two skillIds that give the same name.
const ALPHA_DOTTED = taskSkill({
  _id: '507f1f77bcf86cd799439925',
  skillId: 'qc.alpha',
  title: 'Alpha, dotted',
  description: 'The first alpha.',
});
const ALPHA_HYPHENATED = taskSkill({
  _id: '507f1f77bcf86cd799439926',
  skillId: 'qc-alpha',
  title: 'Alpha, hyphenated',
  description: 'The second alpha.',
});

const connection = (draftsUntil) => ({
  _id: '507f1f77bcf86cd799439f01',
  grantId: GRANT,
  clientId: 'test-client',
  clientName: 'An assistant',
  _user: f.ALICE,
  _company: f.PLATFORM_GROUP,
  connectedAt: new Date(),
  lastUsedAt: null,
  draftsUntil,
  expiresAt: new Date(Date.now() + 24 * HOUR),
});

function seed({ skills = [], draftsUntil = null } = {}) {
  harness.seed({
    ...f.SEED,
    expertises: [...f.EXPERTISES, platformNotes],
    skills: [
      ...f.SKILLS,
      REPORT_SKILL,
      PLATFORM_ONLY_SKILL,
      PITCH_ONLY_SKILL,
      UNMARKED_FEATURE,
      ...skills,
    ],
    connections: [connection(draftsUntil)],
  });
}

const asFrank = () => harness.connectModernAs(f.FRANK);
const asAlice = (options = {}) =>
  harness.connectModernAs(f.ALICE, {
    group: f.PLATFORM_GROUP,
    scopes: WRITE,
    grantId: GRANT,
    ...options,
  });

const listOf = (client) => new SkillsClient(client).list();
const namesOf = ({ skills }) => skills.map((s) => s.frontmatter.name);
const entryOf = (listing, name) =>
  listing.skills.find((s) => s.frontmatter.name === name);
const fileUris = (entry) => entry.resources.map((r) => r.uri);
const digestOf = (entry, uri) =>
  entry.resources.find((r) => r.uri === uri).digest;
async function skillMd(client, name) {
  const listing = await listOf(client);
  return new SkillsClient(client).read(entryOf(listing, name));
}
// A SKILL.md, its references read as the resources they are.
const asResourceLinks = (body) =>
  body.replace(/references\/([^\s/]+)\.md/g, 'lepatron://expertises/$1');
const call = async (client, name, args) =>
  harness.answerOf(await client.callTool({ name, arguments: args }));

// The first connection loads the whole server: done once, out of any test's
// time.
beforeAll(async () => {
  seed();
  await listOf(await asFrank());
  await harness.disconnect();
}, 30000);

// Turned on by #1759 (serve the catalog as installable skills)
describe('skills served as installable skills', () => {
  afterEach(() => harness.disconnect());

  describe('the catalog', () => {
    it('serves a client company what find_skills serves it', async () => {
      seed();
      const client = await asFrank();

      const listing = await listOf(client);
      const found = await call(client, 'find_skills', {});

      expect(namesOf(listing)).toEqual(
        expect.arrayContaining([
          REPORT_NAME,
          'qc-pitch-only',
          'redaction-subject-ideas',
        ])
      );
      expect(namesOf(listing)).not.toContain('qc-platform-only');
      expect(namesOf(listing)).not.toContain('redaction-correction');
      expect(namesOf(listing)).not.toContain('qc-unreleased');
      // The usage skill aside, one installed skill per skill found.
      expect(
        namesOf(listing).filter((name) => name !== 'using-lepatron')
      ).toHaveLength(found.skills.length);
    });

    it('serves the platform company its own skills too', async () => {
      seed();

      const listing = await listOf(await asAlice());

      expect(namesOf(listing)).toContain('qc-platform-only');
    });

    it('serves one of two skillIds that give the same name, and logs the other', async () => {
      seed({ skills: [ALPHA_DOTTED, ALPHA_HYPHENATED] });
      logger.warn.mockClear();

      const listing = await listOf(await asFrank());

      expect(namesOf(listing).filter((n) => n === 'qc-alpha')).toHaveLength(1);
      expect(logger.warn).toHaveBeenCalledWith(
        expect.stringMatching(
          /qc\.alpha[\s\S]*qc-alpha|qc-alpha[\s\S]*qc\.alpha/
        )
      );
    });

    it('reads the catalog once, and the expertises of every skill in one query', async () => {
      seed({ skills: [UNDERSCORED, ALPHA_DOTTED] });
      const client = await asFrank();
      const skillReads = jest.spyOn(models.LePatronSkills, 'aggregate');
      const expertiseReads = jest.spyOn(models.Expertises, 'aggregate');

      const listing = await listOf(client);

      expect(namesOf(listing).length).toBeGreaterThan(4);
      expect(skillReads).toHaveBeenCalledTimes(1);
      expect(expertiseReads).toHaveBeenCalledTimes(1);
      skillReads.mockRestore();
      expertiseReads.mockRestore();
    });

    it('reads only the skill a client asks for, by its name', async () => {
      seed();
      const client = await asFrank();
      const skillReads = jest.spyOn(models.LePatronSkills, 'aggregate');

      const { skill } = await new SkillsClient(client).get(REPORT_URI);

      expect(skill.frontmatter.name).toBe(REPORT_NAME);
      expect(skillReads).toHaveBeenCalledTimes(1);
      expect(skillReads.mock.calls[0][0][0].$match.skillId).toEqual(
        expect.any(RegExp)
      );
      skillReads.mockRestore();
    });

    it('answers a name as the list does, of two skillIds that give it', async () => {
      seed({ skills: [ALPHA_DOTTED, ALPHA_HYPHENATED] });
      const client = await asFrank();

      const listed = entryOf(await listOf(client), 'qc-alpha');
      const { skill: asked } = await new SkillsClient(client).get(
        'skill://lepatron/qc-alpha/SKILL.md'
      );

      expect(asked.frontmatter).toEqual(listed.frontmatter);
      expect(digestOf(asked, asked.uri)).toBe(digestOf(listed, listed.uri));
    });

    it('is private to the connection, and kept an hour', async () => {
      seed();

      const listing = await listOf(await asFrank());

      expect(listing.cacheScope).toBe('private');
      expect(listing.ttlMs).toBe(HOUR);
    });
  });

  describe('a SKILL.md', () => {
    it('is named by its skillId, hyphenated, and described by its description', async () => {
      seed();

      const listing = await listOf(await asFrank());
      const entry = entryOf(listing, REPORT_NAME);

      expect(entry.uri).toBe(REPORT_URI);
      expect(entry.frontmatter).toEqual({
        name: REPORT_NAME,
        description: REPORT_SKILL.description,
      });
    });

    it('turns the underscores of its skillId into hyphens too', async () => {
      seed({ skills: [UNDERSCORED] });

      const listing = await listOf(await asFrank());

      expect(namesOf(listing)).toContain('html-integration-measure-weight');
    });

    it('is described by its pitch when it has no description', async () => {
      seed();

      const listing = await listOf(await asFrank());

      expect(entryOf(listing, 'qc-pitch-only').frontmatter.description).toBe(
        PITCH_ONLY_SKILL.pitch
      );
    });

    it('opens with the pitch, then frames the skill for the assistant', async () => {
      seed();

      const file = await skillMd(await asFrank(), REPORT_NAME);

      expect(file.verified).toBe(true);
      expect(file.body.trim().split('\n')[0]).toBe(REPORT_PITCH);
      expect(file.body).toMatch(/written in French/);
      expect(file.body).toMatch(/user's language/);
      expect(file.body).toContain(`\`${REPORT}\``);
      expect(file.body).toContain('Version 1.0');
      expect(file.body).toContain('list_changes');
      expect(file.body).toContain(PUBLISHED_PROCEDURE);
      expect(file.body).toContain('report_retex');
    });

    it('points to compare_versions only for whoever may read previous versions', async () => {
      seed();

      const frank = await skillMd(await asFrank(), REPORT_NAME);
      const alice = await skillMd(await asAlice(), REPORT_NAME);

      expect(frank.body).not.toContain('compare_versions');
      expect(alice.body).toContain('compare_versions');
    });

    it('says the same as the skill resource', async () => {
      seed();
      const client = await asFrank();

      const file = await skillMd(client, REPORT_NAME);
      const resource = (
        await client.readResource({ uri: `lepatron://skills/${REPORT}` })
      ).contents[0].text;

      expect(resource.trim().split('\n')[0]).toBe(REPORT_PITCH);
      // An expertise is a file of the skill, a resource of the server.
      expect(asResourceLinks(file.body).trim()).toBe(resource.trim());
    });

    it('changes its digest when a new version is published', async () => {
      seed();
      const client = await asFrank();
      const before = digestOf(
        entryOf(await listOf(client), REPORT_NAME),
        REPORT_URI
      );

      harness.update('skills', REPORT_SKILL._id, {
        activeVersion: { major: 1, minor: 1 },
        versions: [
          { ...taskVersion(0, 'ARCHIVED', PUBLISHED_PROCEDURE) },
          { ...taskVersion(1, 'ACTIVE', DRAFT_PROCEDURE) },
        ],
      });
      const after = entryOf(await listOf(client), REPORT_NAME);

      expect(digestOf(after, REPORT_URI)).not.toBe(before);
      expect((await new SkillsClient(client).read(after)).body).toContain(
        DRAFT_PROCEDURE
      );
    });
  });

  describe('rights, asked on every request', () => {
    it('answers a skill the company may not read as not found', async () => {
      seed();
      const client = await asFrank();

      await expect(
        new SkillsClient(client).get(
          'skill://lepatron/qc-platform-only/SKILL.md'
        )
      ).rejects.toThrow();
    });

    // A path every object inherits is no file of a skill. The SDK answers a
    // resource not found with InvalidParams and its URI (ResourceNotFoundError).
    it.each([
      [REPORT_NAME, 'constructor'],
      [REPORT_NAME, '__proto__'],
      [REPORT_NAME, 'toString'],
      ['using-lepatron', 'constructor'],
      ['using-lepatron', '__proto__'],
      ['using-lepatron', 'toString'],
    ])('answers %s/%s as a resource not found', async (name, path) => {
      seed();
      const client = await asFrank();

      await expect(
        client.readResource({ uri: `skill://lepatron/${name}/${path}` })
      ).rejects.toMatchObject({
        code: ProtocolErrorCode.InvalidParams,
        message: expect.stringMatching(/Resource not found/),
      });
    });

    it('stops serving a skill once it is withdrawn from the company, even installed', async () => {
      seed();
      const client = await asFrank();
      const entry = entryOf(await listOf(client), REPORT_NAME);

      harness.update('skills', REPORT_SKILL._id, { audience: 'platform' });

      await expect(new SkillsClient(client).read(entry)).rejects.toThrow();
      expect(namesOf(await listOf(client))).not.toContain(REPORT_NAME);
    });
  });

  describe('in the drafts mode', () => {
    it('serves the drafts, never cached', async () => {
      seed({ draftsUntil: new Date(Date.now() + HOUR) });
      const client = await asAlice();

      const listing = await listOf(client);
      const file = await new SkillsClient(client).read(
        entryOf(listing, REPORT_NAME)
      );

      expect(listing.ttlMs).toBe(0);
      expect(file.body).toContain(DRAFT_PROCEDURE);
    });

    it('serves the published versions to whoever is not in the mode', async () => {
      seed({ draftsUntil: new Date(Date.now() + HOUR) });

      const file = await skillMd(await asFrank(), REPORT_NAME);

      expect(file.body).toContain(PUBLISHED_PROCEDURE);
    });
  });

  describe('beside the prompts and resources', () => {
    it('leaves the prompts and resources as they were', async () => {
      seed();
      const client = await asFrank();

      const { prompts } = await client.listPrompts();
      const { contents } = await client.readResource({
        uri: `lepatron://skills/${REPORT}`,
      });

      expect(prompts.map((p) => p.name)).toContain(REPORT);
      expect(contents[0].text).toContain(PUBLISHED_PROCEDURE);
    });
  });
});

// Turned on by #1760 (the expertises a skill consumes, as references)
describe('the expertises a skill consumes, as references', () => {
  afterEach(() => harness.disconnect());

  const reference = (id) =>
    `skill://lepatron/${REPORT_NAME}/references/${id}.md`;

  it('serves each consumed expertise the company may read as a file of the skill', async () => {
    seed();

    const entry = entryOf(await listOf(await asFrank()), REPORT_NAME);

    expect(fileUris(entry)).toEqual(
      expect.arrayContaining([
        REPORT_URI,
        reference('deliverability.spam-words'),
        reference('redaction.subject-line'),
      ])
    );
    expect(fileUris(entry)).not.toContain(reference(PLATFORM_NOTES));
  });

  it('serves the platform company the expertises only it reads', async () => {
    seed();

    const entry = entryOf(await listOf(await asAlice()), REPORT_NAME);

    expect(fileUris(entry)).toContain(reference(PLATFORM_NOTES));
  });

  it('serves the expertise as its resource does, checked against its digest', async () => {
    seed();
    const client = await asFrank();
    const entry = entryOf(await listOf(client), REPORT_NAME);

    const file = await new SkillsClient(client).read(
      entry,
      'references/redaction.subject-line.md'
    );

    expect(file.verified).toBe(true);
    expect(file.text).toContain('Keep the subject under 50 characters.');
  });

  it('points to its references from the SKILL.md, and to none it does not serve', async () => {
    seed();

    const file = await skillMd(await asFrank(), REPORT_NAME);

    expect(file.body).toContain('references/redaction.subject-line.md');
    expect(file.body).toContain('references/deliverability.spam-words.md');
    expect(file.body).not.toContain(PLATFORM_NOTES);
  });

  it('serves the draft of an expertise in the drafts mode', async () => {
    seed({ draftsUntil: new Date(Date.now() + HOUR) });
    const client = await asAlice();
    const entry = entryOf(await listOf(client), REPORT_NAME);

    const file = await new SkillsClient(client).read(
      entry,
      'references/redaction.subject-line.md'
    );

    expect(file.text).toContain('A draft nobody validated.');
  });

  it('stops serving an expertise withdrawn from the company', async () => {
    seed();
    const client = await asFrank();
    const entry = entryOf(await listOf(client), REPORT_NAME);
    const subjectLines = f.EXPERTISES.find(
      (e) => e.expertiseId === 'redaction.subject-line'
    );

    harness.update('expertises', subjectLines._id, { audience: 'platform' });

    await expect(
      new SkillsClient(client).read(
        entry,
        'references/redaction.subject-line.md'
      )
    ).rejects.toThrow();
  });
});

// Turned on by #1761 (tell the clients when the catalog changes)
describe('clients told when the catalog changes', () => {
  let skillService;
  let changes;

  // A client listening for changes of the list, as Claude does.
  async function listening() {
    const client = await asFrank();
    changes = 0;
    client.setNotificationHandler(
      'notifications/resources/list_changed',
      () => {
        changes += 1;
      }
    );
    await client.listen({ resourcesListChanged: true });
    return client;
  }
  // The change reaches the client on its own stream: wait for it, a second
  // at most.
  const told = async () => {
    const deadline = Date.now() + 1000;
    while (Date.now() < deadline) {
      if (changes) return changes;
      await new Promise((resolve) => setTimeout(resolve, 10));
    }
    return changes;
  };
  const silence = async () => {
    await new Promise((resolve) => setTimeout(resolve, 100));
    return changes;
  };

  beforeEach(() => {
    seed();
    skillService = require('../../../packages/server/ai-skill/services/skill.service.js');
  });
  afterEach(() => harness.disconnect());

  it('tells them of a publication from the back office', async () => {
    await listening();

    await skillService.activateVersion(
      REPORT,
      { major: 1, minor: 1 },
      { changelog: 'A clearer procedure', releaseNotes: 'Clearer steps.' },
      f.ALICE
    );

    expect(await told()).toBeGreaterThan(0);
  });

  it('tells them of a publication from an assistant', async () => {
    await listening();
    const author = await asAlice();
    const args = {
      kind: 'skill',
      id: REPORT,
      changelog: 'A clearer procedure',
      releaseNotes: 'Clearer steps.',
    };

    const check = await call(author, 'publish_draft', args);
    await call(author, 'publish_draft', {
      ...args,
      confirmation: check.confirmation,
    });

    expect(await told()).toBeGreaterThan(0);
  });

  it('tells them of an opening to every company', async () => {
    await listening();

    await skillService.updateSkill(
      PLATFORM_ONLY,
      { audience: 'all' },
      { userId: f.ALICE }
    );

    expect(await told()).toBeGreaterThan(0);
  });

  it('tells them of a withdrawal', async () => {
    await listening();

    await skillService.updateSkill(
      REPORT,
      { audience: 'platform' },
      { userId: f.ALICE }
    );

    expect(await told()).toBeGreaterThan(0);
  });

  it('tells them of an archiving', async () => {
    await listening();

    await skillService.archiveSkill(REPORT, { userId: f.ALICE });

    expect(await told()).toBeGreaterThan(0);
  });

  // Waits for what a listener counts, a second at most.
  const counted = async (count) => {
    const deadline = Date.now() + 1000;
    while (Date.now() < deadline && !count()) {
      await new Promise((resolve) => setTimeout(resolve, 10));
    }
    return count();
  };

  it('tells them of the prompts too', async () => {
    const client = await asFrank();
    let prompts = 0;
    client.setNotificationHandler('notifications/prompts/list_changed', () => {
      prompts += 1;
    });
    await client.listen({ promptsListChanged: true });

    await skillService.updateSkill(
      REPORT,
      { audience: 'platform' },
      { userId: f.ALICE }
    );

    expect(await counted(() => prompts)).toBeGreaterThan(0);
  });

  it('tells them once the expertises opened with a skill are open too', async () => {
    const {
      onCatalogChanged,
    } = require('../../../packages/server/ai-skill/services/catalog-events.js');
    harness.update('expertises', platformNotes._id, {
      pitch: 'Notes the platform wrote.',
    });
    const client = await listening();
    const audienceWhenTold = [];
    const stop = onCatalogChanged(() =>
      audienceWhenTold.push(
        harness
          .stored('expertises')
          .find((e) => e.expertiseId === PLATFORM_NOTES).audience
      )
    );

    try {
      await skillService.updateSkill(
        PLATFORM_ONLY,
        { audience: 'all', openExpertiseIds: [PLATFORM_NOTES] },
        { userId: f.ALICE }
      );
    } finally {
      stop();
    }

    expect(audienceWhenTold).toEqual(['all']);
    expect(await told()).toBeGreaterThan(0);
    const entry = entryOf(await listOf(client), 'qc-platform-only');
    expect(fileUris(entry)).toContain(
      `skill://lepatron/qc-platform-only/references/${PLATFORM_NOTES}.md`
    );
  });

  it('tells them nothing of an edit of a skill never published', async () => {
    seed({ skills: [NEVER_PUBLISHED_SKILL] });
    await listening();

    await skillService.updateSkill(
      NEVER_PUBLISHED_SKILL.skillId,
      { title: 'Another title', pitch: 'Another pitch.' },
      { userId: f.ALICE }
    );

    expect(await silence()).toBe(0);
  });

  it('tells them nothing of a change their lists do not show', async () => {
    await listening();

    await skillService.updateSkill(
      REPORT,
      { category: 'crm' },
      { userId: f.ALICE }
    );

    expect(await silence()).toBe(0);
  });

  it('tells them once of the changes made within a second', async () => {
    await listening();

    await skillService.updateSkill(
      REPORT,
      { title: 'Read a report' },
      { userId: f.ALICE }
    );
    await skillService.updateSkill(
      REPORT,
      { title: 'Read a sending report again' },
      { userId: f.ALICE }
    );

    expect(await told()).toBe(1);
    expect(await silence()).toBe(1);
  });

  it('tells them nothing of a draft saved', async () => {
    await listening();

    await skillService.updateVersion(
      REPORT,
      { major: 1, minor: 1 },
      { procedure: '## Steps\n\n1. Another draft.' },
      f.ALICE
    );

    expect(await silence()).toBe(0);
  });
});

// Turned on by #1762 (the usage skill)
describe('the usage skill', () => {
  afterEach(() => harness.disconnect());

  it('is served to every company, as a skill', async () => {
    seed();

    const frank = await listOf(await asFrank());
    const alice = await listOf(await asAlice());

    expect(namesOf(frank)).toContain('using-lepatron');
    expect(namesOf(alice)).toContain('using-lepatron');
    expect(entryOf(frank, 'using-lepatron').uri).toBe(USAGE_URI);
  });

  it('is listed as a resource, for the clients without the Skills extension', async () => {
    seed();

    const { resources } = await (await asFrank()).listResources();

    expect(resources.map((r) => r.uri)).toContain(USAGE_URI);
  });

  it('is what the server instructions point to', async () => {
    seed();

    const client = await asFrank();

    expect(client.getInstructions()).toContain(USAGE_URI);
  });

  // A tool added to the server and not to the usage skill fails here.
  it('names every tool the server registers', async () => {
    seed();
    const client = await harness.connectModernAs(f.ALICE, {
      group: f.PLATFORM_GROUP,
      scopes: SCOPES,
      grantId: GRANT,
    });

    const { tools } = await client.listTools();
    const file = await new SkillsClient(client).read(
      entryOf(await listOf(client), 'using-lepatron')
    );

    expect(tools.length).toBeGreaterThan(10);
    tools.forEach(({ name }) => expect(file.body).toContain(`\`${name}\``));
  });

  // A tool renamed or removed from the server, and left in the usage skill,
  // fails here.
  it('names no tool the server does not register, and no resource it does not serve', async () => {
    seed();
    const client = await harness.connectModernAs(f.ALICE, {
      group: f.PLATFORM_GROUP,
      scopes: SCOPES,
      grantId: GRANT,
    });

    const registered = (await client.listTools()).tools.map((t) => t.name);
    const templates = (await client.listResourceTemplates()).resourceTemplates
      .map((t) => t.uriTemplate)
      // The usage skill writes a variable `<skillId>`, a template `{skillId}`.
      .map((template) => template.replace(/\{(\w+)\}/g, '<$1>'));
    const { body } = await new SkillsClient(client).read(
      entryOf(await listOf(client), 'using-lepatron')
    );
    // What the usage skill writes as code, a tool's name or an address.
    const coded = [...body.matchAll(/`([^`]+)`/g)].map(([, code]) => code);
    // Written as code in the usage skill, and no tool.
    // A kind of usage report (ADR 0036).
    const NOT_TOOLS = ['overall'];
    const named = coded.filter(
      (code) => /^[a-z]+(_[a-z]+)*$/.test(code) && !NOT_TOOLS.includes(code)
    );
    const addresses = coded.filter((code) => code.startsWith('lepatron://'));

    expect(named.length).toBeGreaterThan(10);
    named.forEach((name) => expect(registered).toContain(name));
    expect(addresses.length).toBeGreaterThan(0);
    addresses.forEach((address) => expect(templates).toContain(address));
  });

  // The rules are written once (mcp-guidance.js): the server's instructions,
  // the usage skill and the frame of each skill say them in the same words.
  it('says the rules as the server instructions and the skills say them', async () => {
    seed();
    const client = await asFrank();

    const usage = await new SkillsClient(client).read(
      entryOf(await listOf(client), 'using-lepatron')
    );
    const skill = await skillMd(client, REPORT_NAME);
    const rules = [
      guidance.LANGUAGE_RULE,
      guidance.FRENCH_SEARCH_RULE,
      guidance.CHANGES_RULE,
      guidance.RETEX_RULE,
      guidance.RETEX_APPROVAL_RULE,
    ];

    rules.forEach((rule) => {
      expect(usage.body).toContain(rule);
      expect(client.getInstructions()).toContain(rule);
    });
    expect(usage.body).toContain(guidance.AFTER_AGREEMENT_RULE);
    expect(usage.body).not.toMatch(/\{\{/);
    expect(skill.body).toContain(guidance.LANGUAGE_RULE);
    expect(skill.body).toContain(guidance.RETEX_RULE);
  });

  it('refuses a rule no guidance names', () => {
    expect(() => guidance.withGuidance('{{nowhere}}')).toThrow(/nowhere/);
  });

  // ADR 0035: the assistant knows the person may decide in a form.
  it("tells of the user's confirmation in a form, and of the key that remains", async () => {
    seed();
    const client = await asAlice();

    const file = await new SkillsClient(client).read(
      entryOf(await listOf(client), 'using-lepatron')
    );

    expect(file.body).toMatch(/form/);
    expect(file.body).toMatch(/cannot show a form confirms with the key/);
  });

  // What an author learnt only from a refusal: where the release note goes,
  // how a section is named, what the server never does.
  it('tells an author where the release note goes, how a section is named, and that archiving is done elsewhere', async () => {
    seed();
    const client = await asAlice();

    const file = await new SkillsClient(client).read(
      entryOf(await listOf(client), 'using-lepatron')
    );

    expect(file.body).toMatch(/give it to `publish_draft`/);
    expect(file.body).toMatch(/## \[section-id\] Title/);
    expect(file.body).toMatch(
      /Archiving or deleting an item is done in the back office/
    );
  });

  it('is no skill of the catalog', async () => {
    seed();
    const client = await asAlice();

    const found = await call(client, 'find_skills', {});
    const changes = await call(client, 'list_changes', {});

    expect(found.skills.map((s) => s.skillId)).not.toContain('using-lepatron');
    expect(changes.changes.map((c) => c.id)).not.toContain('using-lepatron');
  });
});

// The usage skill, the server instructions and the docs (#1793).
// The assistant reports its own use of LePatron at named moments, never by
// reflex, and tells the person in one line (ADR 0036).
describe('the usage skill on usage reports', () => {
  afterEach(() => harness.disconnect());

  const usageSkillOf = async (client) =>
    new SkillsClient(client).read(
      entryOf(await listOf(client), 'using-lepatron')
    );

  it('names the moments to report, and the line that tells the person', async () => {
    seed();

    const { body } = await usageSkillOf(await asFrank());

    expect(body).toMatch(/`report_usage`/);
    expect(body).toMatch(/after a refusal that made you change your approach/i);
    expect(body).toMatch(/no tool does what/i);
    expect(body).toMatch(/left you with nothing to do next/i);
    expect(body).toMatch(/never to say all went well/i);
    expect(body).toMatch(/in one line/i);
  });

  it('is pointed to by the server instructions for usage reports', async () => {
    seed();

    const client = await asFrank();

    expect(client.getInstructions()).toMatch(/report_usage/);
  });

  // A report asked in every error message would cost tokens at every call.
  it('is asked for by no refusal', async () => {
    seed();
    const client = await asFrank();

    const refusal = harness.answerOf(
      await client.callTool({
        name: 'submit_feedback',
        arguments: {
          rating: 'up',
          references: [{ kind: 'mailing', id: f.M_PROMO }],
        },
      })
    );

    expect(refusal.error).toBeDefined();
    expect(refusal.error).not.toMatch(/report_usage/);
  });
});
