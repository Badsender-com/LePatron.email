'use strict';

// The composed pairs the server's compose gate judges, and the editor counts
// when it tells the server its composed blocks are as loaded (ADR 0027). One
// function for both, so they agree on which blocks count.

const {
  judgedComposedPairsOf,
  pairKeyOf,
} = require('../../packages/shared/synthetic-block-walk.js');

const composed = (builderHtml, builderState) => ({
  type: 'blockBuilderBlock',
  builderHtml,
  builderState,
});

describe('judgedComposedPairsOf', () => {
  it('keys each composed block on its markup and its state', () => {
    const block = composed('<p>a</p>', '{"a":1}');

    expect(judgedComposedPairsOf({ mainBlocks: { blocks: [block] } })).toEqual([
      pairKeyOf(block),
    ]);
    expect(pairKeyOf(block)).toBe(JSON.stringify(['<p>a</p>', '{"a":1}']));
  });

  // It renders and exports nothing: neither a composition nor a stale block.
  it('leaves out a composed block without markup', () => {
    expect(
      judgedComposedPairsOf({
        mainBlocks: { blocks: [composed('', '{"a":1}'), composed(undefined)] },
      })
    ).toEqual([]);
  });

  it('walks every top-level container, and no other block', () => {
    const data = {
      mainBlocks: { blocks: [{ type: 'htmlCodeBlock', htmlCode: '<p>x</p>' }] },
      footerBlocks: { blocks: [composed('<p>b</p>')] },
      nested: { inner: { blocks: [composed('<p>c</p>')] } },
    };

    expect(judgedComposedPairsOf(data)).toEqual([
      JSON.stringify(['<p>b</p>', '']),
    ]);
  });

  it.each([null, undefined, 'data', 42])('reads %p as holding none', (data) => {
    expect(judgedComposedPairsOf(data)).toEqual([]);
  });
});
