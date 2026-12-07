/**
 * @jest-environment ./tests/helpers/node-globals-environment.js
 */
'use strict';

// get_mailing returns the mailing's preheader beside its subject (#1803): the
// template's own field when it holds one, else the hidden text the email
// opens with, and empty when there is none, never a guess from the body; null
// when the content was not read and the field holds none.

const harness = require('../../helpers/mcp-harness');
const f = require('../../helpers/mcp-fixtures');
const {
  MAX_PREVIEW_LENGTH,
} = require('../../../packages/server/mcp/mcp-mailing-read.js');

const getMailing = async (client, args) =>
  harness.answerOf(
    await client.callTool({ name: 'get_mailing', arguments: args })
  );

const HIDDEN_PREHEADER = `<html><body>
  <span style="display: none !important; visibility: hidden; max-height: 0px; opacity: 0">Up to 50% off&zwnj;&nbsp;&zwnj;&nbsp;</span>
  <p>Black Friday is coming</p>
</body></html>`;

describe('the preheader of a mailing', () => {
  let client;
  beforeEach(async () => {
    harness.seed(f.SEED);
    client = await harness.connectAs(f.FRANK);
  });
  afterEach(() => harness.disconnect());

  it('returns the preheader the template declares, as text and as HTML', async () => {
    harness.update('mailings', f.M_NEWSLETTER, {
      data: { preheaderText: '  Up to 50% off, this weekend only ' },
    });

    const asText = await getMailing(client, { mailingId: f.M_NEWSLETTER });
    const asHtml = await getMailing(client, {
      mailingId: f.M_NEWSLETTER,
      format: 'html',
    });

    expect(asText.preheader).toBe('Up to 50% off, this weekend only');
    expect(asHtml.preheader).toBe('Up to 50% off, this weekend only');
  });

  it('returns the hidden text the email opens with, when the template declares none', async () => {
    harness.update('mailings', f.M_NEWSLETTER, {
      previewHtml: HIDDEN_PREHEADER,
    });

    const answer = await getMailing(client, { mailingId: f.M_NEWSLETTER });

    expect(answer.preheader).toBe('Up to 50% off');
  });

  it('returns it empty for a mailing without one, never a line of its body', async () => {
    const answer = await getMailing(client, { mailingId: f.M_NEWSLETTER });

    expect(answer.preheader).toBe('');
    expect(answer.text).not.toMatch(/^Preheader:/m);
  });

  it('returns the hidden text in html format too', async () => {
    harness.update('mailings', f.M_NEWSLETTER, {
      previewHtml: HIDDEN_PREHEADER,
    });

    const answer = await getMailing(client, {
      mailingId: f.M_NEWSLETTER,
      format: 'html',
    });

    expect(answer.preheader).toBe('Up to 50% off');
    expect(answer.text).toBeUndefined();
  });

  // An empty field leaves the inbox showing what the HTML opens with.
  it('returns the hidden text when the template declares an empty field', async () => {
    harness.update('mailings', f.M_NEWSLETTER, {
      previewHtml: HIDDEN_PREHEADER,
      data: { preheaderText: '  ' },
    });

    const answer = await getMailing(client, { mailingId: f.M_NEWSLETTER });

    expect(answer.preheader).toBe('Up to 50% off');
    expect(answer.text).toMatch(/^Preheader: Up to 50% off$/m);
  });

  it('returns null for a mailing never saved in the editor', async () => {
    const answer = await getMailing(client, { mailingId: f.M_NO_PREVIEW });

    expect(answer.preheader).toBeNull();
    expect(answer.contentMissing).toBe('never-saved');
  });

  it('returns null for a mailing too large to read', async () => {
    harness.update('mailings', f.M_NEWSLETTER, {
      previewHtml: `${HIDDEN_PREHEADER}${'x'.repeat(MAX_PREVIEW_LENGTH)}`,
    });

    const answer = await getMailing(client, { mailingId: f.M_NEWSLETTER });

    expect(answer.preheader).toBeNull();
    expect(answer.contentMissing).toBe('too-large');
  });

  it('returns the declared field of a mailing too large to read', async () => {
    harness.update('mailings', f.M_NEWSLETTER, {
      previewHtml: 'x'.repeat(MAX_PREVIEW_LENGTH + 1),
      data: { preheaderText: 'Up to 50% off' },
    });

    const answer = await getMailing(client, { mailingId: f.M_NEWSLETTER });

    expect(answer.preheader).toBe('Up to 50% off');
  });

  it('names the field in the output schema and the description', async () => {
    const { tools } = await client.listTools();
    const tool = tools.find(({ name }) => name === 'get_mailing');

    const { preheader } = tool.outputSchema.properties;
    expect(preheader.anyOf.map(({ type }) => type)).toEqual(['string', 'null']);
    expect(tool.description).toMatch(/preheader \(its own field/i);
    expect(preheader.description).toMatch(
      /it wins over the HTML.*null when the content was not read/
    );
  });

  it('still refuses a mailing the user may not read', async () => {
    const answer = await getMailing(client, { mailingId: f.M_OTHER });

    expect(answer.preheader).toBeUndefined();
    expect(answer.error).toMatch(/not found/i);
  });
});
