'use strict';

const {
  templateTagsOf,
  MAX_BROKEN,
  MAX_VARIABLES,
} = require('../../../packages/server/mcp/mcp-template-tags.js');
const {
  PREVIEW_CACHE_MAX_ENTRY,
} = require('../../../packages/server/mailing/mailing.service.js');

// Reading a preview of the largest size the server keeps stays well under
// this, whatever it holds.
const BOUND_MS = 200;

describe('the template tags of a content', () => {
  it('reads the variables, the code and the directives', () => {
    const tags = templateTagsOf(
      '<%@ include view="header" %><p><%= recipient.firstName %></p>' +
        '<% if (vip) { %>VIP<% } %>'
    );

    expect(tags).toEqual({
      expressions: ['recipient.firstName'],
      codeBlocks: 3,
      broken: [],
    });
  });

  it('counts an expression that is not a variable as code', () => {
    const tags = templateTagsOf(
      '<%= targetData.offers[0] %> <%= a ? "x" : "y" %> <%= formatDate(d) %>'
    );

    expect(tags.expressions).toEqual(['targetData.offers[0]']);
    expect(tags.codeBlocks).toBe(2);
  });

  it('tells a tag left open when another one follows it', () => {
    const tags = templateTagsOf(
      '<p>Bonjour <%= recipient.firstName </p><p>Votre code <%= delivery.code %></p>'
    );

    expect(tags.broken).toEqual(['<%= recipient.firstName </p><p>Votre cod']);
    expect(tags.expressions).toEqual(['delivery.code']);
  });

  it('tells a tag closed by %</p> instead of %>', () => {
    const tags = templateTagsOf(
      '<p><%= recipient.firstName %</p><p><%= delivery.code %></p>'
    );

    expect(tags.broken).toHaveLength(1);
    expect(tags.broken[0]).toMatch(/^<%= recipient\.firstName %<\/p>/);
    expect(tags.expressions).toEqual(['delivery.code']);
  });

  it('tells a closing without its opening', () => {
    const tags = templateTagsOf('<p>Hello %> <%= name %></p>');

    expect(tags.broken).toEqual(['%> <%= name %></p>']);
    expect(tags.expressions).toEqual(['name']);
  });

  it('tells a mistyped opening whole', () => {
    expect(templateTagsOf('<p><;%= delivery.label %></p>').broken).toEqual([
      '<;%= delivery.label %>',
    ]);
  });

  it('reads the escaped forms of the sanitised preview', () => {
    const tags = templateTagsOf(
      '<a href="x?c=&lt;%=delivery.code%&gt;">x</a> &lt;% if (a) { %&gt;'
    );

    expect(tags.expressions).toEqual(['delivery.code']);
    expect(tags.codeBlocks).toBe(1);
    expect(tags.broken).toEqual([]);
  });

  it('tells at most MAX_BROKEN broken tags', () => {
    const many = Array.from({ length: MAX_BROKEN + 5 }, (_, i) => `%> ${i}`);

    expect(templateTagsOf(many.join('\n')).broken).toHaveLength(MAX_BROKEN);
  });

  it('names at most MAX_VARIABLES variables', () => {
    const many = Array.from(
      { length: MAX_VARIABLES + 5 },
      (_, i) => `<%= v${i} %>`
    );

    expect(templateTagsOf(many.join('')).expressions).toHaveLength(
      MAX_VARIABLES
    );
  });

  describe('in linear time', () => {
    // The server's CPU spent reading, not the time on the wall, which
    // depends on the other suites running beside it.
    const elapsed = (content) => {
      const started = process.cpuUsage();
      templateTagsOf(content);
      const { user, system } = process.cpuUsage(started);
      return (user + system) / 1000;
    };

    it.each(['&lt;%', '<%', '<;%', '%>', '<%= a'])(
      'over a preview of the largest size made of %s',
      (unit) => {
        const preview = unit.repeat(
          Math.floor(PREVIEW_CACHE_MAX_ENTRY / unit.length)
        );

        expect(elapsed(preview)).toBeLessThan(BOUND_MS);
      }
    );
  });
});
