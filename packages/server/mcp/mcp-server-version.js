'use strict';

// The version the server gives in `initialize` (`serverInfo.version`): the
// package's, followed by a fingerprint of what `tools/list` announces, every
// tool's name, title, description, schemas and annotations, the writing
// tools included. A client or a connector that keeps the list of the tools
// while the version stays the same then reads the new list once a
// deployment changes a tool, and only then: a change of code that leaves
// the tools as they are keeps the version, the package's having not moved
// since the first commit.

const crypto = require('crypto');
const { z } = require('zod');
const { version: packageVersion } = require('../../../package.json');

const FINGERPRINT_LENGTH = 8;

const isSchema = (value) =>
  Boolean(value) && typeof value === 'object' && Boolean(value._zod);

// A schema as JSON Schema, the way a client reads it: a change of a field, a
// bound or a description shows. The handlers, functions, never do.
const asJson = (key, value) =>
  isSchema(value)
    ? z.toJSONSchema(value, {
        io: key === 'outputSchema' ? 'output' : 'input',
        unrepresentable: 'any',
      })
    : value;

/**
 * The fingerprint of a list of tools, in the order of their names.
 *
 * @param {Map<string, Object>} tools each tool's configuration, by name, as
 *   registered (mcp-tool-registry.js)
 * @returns {string} FINGERPRINT_LENGTH hexadecimal characters
 */
function fingerprintOf(tools) {
  const announced = [...tools.entries()]
    .sort(([a], [b]) => a.localeCompare(b))
    .map(([name, config]) => ({ name, ...config }));
  return crypto
    .createHash('sha256')
    .update(JSON.stringify(announced, asJson))
    .digest('hex')
    .slice(0, FINGERPRINT_LENGTH);
}

/**
 * The server's version for the tools it announces: build metadata, as semver
 * writes it.
 *
 * @param {Map<string, Object>} tools
 * @returns {string}
 */
function serverVersionOf(tools) {
  return `${packageVersion}+${fingerprintOf(tools)}`;
}

module.exports = { serverVersionOf, fingerprintOf };
