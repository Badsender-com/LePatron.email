/**
 * @jest-environment ./tests/helpers/node-globals-environment.js
 */
'use strict';

// get_mailing returns the mailing's preheader beside its subject (#1803): the
// template's own field when it declares one, else the hidden text the email
// opens with, and empty when there is none, never a guess from the body.

const harness = require('../../helpers/mcp-harness');
const f = require('../../helpers/mcp-fixtures');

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

  it('returns it empty for a mailing never saved in the editor', async () => {
    const answer = await getMailing(client, { mailingId: f.M_NO_PREVIEW });

    expect(answer.preheader).toBe('');
  });

  it('names the field in the output schema and the description', async () => {
    const { tools } = await client.listTools();
    const tool = tools.find(({ name }) => name === 'get_mailing');

    expect(tool.outputSchema.properties.preheader).toBeDefined();
    expect(tool.description).toMatch(/preheader \(its own field/i);
  });

  it('still refuses a mailing the user may not read', async () => {
    const answer = await getMailing(client, { mailingId: f.M_OTHER });

    expect(answer.preheader).toBeUndefined();
    expect(answer.error).toMatch(/not found/i);
  });
});
