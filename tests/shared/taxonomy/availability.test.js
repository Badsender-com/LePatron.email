'use strict';

// The one availability rule the save, the editor's selects and the translated
// copy read (ADR-0032).

const {
  isNested,
  offeredUnder,
} = require('../../../packages/shared/taxonomy/availability.js');

describe('taxonomy availability', () => {
  it('nests a dimension only under an active parent', () => {
    const language = { name: 'language', parentName: 'market' };

    expect(isNested(language, new Set(['market', 'language']))).toBe(true);
    // Deactivated, or never declared: the values are offered everywhere.
    expect(isNested(language, new Set(['language']))).toBe(false);
    expect(isNested({ name: 'brand' }, new Set(['brand']))).toBe(false);
    expect(isNested(undefined, new Set())).toBe(false);
  });

  it('offers a value under the parent values it lists, or all of them', () => {
    expect(offeredUnder({ parentIds: ['be'] }, 'be')).toBe(true);
    expect(offeredUnder({ parentIds: ['be'] }, 'ca')).toBe(false);
    expect(offeredUnder({ _parents: ['be'] }, 'ca')).toBe(false);
    expect(offeredUnder({ parentIds: [] }, 'ca')).toBe(true);
    expect(offeredUnder({}, 'ca')).toBe(true);
  });

  it('offers nothing nested under no parent value', () => {
    expect(offeredUnder({ parentIds: [] }, null)).toBe(false);
  });

  it('offers a value everywhere when its dimension is not nested', () => {
    expect(offeredUnder({ parentIds: ['be'] }, null, { nested: false })).toBe(
      true
    );
  });
});
