'use strict';

const { Schema } = require('mongoose');

/**
 * A source a version of a skill or an expertise relies on (ADR 0031, epic
 * #1662): a link, with its title, author, date and whether it is a reference.
 * Every company that reads the version reads its sources. The Markdown body
 * stays as it is: the sources are not written in it.
 */
const VersionSourceSchema = new Schema(
  {
    url: { type: String, required: true },
    title: { type: String },
    author: { type: String },
    // As the source gives it: a day, a month or a year.
    date: { type: String },
    isReference: { type: Boolean, default: false },
  },
  { _id: false }
);

const versionSourcesField = {
  sources: { type: [VersionSourceSchema], default: [] },
};

module.exports = { VersionSourceSchema, versionSourcesField };
