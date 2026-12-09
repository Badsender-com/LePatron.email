'use strict';

// What the forms of the person's confirmation share (ADR 0035): a text the
// assistant wrote is shown as its own, on one line and bounded, with the
// colon of the account's language.

const {
  byAssistant,
  flat,
  said,
  MAX_QUOTED_LENGTH,
} = require('../../../packages/server/mcp/mcp-form-words.js');

describe('the words of the forms', () => {
  it("frames a text of the assistant as its own, on one line, in the account's language", () => {
    expect(byAssistant('fr', 'Pourquoi', 'Une ligne\n\n  puis une autre')).toBe(
      "Pourquoi\nÉcrit par l'assistant\u00a0: «\u00a0Une ligne puis une autre\u00a0»"
    );
    expect(byAssistant('en', 'Why', 'One line\nthen another')).toBe(
      'Why\nWritten by the assistant: "One line then another"'
    );
  });

  it('cuts a text of the assistant past its bound', () => {
    const shown = flat('a'.repeat(MAX_QUOTED_LENGTH + 50));

    expect(shown).toHaveLength(MAX_QUOTED_LENGTH);
    expect(shown.endsWith('…')).toBe(true);
  });

  it('puts the colon of the language', () => {
    expect(said('fr', 'Cas de test', '3.')).toBe('Cas de test\u00a0: 3.');
    expect(said('en', 'Test cases', '3.')).toBe('Test cases: 3.');
  });
});
