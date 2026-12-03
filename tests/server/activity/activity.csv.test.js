'use strict';

/**
 * The CSV writer of the Activity exports (#1653, ADR 0030): escaping,
 * neutralizing formulas, and streaming a list page by page without ever
 * holding it. The routes are tested apart (activity.routes.test.js), with the
 * rights; here the writer, on values and on a fake response.
 */

const { Writable } = require('stream');

const CSV = '../../../packages/server/activity/activity.csv.js';

const BOM = '﻿';

describe('a CSV cell', () => {
  let csvCell;

  beforeAll(() => {
    // Required here, not at the top: the module ships with #1653.
    ({ csvCell } = require(CSV));
  });

  it.each([
    ['plain text', 'plain text'],
    ['', ''],
    [null, ''],
    [undefined, ''],
    [12, '12'],
    [0, '0'],
    [-3, '-3'],
    [true, 'true'],
    [false, 'false'],
  ])('writes %p as %p', (value, expected) => {
    expect(csvCell(value)).toBe(expected);
  });

  it('writes a date as an ISO 8601 instant', () => {
    expect(csvCell(new Date('2026-03-01T00:30:00Z'))).toBe(
      '2026-03-01T00:30:00.000Z'
    );
  });

  it.each([
    ['a, b', '"a, b"'],
    ['say "hi"', '"say ""hi"""'],
    ['two\nlines', '"two\nlines"'],
    ['carriage\rreturn', '"carriage\rreturn"'],
  ])('quotes %p as %p', (value, expected) => {
    expect(csvCell(value)).toBe(expected);
  });

  it.each([
    ['=1+1', "'=1+1"],
    ['+33 6 12 34 56 78', "'+33 6 12 34 56 78"],
    ['-2+3', "'-2+3"],
    ['@SUM(A1:A9)', "'@SUM(A1:A9)"],
    ['\tTabbed', "'\tTabbed"],
    ['\rReturned', '"\'\rReturned"'],
    ['=HYPERLINK("http://x","y")', '"\'=HYPERLINK(""http://x"",""y"")"'],
  ])('neutralizes the formula %p as %p', (value, expected) => {
    expect(csvCell(value)).toBe(expected);
  });

  it('leaves a negative number a number: only text is neutralized', () => {
    expect(csvCell(-3)).toBe('-3');
  });

  it('does not touch a sign that is not the first character', () => {
    expect(csvCell('a=b')).toBe('a=b');
    expect(csvCell('a-b')).toBe('a-b');
  });
});

describe('a CSV line', () => {
  it('joins the cells with commas and ends with CRLF (RFC 4180)', () => {
    const { csvLine } = require(CSV);
    expect(csvLine(['a', 'b,c', null, 4])).toBe('a,"b,c",,4\r\n');
  });
});

/**
 * A response that records what is written, in the order it is written, and
 * hands the data over slowly: a consumer that is slower than the producer.
 */
function slowResponse() {
  const events = [];
  const res = new Writable({
    highWaterMark: 64,
    write(chunk, _encoding, done) {
      events.push({ type: 'chunk', text: chunk.toString('utf8') });
      setImmediate(done);
    },
  });
  res.headers = {};
  res.setHeader = (name, value) => {
    res.headers[name.toLowerCase()] = value;
  };
  res.status = jest.fn(() => res);
  res.events = events;
  res.text = () =>
    events
      .filter((event) => event.type === 'chunk')
      .map((event) => event.text)
      .join('');
  return res;
}

const finished = (res) =>
  new Promise((resolve) => {
    res.on('finish', resolve);
    res.on('close', resolve);
  });

