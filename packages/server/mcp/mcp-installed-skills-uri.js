'use strict';

/**
 * Where the installed skills are found (ADR 0034): every skill a client
 * installs, the usage skill included, is a directory under this URI. In a
 * module of its own: mcp-installed-skills.js reads the usage skill, which
 * reads it too.
 */
const BASE_URI = 'skill://lepatron/';

module.exports = { BASE_URI };
