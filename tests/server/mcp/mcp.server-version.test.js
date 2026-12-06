/**
 * @jest-environment ./tests/helpers/node-globals-environment.js
 */
'use strict';

// The version the server gives when a client connects changes with its code:
// a client or a connector that keeps the list of the tools while the version
// stays the same reads the new list once a deployment changes a tool.

const fs = require('fs');
const os = require('os');
const path = require('path');
const harness = require('../../helpers/mcp-harness');
const f = require('../../helpers/mcp-fixtures');
const { version: packageVersion } = require('../../../package.json');
const {
  fingerprintOf,
} = require('../../../packages/server/mcp/mcp-server-version.js');

describe('the version of the server', () => {
  afterEach(() => harness.disconnect());

  it('is the package’s, followed by the fingerprint of the MCP code', async () => {
    harness.seed(f.SEED);
    const client = await harness.connectAs(f.FRANK);

    const { version } = client.getServerVersion();

    expect(version.startsWith(`${packageVersion}+`)).toBe(true);
    expect(version).toMatch(/\+[0-9a-f]{8}$/);
  });

  describe('its fingerprint', () => {
    let directory;
    beforeEach(() => {
      directory = fs.mkdtempSync(path.join(os.tmpdir(), 'mcp-version-'));
      fs.writeFileSync(
        path.join(directory, 'mcp-tool.js'),
        "description: 'Lists the mailings.'"
      );
      fs.mkdirSync(path.join(directory, 'not-read'));
    });
    afterEach(() => fs.rmSync(directory, { recursive: true, force: true }));

    it('stays the same while the code does', () => {
      expect(fingerprintOf(directory)).toBe(fingerprintOf(directory));
    });

    it('changes when a tool’s description does', () => {
      const before = fingerprintOf(directory);
      fs.writeFileSync(
        path.join(directory, 'mcp-tool.js'),
        "description: 'Lists the mailings, newest first.'"
      );

      expect(fingerprintOf(directory)).not.toBe(before);
    });

    it('changes when a file is added', () => {
      const before = fingerprintOf(directory);
      fs.writeFileSync(path.join(directory, 'mcp-other-tool.js'), '');

      expect(fingerprintOf(directory)).not.toBe(before);
    });
  });
});
