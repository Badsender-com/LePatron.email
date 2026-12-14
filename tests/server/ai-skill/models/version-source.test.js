'use strict';

// What a source of a version may be (ADR 0031), checked by the model on every
// save: an http or https link, named on one line, each text bounded.

const mongoose = require('mongoose');
const {
  VersionSourceSchema,
  versionSourcesField,
} = require('../../../../packages/server/ai-skill/models/version-source.schema');
const {
  MAX_SOURCES,
  MAX_SOURCE_URL_LENGTH,
  MAX_SOURCE_TEXT_LENGTH,
  MAX_SOURCE_DATE_LENGTH,
} = require('../../../../packages/server/ai-skill/models/version-source.rules');

const Source =
  mongoose.models.__TestVersionSource ||
  mongoose.model('__TestVersionSource', VersionSourceSchema);
const Sourced =
  mongoose.models.__TestSourcedVersion ||
  mongoose.model(
    '__TestSourcedVersion',
    new mongoose.Schema(versionSourcesField)
  );

const STUDY = {
  url: 'https://example.test/mobile-subject-lines',
  title: 'Subject lines on mobile',
  author: 'An email research lab',
  date: '2026-06',
  isReference: true,
};
const errorsOf = (fields) =>
  Object.keys(new Source({ ...STUDY, ...fields }).validateSync()?.errors || {});
const longUrl = (length) =>
  `https://example.test/${'a'.repeat(length - 'https://example.test/'.length)}`;

describe('a source of a version', () => {
  it.each([
    ['an https link', STUDY.url],
    ['an http link', 'http://example.test/study'],
    ['a link with a query and parentheses', 'https://example.test/a_(b)?c=d'],
    ['a link at the longest', longUrl(MAX_SOURCE_URL_LENGTH)],
  ])('takes %s', (_case, url) => {
    expect(errorsOf({ url })).toEqual([]);
  });

  it.each([
    ['no link', undefined],
    ['a link of another protocol', 'ftp://example.test/study'],
    ['an address without its protocol', 'example.test/study'],
    ['a mail address', 'mailto:someone@example.test'],
    ['a text', 'not a link'],
    ['a link with a line break', 'https://example.test/a\nb'],
    ['a link too long', longUrl(MAX_SOURCE_URL_LENGTH + 1)],
  ])('refuses %s', (_case, url) => {
    expect(errorsOf({ url })).toEqual(['url']);
  });

  it.each(['title', 'author'])(
    'bounds the %s and keeps it on one line',
    (field) => {
      expect(errorsOf({ [field]: 'x'.repeat(MAX_SOURCE_TEXT_LENGTH) })).toEqual(
        []
      );
      expect(
        errorsOf({ [field]: 'x'.repeat(MAX_SOURCE_TEXT_LENGTH + 1) })
      ).toEqual([field]);
      expect(errorsOf({ [field]: 'Two\nlines' })).toEqual([field]);
    }
  );

  it('takes a date as the source gives it, bounded', () => {
    expect(errorsOf({ date: 'x'.repeat(MAX_SOURCE_DATE_LENGTH) })).toEqual([]);
    expect(errorsOf({ date: 'x'.repeat(MAX_SOURCE_DATE_LENGTH + 1) })).toEqual([
      'date',
    ]);
  });

  it('is one of a bounded list', () => {
    const sources = (count) => Array.from({ length: count }, () => STUDY);

    expect(
      new Sourced({ sources: sources(MAX_SOURCES) }).validateSync()
    ).toBeUndefined();
    expect(
      Object.keys(
        new Sourced({ sources: sources(MAX_SOURCES + 1) }).validateSync().errors
      )
    ).toEqual(['sources']);
  });
});
