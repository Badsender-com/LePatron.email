'use strict';

/**
 * What a source of a version may be (ADR 0031), defined once: the model
 * checks it on every save, and the readers of a skills export, of a
 * follow answer and of an assistant's input check the same before writing.
 */

const validator = require('validator');

// The sources a version holds, at most.
const MAX_SOURCES = 50;
// A web address, as long as a browser takes one.
const MAX_SOURCE_URL_LENGTH = 2000;
// A title or an author: one line that names the source.
const MAX_SOURCE_TEXT_LENGTH = 300;
// A date as the source gives it: a day, a month or a year.
const MAX_SOURCE_DATE_LENGTH = 30;

const WEB_PROTOCOLS = ['http', 'https'];
const LINE_BREAK = /[\r\n]/;

/** Whether a source's address is a web link: http or https, written out. */
const isWebLink = (url) =>
  typeof url === 'string' &&
  url.length <= MAX_SOURCE_URL_LENGTH &&
  validator.isURL(url, { protocols: WEB_PROTOCOLS, require_protocol: true });

/** Whether a text that names a source holds on one line. */
const isOneLine = (text) => typeof text === 'string' && !LINE_BREAK.test(text);

module.exports = {
  MAX_SOURCES,
  MAX_SOURCE_URL_LENGTH,
  MAX_SOURCE_TEXT_LENGTH,
  MAX_SOURCE_DATE_LENGTH,
  isWebLink,
  isOneLine,
};
