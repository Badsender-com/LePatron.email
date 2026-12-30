'use strict';

const {
  EMAIL_READING_LIMITS: LIMITS,
  fitEmailReading,
} = require('../../../packages/shared/text-generation/email-reading-limits.js');
const {
  emailReadingSchema,
} = require('../../../packages/server/ai-skill/schemas/mailbox-summary.js');

const text = (length) => ({
  role: 'text',
  area: 'body',
  read: true,
  text: 'a'.repeat(length),
});
const image = (length) => ({
  role: 'image',
  area: 'body',
  read: false,
  alt: 'b'.repeat(length),
});
const accepted = (reading) => emailReadingSchema.safeParse(reading).success;

describe('the email reading cut to what a request holds', () => {
  it('leaves an ordinary email as it is', () => {
    const reading = { subject: 'Objet', blocks: [text(100), image(20)] };
    expect(fitEmailReading(reading)).toEqual({ reading, isCut: false });
  });

  it.each([
    ['a text too long', { blocks: [text(LIMITS.maxTextLength + 1)] }],
    [
      'an alternative text too long',
      { blocks: [text(10), image(LIMITS.maxAltLength + 1)] },
    ],
    [
      'a subject too long',
      { subject: 'x'.repeat(LIMITS.maxLineLength + 1), blocks: [text(10)] },
    ],
    ['too many blocks', { blocks: Array(LIMITS.maxBlocks + 1).fill(text(5)) }],
    ['too much text in all', { blocks: Array(13).fill(text(5000)) }],
    [
      'too much alternative text in all',
      { blocks: [text(10), ...Array(61).fill(image(1000))] },
    ],
  ])('cuts %s, which the server would refuse', (_label, reading) => {
    expect(accepted(reading)).toBe(false);
    const fitted = fitEmailReading(reading);
    expect(fitted.isCut).toBe(true);
    expect(accepted(fitted.reading)).toBe(true);
  });

  it('keeps the beginning of the email', () => {
    const first = { ...text(3), text: 'Bon' };
    const { reading } = fitEmailReading({
      blocks: [first, ...Array(LIMITS.maxBlocks).fill(text(5))],
    });
    expect(reading.blocks[0]).toEqual(first);
    expect(reading.blocks).toHaveLength(LIMITS.maxBlocks);
  });
});
