'use strict';

// Every string the blocking modals of the quality control and the components
// of the quality drawer show goes through the editor's dictionaries. The other
// tests translate by identity, so a key missing from public/lang fails nowhere
// but here: the user would read "quality-action-close" on a button.

const fs = require('fs');
const path = require('path');

const fr = require('../../../public/lang/badsender-fr.js');
const en = require('../../../public/lang/badsender-en.js');

const ROOT = path.join(__dirname, '../../../packages/editor/src/js');
const DRAWER = 'vue/components/quality-drawer';

// A quoted string, its escapes undone.
const QUOTED = "'((?:[^'\\\\]|\\\\.)+)'";
// t('key'), and t(test ? 'one' : 'other') for a singular and its plural.
const PATTERNS = [
  new RegExp(`\\bt\\(\\s*${QUOTED}`, 'g'),
  new RegExp(`\\bt\\(\\s*[^'()]+?\\?\\s*${QUOTED}\\s*:\\s*${QUOTED}`, 'g'),
];
const unescape = (key) => key.replace(/\\(.)/g, '$1');

// Read the keys off the sources themselves, so one added there is checked
// without being listed here. Keys computed at runtime are out of reach: the
// tests of each component list those.
const keysOf = (file) => {
  const source = fs.readFileSync(path.join(ROOT, file), 'utf8');
  return PATTERNS.flatMap((pattern) =>
    Array.from(source.matchAll(pattern), (match) =>
      match.slice(1).filter(Boolean).map(unescape)
    ).flat()
  );
};

// Every component of the drawer, one added there included, that writes a key
// of its own (an API module writes none).
const DRAWER_SOURCES = fs
  .readdirSync(path.join(ROOT, DRAWER))
  .filter((file) => file.endsWith('.js'))
  .map((file) => `${DRAWER}/${file}`)
  .filter((file) => keysOf(file).length > 0);

const SOURCES = ['ext/badsender-control-quality.js', ...DRAWER_SOURCES];

it('reads the keys of the components of the drawer', () => {
  expect(SOURCES).toEqual(
    expect.arrayContaining([
      'ext/badsender-control-quality.js',
      `${DRAWER}/quality-drawer.js`,
      `${DRAWER}/send-test-panel.js`,
      `${DRAWER}/recipients-field.js`,
      `${DRAWER}/share-link-panel.js`,
    ])
  );
});

describe.each(SOURCES)('the keys of %s', (file) => {
  const keys = keysOf(file);

  it.each([
    ['French', fr],
    ['English', en],
  ])('are all in the %s dictionary', (_name, strings) => {
    expect(keys.filter((key) => !(key in strings))).toEqual([]);
  });
});
