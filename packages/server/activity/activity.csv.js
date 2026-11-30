'use strict';

/**
 * The CSV writer of the Activity exports (#1653, ADR 0030), dependency-free.
 *
 * An export is a list read page by page through the same service function as
 * the list on screen, and written to the response row by row: the pages are
 * pulled by the writer, one at a time, only when the rows of the previous one
 * went out (and the response accepted them). Nothing here holds the list.
 *
 * Cells follow RFC 4180 (comma, double quotes, CRLF) with a UTF-8 byte order
 * mark so that Excel reads the accents. A text cell that starts with `=`, `+`,
 * `-`, `@`, a tab or a carriage return would be run as a formula by a
 * spreadsheet (names, descriptions and campaigns are typed by users): it is
 * prefixed with a quote, the OWASP mitigation for CSV injection. Numbers are
 * not text and are left alone.
 */

const logger = require('../utils/logger.js');

const BOM = '﻿';
const FORMULA_START = /^[=+\-@\t\r]/;
const NEEDS_QUOTES = /[",\r\n]/;

/** The rows a page of the service is read for at most, a whole page at a time. */
const EXPORT_PAGE_SIZE = 100;

/**
 * @param {*} value a cell: text, number, boolean, Date, or nothing
 * @returns {string} the cell, escaped and neutralized
 */
function csvCell(value) {
  if (value === null || value === undefined) return '';
  let text;
  if (value instanceof Date) {
    text = Number.isNaN(value.getTime()) ? '' : value.toISOString();
  } else {
    text = String(value);
  }
  if (typeof value === 'string' && FORMULA_START.test(text)) {
    text = `'${text}`;
  }
  return NEEDS_QUOTES.test(text) ? `"${text.replace(/"/g, '""')}"` : text;
}

/**
 * @param {Array} values the cells of a line
 * @returns {string} the line, ended by CRLF
 */
function csvLine(values) {
  return `${values.map(csvCell).join(',')}\r\n`;
}

/**
 * The rows of a list the service pages by cursor, as an async generator that
 * reads the next page only when the consumer asks for a row beyond the
 * current one.
 *
 * @param {(cursor: ?string) => Promise<{items: Array, nextCursor: ?string}>} fetchPage
 * @param {(item: Object) => Array} toRow the cells of an item
 */
async function* rowsOfPages(fetchPage, toRow) {
  let cursor;
  do {
    // eslint-disable-next-line no-await-in-loop
    const page = await fetchPage(cursor);
    for (const item of page.items) yield toRow(item);
    cursor = page.nextCursor || undefined;
  } while (cursor !== undefined);
}

/**
 * Streams a CSV to a response. The first row is read before anything is
 * written, so that a failure to read the list (a refused template, a cursor,
 * the database) is still an error answer; a failure after that aborts the
 * connection, so that the download fails instead of ending as a file that
 * looks complete. A client that goes away stops the reading.
 *
 * @param {import('express').Response} res
 * @param {Object} params
 * @param {string} params.filename the name of the file, ASCII, with no quote
 * @param {string[]} params.header the first line
 * @param {AsyncIterable<Array>|Iterable<Array>} params.rows the lines, lazily
 * @returns {Promise<void>} when the response is ended or aborted
 */
async function streamCsv(res, { filename, header, rows }) {
  const iterator = (rows[Symbol.asyncIterator] || rows[Symbol.iterator]).call(
    rows
  );
  let closed = false;
  const markClosed = () => {
    closed = true;
  };
  res.once('close', markClosed);
  let finishedNormally = false;
  let started = false;

  try {
    let step = await iterator.next();

    started = true;
    res.setHeader('Content-Type', 'text/csv; charset=utf-8');
    res.setHeader('Content-Disposition', `attachment; filename="${filename}"`);
    res.setHeader('Cache-Control', 'no-store');

    const write = async (text) => {
      if (closed) return;
      if (!res.write(text) && !closed) {
        // The client reads slower than the database answers: wait for it.
        await new Promise((resolve) => {
          const done = () => {
            res.off('drain', done);
            res.off('close', done);
            resolve();
          };
          res.once('drain', done);
          res.once('close', done);
        });
      }
    };

    await write(BOM + csvLine(header));
    for (;;) {
      if (step.done || closed) break;
      // eslint-disable-next-line no-await-in-loop
      await write(csvLine(step.value));
      if (closed) break;
      // eslint-disable-next-line no-await-in-loop
      step = await iterator.next();
    }
    finishedNormally = true;
  } catch (error) {
    if (!started) throw error;
    // Bytes are already on the wire: abort rather than end a short file.
    logger.error('activity csv export aborted', error);
    res.destroy();
    return;
  } finally {
    res.off('close', markClosed);
    if (!finishedNormally || closed) {
      // Release the generator (its page in flight) when the client left.
      await iterator.return?.();
    }
  }
  if (closed) return;
  // Resolved once the last byte left, not once it was handed over.
  await new Promise((resolve) => {
    res.once('finish', resolve);
    res.once('close', resolve);
    res.end();
  });
}

module.exports = {
  EXPORT_PAGE_SIZE,
  csvCell,
  csvLine,
  rowsOfPages,
  streamCsv,
};