describe('streaming a list as CSV', () => {
  let streamCsv;
  let rowsOfPages;

  beforeAll(() => {
    ({ streamCsv, rowsOfPages } = require(CSV));
  });

  const PAGE = 100;
  const BUFFERED_ROWS = 20;
  const pageOf = (n) =>
    Array.from({ length: PAGE }, (_, i) => ({ id: `r${n * PAGE + i}` }));

  /**
   * A source of `pages` full pages. It records how many rows the response had
   * received each time a page was asked for.
   */
  function source(pages, { failAt } = {}) {
    const asked = [];
    const fetchPage = jest.fn(async (cursor) => {
      const n = cursor === undefined ? 0 : Number(cursor);
      asked.push({ page: n, written: null });
      if (failAt === n) throw new Error('the database went away');
      return {
        items: pageOf(n),
        nextCursor: n + 1 < pages ? String(n + 1) : null,
      };
    });
    return { fetchPage, asked };
  }

  it('sets the headers of a download and starts with the byte order mark', async () => {
    const res = slowResponse();
    const { fetchPage } = source(1);
    await streamCsv(res, {
      filename: 'activity-test-2026-11-20.csv',
      header: ['id'],
      rows: rowsOfPages(fetchPage, (item) => [item.id]),
    });
    expect(res.headers['content-type']).toBe('text/csv; charset=utf-8');
    expect(res.headers['content-disposition']).toBe(
      'attachment; filename="activity-test-2026-11-20.csv"'
    );
    expect(res.headers['cache-control']).toBe('no-store');
    expect(res.text().startsWith(`${BOM}id\r\nr0\r\n`)).toBe(true);
  });

  it('writes every row of every page, in order', async () => {
    const res = slowResponse();
    const { fetchPage } = source(3);
    await streamCsv(res, {
      filename: 'a.csv',
      header: ['id'],
      rows: rowsOfPages(fetchPage, (item) => [item.id]),
    });
    const lines = res.text().replace(BOM, '').trimEnd().split('\r\n');
    expect(lines).toHaveLength(1 + 3 * PAGE);
    expect(lines[0]).toBe('id');
    expect(lines[1]).toBe('r0');
    expect(lines[lines.length - 1]).toBe(`r${3 * PAGE - 1}`);
  });

  it('asks for the next page with the cursor of the previous one', async () => {
    const res = slowResponse();
    const { fetchPage } = source(3);
    await streamCsv(res, {
      filename: 'a.csv',
      header: ['id'],
      rows: rowsOfPages(fetchPage, (item) => [item.id]),
    });
    expect(fetchPage.mock.calls.map(([cursor]) => cursor)).toEqual([
      undefined,
      '1',
      '2',
    ]);
  });

  it('asks for a page only when the rows of the previous one went out: it never holds the list', async () => {
    const res = slowResponse();
    const pages = 20;
    const writtenRows = () =>
      res.text().replace(BOM, '').split('\r\n').length - 2;
    const asked = [];
    const fetchPage = async (cursor) => {
      const n = cursor === undefined ? 0 : Number(cursor);
      // The rows the response had accepted when this page was asked for.
      asked.push({ page: n, written: n === 0 ? 0 : writtenRows() });
      return {
        items: pageOf(n),
        nextCursor: n + 1 < pages ? String(n + 1) : null,
      };
    };
    await streamCsv(res, {
      filename: 'a.csv',
      header: ['id'],
      rows: rowsOfPages(fetchPage, (item) => [item.id]),
    });
    expect(asked).toHaveLength(pages);
    asked.forEach(({ page, written }) => {
      // Page n was not read ahead of the output: the response had consumed the
      // rows of the pages before it, but for what its buffer holds (64 bytes,
      // a dozen rows), never a page.
      expect(written).toBeGreaterThanOrEqual(page * PAGE - BUFFERED_ROWS);
    });
    expect(writtenRows()).toBe(pages * PAGE);
  });

  it('stops reading when the client goes away', async () => {
    const res = slowResponse();
    const { fetchPage } = source(50);
    const done = streamCsv(res, {
      filename: 'a.csv',
      header: ['id'],
      rows: rowsOfPages(fetchPage, (item) => [item.id]),
    });
    // The download is cancelled after the first rows.
    await new Promise((resolve) => setTimeout(resolve, 5));
    res.destroy();
    await done;
    expect(fetchPage.mock.calls.length).toBeLessThan(50);
  });

  it('fails before the first byte when the first page cannot be read, so the route can answer an error', async () => {
    const res = slowResponse();
    const { fetchPage } = source(2, { failAt: 0 });
    await expect(
      streamCsv(res, {
        filename: 'a.csv',
        header: ['id'],
        rows: rowsOfPages(fetchPage, (item) => [item.id]),
      })
    ).rejects.toThrow('the database went away');
    expect(res.headers['content-type']).toBeUndefined();
    expect(res.text()).toBe('');
  });

  it('aborts the response when a later page fails, instead of ending a file that looks complete', async () => {
    const res = slowResponse();
    const closed = finished(res);
    const { fetchPage } = source(3, { failAt: 1 });
    await streamCsv(res, {
      filename: 'a.csv',
      header: ['id'],
      rows: rowsOfPages(fetchPage, (item) => [item.id]),
    }).catch(() => {});
    await closed;
    expect(res.destroyed).toBe(true);
    expect(res.writableFinished).toBe(false);
  });

  it('writes the cells escaped and neutralized', async () => {
    const res = slowResponse();
    await streamCsv(res, {
      filename: 'a.csv',
      header: ['name', 'note'],
      rows: rowsOfPages(
        async () => ({
          items: [{ name: '=cmd|calc', note: 'a, "b"' }],
          nextCursor: null,
        }),
        (item) => [item.name, item.note]
      ),
    });
    expect(res.text()).toBe(`${BOM}name,note\r\n'=cmd|calc,"a, ""b"""\r\n`);
  });

  it('writes a header alone for an empty list', async () => {
    const res = slowResponse();
    await streamCsv(res, {
      filename: 'a.csv',
      header: ['id'],
      rows: rowsOfPages(
        async () => ({ items: [], nextCursor: null }),
        (item) => [item.id]
      ),
    });
    expect(res.text()).toBe(`${BOM}id\r\n`);
  });
});
