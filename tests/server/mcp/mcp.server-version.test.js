/**
 * @jest-environment ./tests/helpers/node-globals-environment.js
 */
'use strict';

// The version the server gives when a client connects changes with what
// `tools/list` announces: a client or a connector that keeps the list of the
// tools while the version stays the same reads the new list once a
// deployment changes a tool, and keeps it otherwise.

const { z } = require('zod');
const harness = require('../../helpers/mcp-harness');
const f = require('../../helpers/mcp-fixtures');
const { version: packageVersion } = require('../../../package.json');
const {
  fingerprintOf,
} = require('../../../packages/server/mcp/mcp-server-version.js');

const WRITE = ['mcp:read', 'skills:write'];

// A tool as registered: its configuration, and a handler.
const toolsOf = (config) =>
  new Map([
    [
      'list_mailings',
      {
        title: 'List mailings',
        description: 'Lists the mailings.',
        inputSchema: z.object({ pageSize: z.number().max(50).optional() }),
        outputSchema: z.object({ items: z.array(z.string()) }),
        ...config,
      },
    ],
  ]);

describe('the version of the server', () => {
  beforeEach(() => harness.seed(f.SEED));
  afterEach(() => harness.disconnect());

  it('is the package’s, followed by an 8-character fingerprint', async () => {
    const client = await harness.connectAs(f.FRANK);

    const { version } = client.getServerVersion();

    expect(version.startsWith(`${packageVersion}+`)).toBe(true);
    expect(version).toMatch(/\+[0-9a-f]{8}$/);
  });

  // A client keeps one list per server: the version covers every tool, the
  // writing tools included, whoever connects.
  it('is the same whoever connects, whatever the token may write', async () => {
    const reader = await harness.connectAs(f.FRANK);
    const readerVersion = reader.getServerVersion().version;
    await harness.disconnect();
    const writer = await harness.connectAs(f.ALICE, {
      group: f.PLATFORM_GROUP,
      scopes: WRITE,
    });

    expect(writer.getServerVersion().version).toBe(readerVersion);
  });

  describe('its fingerprint', () => {
    it('stays the same while the tools do', () => {
      expect(fingerprintOf(toolsOf())).toBe(fingerprintOf(toolsOf()));
    });

    it('changes when a tool’s description does', () => {
      expect(
        fingerprintOf(
          toolsOf({ description: 'Lists the mailings, newest first.' })
        )
      ).not.toBe(fingerprintOf(toolsOf()));
    });

    it('changes when a schema does', () => {
      const wider = toolsOf({
        inputSchema: z.object({ pageSize: z.number().max(100).optional() }),
      });
      const output = toolsOf({
        outputSchema: z.object({ items: z.array(z.number()) }),
      });

      expect(fingerprintOf(wider)).not.toBe(fingerprintOf(toolsOf()));
      expect(fingerprintOf(output)).not.toBe(fingerprintOf(toolsOf()));
    });

    it('changes when a tool is added', () => {
      const more = toolsOf();
      more.set('list_workspaces', { description: 'Lists the workspaces.' });

      expect(fingerprintOf(more)).not.toBe(fingerprintOf(toolsOf()));
    });

    // The handler, the server's instructions, any code the tools do not
    // announce: a client's list of the tools stays right.
    it('stays the same when only what the tools do not announce changes', () => {
      const handled = new Map(
        [...toolsOf()].map(([name, config]) => [
          name,
          { ...config, handler: () => 'another handler' },
        ])
      );

      expect(fingerprintOf(handled)).toBe(fingerprintOf(toolsOf()));
    });
  });
});
