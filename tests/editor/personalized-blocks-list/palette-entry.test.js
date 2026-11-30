'use strict';

// What a saved block becomes in the palette, from the entry the library
// returns. It is the object a click or a drag inserts as it is, so it is where
// insertion is decided. What every saved block becomes in the palette (its id,
// its `blockInformation`) is palette-block.test.js's; this file checks what
// insertion adds for a composed block.

const {
  generate,
  GENERATOR_VERSION,
} = require('../../../packages/shared/block-builder/generate.js');
const {
  parseState,
} = require('../../../packages/shared/block-builder/state.js');
const {
  paletteEntryOf,
} = require('../../../packages/editor/src/js/vue/components/personalized-blocks-list/palette-entry.js');
const {
  toPaletteBlock,
} = require('../../../packages/editor/src/js/vue/components/personalized-blocks-list/palette-block.js');
const {
  rebuildComposedMarkup,
} = require('../../../packages/server/mailing/builder-block-integrity.js');

const STALE_STATE = JSON.stringify({
  v: 1,
  gen: '0.9.0',
  elements: [{ id: 'a', type: 'text', content: 'Bonjour' }],
});

const libraryItem = (content) => ({
  _id: '6af8d97d5a86a79f311eaf47',
  name: 'Essai',
  category: 'Divers',
  userDetails: { name: 'Camille' },
  content,
});

const COMPOSED = libraryItem({
  type: 'blockBuilderBlock',
  id: 'ko_blockBuilderBlock_3',
  builderState: STALE_STATE,
  builderHtml: '<p>what an earlier generator wrote</p>',
});

const TEMPLATE_BLOCK = libraryItem({
  type: 'heroBlock',
  id: 'ko_heroBlock_1',
  title: 'Titre',
});

describe('inserting a saved composed block', () => {
  it('inserts the rendering of the current generator', () => {
    const entry = paletteEntryOf(COMPOSED);

    expect(entry.builderHtml).toBe(generate(parseState(STALE_STATE)));
  });

  it('inserts a composition that states the current generator', () => {
    const entry = paletteEntryOf(COMPOSED);

    expect(JSON.parse(entry.builderState).gen).toBe(GENERATOR_VERSION);
  });

  it('leaves a saved template block exactly as stored', () => {
    const entry = paletteEntryOf(TEMPLATE_BLOCK);

    expect(entry).toMatchObject({ type: 'heroBlock', title: 'Titre' });
  });

  // The first save stores it in the email with the block: nothing about the
  // entry's author beyond the name the palette prints.
  it('keeps nothing else about the entry or its author', () => {
    const item = {
      ...TEMPLATE_BLOCK,
      _group: 'g',
      userDetails: {
        name: 'Camille',
        email: 'camille@example.test',
        role: 'x',
      },
    };

    expect(paletteEntryOf(item).blockInformation).toEqual({
      _id: TEMPLATE_BLOCK._id,
      name: 'Essai',
      category: 'Divers',
      userDetails: { name: 'Camille' },
    });
  });

  it('names an entry whose author is gone after the admin', () => {
    const { userDetails: _author, ...orphan } = TEMPLATE_BLOCK;

    expect(paletteEntryOf(orphan).blockInformation.userDetails).toEqual({
      name: 'admin',
    });
  });
});

describe('a saved composed block the refresh cannot handle', () => {
  const FAILING_STATE = JSON.stringify({ v: 1, elements: [] });

  // A fresh palette-entry module whose refresh throws on one entry only.
  const paletteEntryWithFailingRefresh = () => {
    let isolated;
    jest.isolateModules(() => {
      jest.doMock('../../../packages/shared/block-builder/refresh.js', () => {
        const actual = jest.requireActual(
          '../../../packages/shared/block-builder/refresh.js'
        );
        return {
          refreshForInsertion: (pair) => {
            if (pair.builderState === FAILING_STATE) {
              throw new Error('refresh failed');
            }
            return actual.refreshForInsertion(pair);
          },
        };
      });
      isolated = require('../../../packages/editor/src/js/vue/components/personalized-blocks-list/palette-entry.js');
    });
    return isolated.paletteEntryOf;
  };

  afterEach(() => {
    jest.dontMock('../../../packages/shared/block-builder/refresh.js');
  });

  it('is offered as stored, and the other entries are still listed', () => {
    const failing = libraryItem({
      type: 'blockBuilderBlock',
      id: 'ko_blockBuilderBlock_4',
      builderState: FAILING_STATE,
      builderHtml: '<p>stored</p>',
    });
    const offer = paletteEntryWithFailingRefresh();

    const listed = [COMPOSED, failing, TEMPLATE_BLOCK].map(offer);

    expect(listed).toHaveLength(3);
    expect(listed[0].builderHtml).toBe(generate(parseState(STALE_STATE)));
    expect(listed[1]).toMatchObject({
      builderState: FAILING_STATE,
      builderHtml: '<p>stored</p>',
    });
    expect(listed[2]).toEqual(toPaletteBlock(TEMPLATE_BLOCK));
  });
});

// The contract with the server: an email holding the inserted block, saved
// for the first time, has nothing rebuilt. What the canvas shows is what is
// stored.
describe('a saved composed block inserted, then saved', () => {
  const ROWS_STATE = JSON.stringify({
    v: 2,
    gen: '0.9.0',
    rows: [
      {
        id: 'row-1',
        columns: [
          { width: 300, elements: [{ id: 'a', type: 'text', content: 'g' }] },
          { width: 300, elements: [{ id: 'b', type: 'text', content: 'd' }] },
        ],
      },
    ],
  });

  // Elements and fields this version does not know, and widths it reads
  // otherwise: the state keeps them, the markup is what it reads of them.
  const UNKNOWN_STATE = JSON.stringify({
    v: 2,
    gen: '0.9.0',
    rows: [
      {
        id: 'row-1',
        columns: [
          {
            width: 30,
            elements: [{ id: 'a', type: 'text', content: 'g', mystery: 1 }],
          },
          { width: 30, elements: [{ id: 'c', type: 'gizmo' }] },
        ],
      },
    ],
  });

  const insertedThenSaved = (builderState) => {
    const entry = paletteEntryOf(
      libraryItem({
        type: 'blockBuilderBlock',
        id: 'ko_blockBuilderBlock_3',
        builderState,
        builderHtml: '<p>what an earlier generator wrote</p>',
      })
    );
    return rebuildComposedMarkup({ mainBlocks: { blocks: [entry] } }, {});
  };

  it.each([
    ['a flat composition from an earlier generator', STALE_STATE],
    ['a composition of rows from an earlier generator', ROWS_STATE],
    ['a composition holding what this version does not know', UNKNOWN_STATE],
  ])('rebuilds nothing for %s', (label, builderState) => {
    expect(insertedThenSaved(builderState)).toBe(0);
  });
});
