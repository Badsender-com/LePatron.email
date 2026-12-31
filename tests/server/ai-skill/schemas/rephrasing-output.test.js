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

  it('reads a null as a property left out', () => {
    expect(schema.parse({ versions, questions: null }).versions).toEqual(
      versions
    );
    const asked = schema.parse({
      versions: null,
      questions: [{ ...questions[0], hint: null }],
    });
    expect(asked.questions[0].question).toBe('Pour qui ?');
    expect(schema.safeParse({ versions: null, questions: null }).success).toBe(
      false
    );
  });

  it('cuts a question too long, and refuses an empty one', () => {
    const asking = (question) => ({ questions: [{ question }] });
    const [cut] = schema.parse(asking('a'.repeat(400))).questions;
    expect(cut.question).toHaveLength(300);
    expect(schema.safeParse(asking('')).success).toBe(false);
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
