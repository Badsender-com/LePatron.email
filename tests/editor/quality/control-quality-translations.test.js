'use strict';

// Every string the blocking modals of the quality control and the quality
// drawer show goes through the editor's dictionaries. The other tests
// translate by identity, so a key missing from public/lang fails nowhere but
// here: the user would read "quality-action-close" on a button.

const fs = require('fs');
const path = require('path');

const fr = require('../../../public/lang/badsender-fr.js');
const en = require('../../../public/lang/badsender-en.js');

const ROOT = path.join(__dirname, '../../../packages/editor/src/js');

const SOURCES = [
  'ext/badsender-control-quality.js',
  'vue/components/quality-drawer/quality-drawer.js',
];

// Read the keys off the sources themselves, so one added there is checked
// without being listed here. Keys computed at runtime are out of reach.
const keysOf = (file) =>
  Array.from(
    fs
      .readFileSync(path.join(ROOT, file), 'utf8')
      .matchAll(/\bt\(\s*'((?:[^'\\]|\\.)+)'/g),
    (match) => match[1].replace(/\\(.)/g, '$1')
  );

describe.each(SOURCES)('the keys of %s', (file) => {
  const keys = keysOf(file);

  it('are found', () => {
    expect(keys.length).toBeGreaterThan(0);
  });

  it.each([
    ['French', fr],
    ['English', en],
  ])('are all in the %s dictionary', (_name, strings) => {
    expect(keys.filter((key) => !(key in strings))).toEqual([]);
  });
});
