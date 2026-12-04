'use strict';

// The code of a refusal (ADR 0036): at the end of what the assistant reads,
// as a label, but for a refusal with no code of its own yet.

const {
  failure,
  codeOfStatus,
  codeOfResult,
} = require('../../../packages/server/mcp/mcp-refusal-codes.js');

const textOf = (result) => result.content[0].text;

describe('the code of a refusal', () => {
  it('ends the refusal with its code, after what it carries besides', () => {
    const result = failure('NOT_FOUND', 'Not found: the skill.', { id: 'a' });

    expect(textOf(result)).toBe(
      'Not found: the skill. {"id":"a"} Code: NOT_FOUND.'
    );
    expect(codeOfResult(result)).toBe('NOT_FOUND');
  });

  it('tells no code of a refusal without one of its own, and logs it UNCODED', () => {
    const result = failure('UNCODED', 'Something went wrong.');

    expect(textOf(result)).toBe('Something went wrong.');
    expect(codeOfResult(result)).toBe('UNCODED');
  });

  it('sends the code in the text only, never as a field of the answer', () => {
    expect(JSON.parse(JSON.stringify(failure('NOT_FOUND', 'No.')))).toEqual({
      isError: true,
      content: [{ type: 'text', text: 'No. Code: NOT_FOUND.' }],
    });
  });

  it.each([
    [400, 'INVALID_ARGUMENTS'],
    [403, 'NOT_ALLOWED'],
    [404, 'NOT_FOUND'],
    [409, 'CONFLICT'],
    [422, 'UNCODED'],
  ])("codes a service's refusal of status %i as %s", (status, code) => {
    expect(codeOfStatus({ status })).toBe(code);
  });

  it('logs no code for a result that succeeds', () => {
    expect(codeOfResult({ content: [] })).toBeNull();
    expect(codeOfResult(undefined)).toBeNull();
  });

  it('logs an error result built elsewhere as UNCODED', () => {
    expect(
      codeOfResult({ isError: true, content: [{ type: 'text', text: 'Oops' }] })
    ).toBe('UNCODED');
  });
});
