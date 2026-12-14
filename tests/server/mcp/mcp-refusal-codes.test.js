'use strict';

// The code of a refusal (ADR 0036): at the end of what the assistant reads,
// as a label, but for a refusal with no code of its own yet.

const createError = require('http-errors');
const {
  ProtocolError,
  ProtocolErrorCode,
} = require('@modelcontextprotocol/server');
const {
  failure,
  codeOfStatus,
  codeOfResult,
  codeOfThrown,
  labelled,
  READABLE_CODES,
} = require('../../../packages/server/mcp/mcp-refusal-codes.js');
const {
  refused,
} = require('../../../packages/server/mcp/mcp-service-refusals.js');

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
    [422, 'INVALID_ARGUMENTS'],
    [429, 'BUSY'],
    [418, 'UNCODED'],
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

  it('codes a refusal by the code it names before its status', () => {
    expect(codeOfStatus({ status: 400, refusalCode: 'RETEX_NOT_OPEN' })).toBe(
      'RETEX_NOT_OPEN'
    );
  });

  it("tells a service's code as a label, never in what the refusal carries", () => {
    const error = createError(400, 'This confirmation is not valid.', {
      refusalCode: 'INVALID_CONFIRMATION',
    });

    expect(textOf(refused(error))).toBe(
      'This confirmation is not valid. Code: INVALID_CONFIRMATION.'
    );
  });

  it('reads the code a refusal written elsewhere ends with', () => {
    const result = {
      isError: true,
      content: [{ type: 'text', text: 'Slow down. Code: RATE_LIMITED.' }],
    };

    expect(codeOfResult(result)).toBe('RATE_LIMITED');
    expect(textOf(labelled(result))).toBe('Slow down. Code: RATE_LIMITED.');
  });

  it.each([
    'Tool archive_all not found',
    'Tool list_retex disabled',
    'MCP error -32602: Resource not found: lepatron://nothing',
    'Prompt not found: nothing',
    'Prompt nothing disabled',
  ])('codes what the server does not offer as not found: %s', (message) => {
    expect(
      codeOfThrown(new ProtocolError(ProtocolErrorCode.InvalidParams, message))
    ).toBe('NOT_FOUND');
    expect(
      codeOfResult({
        isError: true,
        content: [{ type: 'text', text: message }],
      })
    ).toBe('NOT_FOUND');
  });

  it('codes a failure of the server apart from the refusals', () => {
    expect(
      codeOfThrown(new ProtocolError(ProtocolErrorCode.InternalError, 'Oops'))
    ).toBe('SERVER_ERROR');
  });

  it('offers the assistant every code it reads, never UNCODED', () => {
    expect(READABLE_CODES).not.toContain('UNCODED');
    expect(READABLE_CODES).toContain('SERVER_ERROR');
  });
});
