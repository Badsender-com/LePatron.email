'use strict';

// The version the server gives in `initialize` (`serverInfo.version`): the
// package's, followed by a fingerprint of the MCP server's own code, where
// every tool's name, description and schemas are written. A client or a
// connector that keeps the list of the tools while the version stays the
// same then reads the new list once a deployment changes a tool, the
// package's version having not moved since the first commit.

const crypto = require('crypto');
const fs = require('fs');
const path = require('path');
const { version: packageVersion } = require('../../../package.json');

const DIRECTORY = __dirname;
const FINGERPRINT_LENGTH = 8;

/**
 * The fingerprint of the files of a directory, in the order of their names:
 * it changes when any of them does.
 *
 * @param {string} directory
 * @returns {string} hexadecimal
 */
function fingerprintOf(directory) {
  const hash = crypto.createHash('sha256');
  fs.readdirSync(directory, { withFileTypes: true })
    .filter((entry) => entry.isFile())
    .map((entry) => entry.name)
    .sort()
    .forEach((name) => {
      hash.update(name);
      hash.update(fs.readFileSync(path.join(directory, name)));
    });
  return hash.digest('hex').slice(0, FINGERPRINT_LENGTH);
}

// Build metadata, as semver writes it: read once, when the server starts.
const SERVER_VERSION = `${packageVersion}+${fingerprintOf(DIRECTORY)}`;

module.exports = { SERVER_VERSION, fingerprintOf };
