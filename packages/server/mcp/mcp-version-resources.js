'use strict';

/**
 * A resource per version of an expertise and of a skill (ADR 0031, epic
 * #1662), for a client that reads resources rather than calling `fetch`.
 * Not listed: an assistant reaches a version by its number. The rules are
 * those of `fetch` with a version (mcp-previous-versions.js).
 */

const {
  ResourceTemplate,
  ResourceNotFoundError,
} = require('@modelcontextprotocol/server');
const { withIdentity } = require('./mcp-identity.js');
const { versionByNumber } = require('./mcp-previous-versions.js');
const expertises = require('./mcp-expertises.js');
const { skillTextOf, readerOf } = require('./mcp-skill-text.js');

/**
 * The text of a version read by its number, as `fetch` and its resource
 * give it: an expertise as Markdown, a skill with what it reads. A previous
 * version asks for no retex: one reports on the version the user runs.
 */
const versionTextOf = (kind, found, group, reader = {}) =>
  kind === 'expertise'
    ? expertises.asMarkdown(found)
    : skillTextOf(found, group, false, {
        reader,
        previous: found.previous,
      });

const TEMPLATES = [
  {
    name: 'expertise-versions',
    kind: 'expertise',
    template: 'lepatron://expertises/{expertiseId}/versions/{version}',
    idOf: ({ expertiseId }) => expertiseId,
    title: 'Versions of an expertise',
  },
  {
    name: 'skill-versions',
    kind: 'skill',
    template: 'lepatron://skills/{skillId}/versions/{version}',
    idOf: ({ skillId }) => skillId,
    title: 'Versions of a skill',
  },
];

function registerVersionResources(server) {
  TEMPLATES.forEach(({ name, kind, template, idOf, title }) => {
    server.registerResource(
      name,
      new ResourceTemplate(template, { list: undefined }),
      {
        title,
        description:
          'One version by its number, such as 2.1. Previous versions are read only by whoever manages the platform; anyone else reads the active version alone.',
        mimeType: 'text/markdown',
      },
      withIdentity(async (identity, uri, variables) => {
        const found = await versionByNumber(
          kind,
          idOf(variables),
          variables.version,
          identity
        );
        if (!found) throw new ResourceNotFoundError(uri.href);
        return {
          contents: [
            {
              uri: uri.href,
              mimeType: 'text/markdown',
              text: await versionTextOf(
                kind,
                found,
                identity.group,
                readerOf(identity)
              ),
            },
          ],
        };
      })
    );
  });
}

module.exports = { registerVersionResources, versionTextOf };
