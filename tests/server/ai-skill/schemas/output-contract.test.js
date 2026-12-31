'use strict';

const {
  buildOutputContract,
} = require('../../../../packages/server/ai-skill/schemas/output-contract.js');

describe('buildOutputContract', () => {
  it('derives the JSON contract block from genericTextOutput', () => {
    const block = buildOutputContract('genericTextOutput');
    expect(block).toContain('## Format de sortie (obligatoire)');
    expect(block).toContain('UNIQUEMENT avec un objet JSON valide');
    // The JSON Schema derived from the zod schema, $schema noise stripped.
    expect(block).toContain('"text"');
    expect(block).toContain('"required"');
    expect(block).toContain('"additionalProperties": false');
    expect(block).not.toContain('$schema');
    // Type fidelity: prevents models from nesting an object inside a string
    // field (seen with Mistral on the QC skill's structured report).
    expect(block).toContain('Respecte STRICTEMENT les types du schéma');
    expect(block).toContain('Ne pose jamais de question en retour');
  });

  it('leaves the questions to the field a contract has for them', () => {
    const block = buildOutputContract('rephrasingOutput');
    expect(block).not.toContain('Ne pose jamais de question en retour');
    expect(block).toContain('le champ "questions"');
    expect(block).toContain('Only when mayAsk is true');
  });

  it('returns null for an unknown or absent schemaId (no injection, no crash)', () => {
    expect(buildOutputContract('nope')).toBeNull();
    expect(buildOutputContract(null)).toBeNull();
    expect(buildOutputContract(undefined)).toBeNull();
  });
});
