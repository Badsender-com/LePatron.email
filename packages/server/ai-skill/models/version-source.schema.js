'use strict';

const { Schema } = require('mongoose');
const {
  MAX_SOURCES,
  MAX_SOURCE_TEXT_LENGTH,
  MAX_SOURCE_DATE_LENGTH,
  isWebLink,
  isOneLine,
} = require('./version-source.rules.js');

// A title or an author: one line, bounded.
const oneLineText = {
  type: String,
  trim: true,
  maxlength: MAX_SOURCE_TEXT_LENGTH,
  validate: {
    validator: (text) => text == null || isOneLine(text),
    message: 'A source is named on one line',
  },
};

/**
 * A source a version of a skill or an expertise relies on (ADR 0031, epic
 * #1662): a link, with its title, author, date and whether it is a reference.
 * Every company that reads the version reads its sources. The Markdown body
 * stays as it is: the sources are not written in it.
 */
const VersionSourceSchema = new Schema(
  {
    url: {
      type: String,
      required: true,
      trim: true,
      validate: {
        validator: isWebLink,
        message: 'A source is an http or https link',
      },
    },
    title: oneLineText,
    author: oneLineText,
    // As the source gives it: a day, a month or a year.
    date: { type: String, trim: true, maxlength: MAX_SOURCE_DATE_LENGTH },
    isReference: { type: Boolean, default: false },
  },
  { _id: false }
);

const versionSourcesField = {
  sources: {
    type: [VersionSourceSchema],
    default: [],
    validate: {
      validator: (sources) => sources.length <= MAX_SOURCES,
      message: `A version relies on ${MAX_SOURCES} sources at most`,
    },
  },
};

module.exports = { VersionSourceSchema, versionSourcesField };
