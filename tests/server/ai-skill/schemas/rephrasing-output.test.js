'use strict';

const {
  getSchema,
} = require('../../../../packages/server/ai-skill/schemas/index.js');

// What the skill of the rephrasing may answer (ADR 0043).
describe('the output of the rephrasing skill', () => {
  const schema = getSchema('rephrasingOutput');
  const versions = [
    { angle: 'Direct', fields: [{ field: 'text', text: 'Bonjour' }] },
  ];
  const questions = [{ question: 'Pour qui ?' }];

  it('is versions, or questions, never both nor neither', () => {
    expect(schema.safeParse({ versions }).success).toBe(true);
    expect(schema.safeParse({ questions, versions: [] }).success).toBe(true);
    expect(schema.safeParse({ versions, questions }).success).toBe(false);
    expect(schema.safeParse({}).success).toBe(false);
  });

  it('keeps the first three questions, and cuts an angle too long', () => {
    const many = Array.from({ length: 5 }, () => questions[0]);
    expect(schema.parse({ questions: many }).questions).toHaveLength(3);
    const [long] = schema.parse({
      versions: [{ ...versions[0], angle: 'a'.repeat(500) }],
    }).versions;
    expect(long.angle).toHaveLength(200);
  });
});
