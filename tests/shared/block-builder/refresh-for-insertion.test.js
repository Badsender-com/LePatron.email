'use strict';

// A saved composed block is regenerated at insertion (ADR 0027), so the canvas
// shows from the start what the server will store. This is the shared half:
// a stored pair, brought to the current generator.
//
// The server already regenerates any composed block new to an email at its
// first save. Doing the same at insertion, with the same generator, is what
// makes that save find nothing to change.

const {
  generate,
  GENERATOR_VERSION,
} = require('../../../packages/shared/block-builder/generate.js');
const {
  serialiseState,
  parseState,
} = require('../../../packages/shared/block-builder/state.js');
const {
  refreshForInsertion,
} = require('../../../packages/shared/block-builder/refresh.js');

const text = (id, content) => ({ id, type: 'text', content });

// A composition as an earlier generator stored it: its markup is whatever that
// generator wrote, and its version says so.
const storedByAnEarlierGenerator = (shape) => {
  const serialised = JSON.parse(serialiseState(shape));
  return JSON.stringify({ ...serialised, gen: '0.9.0' });
};

const ROWS = {
  v: 2,
  block: { backgroundColor: 'transparent', paddingTop: 0, paddingBottom: 0 },
  rows: [
    {
      id: 'row-1',
      columns: [
        { width: 50, elements: [text('a', 'gauche')] },
        { width: 50, elements: [text('b', 'droite')] },
      ],
    },
  ],
};

describe('a composition refreshed for insertion', () => {
  it('regenerates the markup with the current generator', () => {
    const builderState = storedByAnEarlierGenerator(ROWS);

    const refreshed = refreshForInsertion({
      builderState,
      builderHtml: '<p>what an earlier generator wrote</p>',
    });

    expect(refreshed.builderHtml).toBe(generate(parseState(builderState)));
    expect(refreshed.builderHtml).toContain('gauche');
  });

  it('stamps the composition with the current generator', () => {
    const refreshed = refreshForInsertion({
      builderState: storedByAnEarlierGenerator(ROWS),
      builderHtml: '<p>old</p>',
    });

    expect(JSON.parse(refreshed.builderState).gen).toBe(GENERATOR_VERSION);
  });

  // The rule of #1223: a composition renders the way it was stored. Refreshing
  // brings the generator up to date, never the shape.
  it('keeps a row-shaped composition row-shaped', () => {
    const refreshed = refreshForInsertion({
      builderState: storedByAnEarlierGenerator(ROWS),
      builderHtml: '',
    });

    const stored = JSON.parse(refreshed.builderState);
    expect(Array.isArray(stored.rows)).toBe(true);
    expect(stored.elements).toBeUndefined();
  });

  it('keeps a flat composition flat', () => {
    const flat = JSON.stringify({
      v: 1,
      gen: '0.9.0',
      elements: [text('a', 'Bonjour')],
    });

    const refreshed = refreshForInsertion({
      builderState: flat,
      builderHtml: '',
    });

    const stored = JSON.parse(refreshed.builderState);
    expect(Array.isArray(stored.elements)).toBe(true);
    expect(stored.rows).toBeUndefined();
    expect(refreshed.builderHtml).toBe(generate(parseState(flat)));
  });

  // ADR 0025: what the author's editor wrote is what the next editor reads.
  // Insertion moves the markup and the generator stamp, nothing else.
  describe('keeps the stored composition as written', () => {
    const WRITTEN = {
      v: 2,
      gen: '0.9.0',
      rows: [
        {
          id: 'row-1',
          columns: [
            {
              width: 30,
              elements: [{ ...text('a', 'gauche'), mystery: 'kept' }],
            },
            {
              width: 30,
              elements: [text('b', 'droite'), { id: 'c', type: 'gizmo' }],
            },
          ],
        },
      ],
    };

    const refreshedState = (stored) =>
      JSON.parse(
        refreshForInsertion({
          builderState: JSON.stringify(stored),
          builderHtml: '<p>old</p>',
        }).builderState
      );

    it('changes nothing but the generator stamp', () => {
      expect(refreshedState(WRITTEN)).toEqual({
        ...WRITTEN,
        gen: GENERATOR_VERSION,
      });
    });

    it('keeps an element this version does not know', () => {
      const { columns } = refreshedState(WRITTEN).rows[0];

      expect(columns[1].elements).toContainEqual({ id: 'c', type: 'gizmo' });
    });

    it('keeps a field this version does not know', () => {
      const { columns } = refreshedState(WRITTEN).rows[0];

      expect(columns[0].elements[0].mystery).toBe('kept');
    });

    it('keeps widths it would read otherwise', () => {
      const { columns } = refreshedState(WRITTEN).rows[0];

      expect(columns.map((column) => column.width)).toEqual([30, 30]);
    });

    it('keeps a composition that a flat list could hold in rows', () => {
      const single = {
        v: 2,
        gen: '0.9.0',
        rows: [
          {
            id: 'row-1',
            columns: [{ width: 600, elements: [text('a', 'x')] }],
          },
        ],
      };

      expect(refreshedState(single)).toEqual({
        ...single,
        gen: GENERATOR_VERSION,
      });
    });

    it('keeps the stamp of a newer generator', () => {
      const newer = { ...WRITTEN, gen: '99.0.0' };

      expect(refreshedState(newer).gen).toBe('99.0.0');
    });

    it('stamps a composition that names no generator', () => {
      const { gen: _gen, ...unstamped } = WRITTEN;

      expect(refreshedState(unstamped).gen).toBe(GENERATOR_VERSION);
    });

    it('renders the markup from what it reads of the composition', () => {
      const builderState = JSON.stringify(WRITTEN);

      expect(
        refreshForInsertion({ builderState, builderHtml: '' }).builderHtml
      ).toBe(generate(parseState(builderState)));
    });
  });

  // Nothing to rebuild from: the pair goes in as it is, and the server judges
  // it at the save as it always has.
  it.each([
    ['an unreadable composition', '{not json'],
    ['a block that stores no composition', ''],
  ])('leaves %s as it is', (label, builderState) => {
    const pair = { builderState, builderHtml: '<p>stored</p>' };

    expect(refreshForInsertion(pair)).toEqual(pair);
  });

  // What the editor stores once every element is removed: the server rebuilds
  // it into no markup at all, whatever markup was left beside it.
  it('empties the markup of an empty composition', () => {
    const builderState = JSON.stringify({ v: 1, elements: [] });

    expect(
      refreshForInsertion({ builderState, builderHtml: '<p>left over</p>' })
    ).toEqual({ builderState, builderHtml: '' });
  });
});
