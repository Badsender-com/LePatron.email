/**
 * @jest-environment ./tests/helpers/node-globals-environment.js
 */
'use strict';

// What a writing tool answers of a draft reaches the assistant whatever its
// client: a client that shows the model only the structured answer of a tool
// with an output schema reads the message and the notes there too. And the
// changelog a proposal gives is added to the draft's once, even when the
// assistant sends back the draft's own text first.

const harness = require('../../helpers/mcp-harness');
const f = require('../../helpers/mcp-fixtures');
const k = require('../../helpers/mcp-feature-skill-seed');

const WRITE = ['mcp:read', 'skills:write'];
const SPELLING = k.SPELLING; // 1.0 active, one case, genericTextInput

const asAuthor = () =>
  harness.connectAs(f.ALICE, { group: f.PLATFORM_GROUP, scopes: WRITE });
const propose = async (client, args) =>
  harness.answerOf(
    await client.callTool({
      name: 'propose_skill_change',
      arguments: { skillId: SPELLING, ...args },
    })
  );
const draftChangelog = () =>
  harness
    .stored('skills')
    .find((s) => s.skillId === SPELLING)
    .versions.find((v) => v.status === 'DRAFT').changelog;

describe('what a draft written answers, in its structured answer', () => {
  beforeEach(() => harness.seed(k.SEED));
  afterEach(() => harness.disconnect());

  it('carries the message, with the difference to read before publishing', async () => {
    const answer = await propose(await asAuthor(), {
      skillBody: '## Rules\n\nKeep the tone and the length.',
      changelog: 'Garde la longueur',
    });

    expect(answer.message).toMatch(/^Draft 1\.1 of "/);
    expect(answer.message).toMatch(/publish_draft once the user agrees/);
    expect(answer.message).toMatch(/Keep the tone and the length/);
  });

  it('carries the notes on the test cases written, warnings included', async () => {
    const answer = await propose(await asAuthor(), {
      changelog: 'Ajoute un cas en anglais',
      testCases: [
        { name: 'in English', input: { prompt: 'Helo', userLanguage: 'en' } },
      ],
    });

    expect(answer.notes).toEqual([
      'The draft has 1 test case now, which the publication guard replays.',
      expect.stringMatching(
        /^Case "in English": `userLanguage` is not declared by this instance's input schema/
      ),
    ]);
  });

  it('carries no notes when the tool adds none', async () => {
    const answer = await propose(await asAuthor(), {
      skillBody: '## Rules\n\nKeep the tone.',
      changelog: 'Garde le ton',
    });

    expect(answer.notes).toEqual([]);
  });
});

describe('the changelog of a draft proposed to again', () => {
  beforeEach(() => harness.seed(k.SEED));
  afterEach(() => harness.disconnect());

  it('adds each new changelog once', async () => {
    const client = await asAuthor();
    await propose(client, { skillBody: 'One.', changelog: 'Premier ajout' });

    await propose(client, { skillBody: 'Two.', changelog: 'Second ajout' });

    expect(draftChangelog()).toBe('Premier ajout\nSecond ajout');
  });

  it('keeps the draft’s text once when the assistant sends it back first', async () => {
    const client = await asAuthor();
    await propose(client, { skillBody: 'One.', changelog: 'Premier ajout' });

    await propose(client, {
      skillBody: 'Two.',
      changelog: 'Premier ajout\nSecond ajout',
    });

    expect(draftChangelog()).toBe('Premier ajout\nSecond ajout');
  });

  // Only the draft's whole text, then a new line, is its text sent back: a
  // changelog that starts with the same words is a new one.
  it('adds a changelog that only starts with the draft’s words', async () => {
    const client = await asAuthor();
    await propose(client, { skillBody: 'One.', changelog: 'Ajoute un cas' });

    await propose(client, {
      skillBody: 'Two.',
      changelog: 'Ajoute un cas en anglais',
    });

    expect(draftChangelog()).toBe('Ajoute un cas\nAjoute un cas en anglais');
  });

  it('keeps the draft’s text once when the assistant sends it back alone', async () => {
    const client = await asAuthor();
    await propose(client, { skillBody: 'One.', changelog: 'Ajoute un cas' });

    await propose(client, { skillBody: 'Two.', changelog: 'Ajoute un cas' });

    expect(draftChangelog()).toBe('Ajoute un cas');
  });

  it('says in the tool’s description that the changelog is added', async () => {
    const { tools } = await (await asAuthor()).listTools();
    const described = [
      'propose_skill_change',
      'propose_expertise_change',
    ].map((name) => tools.find((tool) => tool.name === name));

    described.forEach((tool) => {
      expect(tool.inputSchema.properties.changelog.description).toMatch(
        /Added to the draft's changelog: give only what this change adds/
      );
    });
  });
});
