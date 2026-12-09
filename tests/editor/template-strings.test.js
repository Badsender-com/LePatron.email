'use strict';

// Every string the editor's templates ask for by a literal key is translated,
// in French and in English: a missing one shows its key and warns in the
// console on each render.

const fs = require('fs');
const path = require('path');

const ROOT = path.join(__dirname, '../../packages/editor/src');
// What gulpfile.js builds: the Mosaico templates, those of tmpl-badsender
// replacing them, less the two it leaves out.
const NOT_BUILT = ['tmpl/gallery-images.tmpl.html', 'tmpl/toolbox.tmpl.html'];
const TEMPLATES = ['tmpl', 'tmpl-badsender']
  .flatMap((dir) =>
    fs
      .readdirSync(path.join(ROOT, dir))
      .filter((file) => file.endsWith('.html'))
      .map((file) => `${dir}/${file}`)
  )
  .filter((file) => !NOT_BUILT.includes(file));

const STRINGS = {
  fr: {
    ...require('../../public/lang/mosaico-fr.json'),
    ...require('../../public/lang/badsender-fr.js'),
  },
  en: {
    ...require('../../public/lang/mosaico-en.json'),
    ...require('../../public/lang/badsender-en.js'),
  },
};

// The keys sit in attributes: their quotes and ampersands are escaped.
const decode = (text) =>
  text
    .replace(/&quot;/g, '"')
    .replace(/&#39;/g, "'")
    .replace(/&amp;/g, '&');

function keysOf(file) {
  const source = fs.readFileSync(path.join(ROOT, file), 'utf8');
  return Array.from(source.matchAll(/\$root\.t\('([^']+)'/g), (match) =>
    decode(match[1])
  );
}

describe('the strings of the editor templates', () => {
  it.each(TEMPLATES)('%s asks only for translated keys', (file) => {
    const missing = keysOf(file).flatMap((key) =>
      Object.keys(STRINGS)
        .filter((lang) => !(key in STRINGS[lang]))
        .map((lang) => `${lang}: ${key}`)
    );
    expect(missing).toEqual([]);
  });

  // `t('__name__', { name })` only printed the name back, through a key no
  // language has.
  it('prints a name as it is, never through a placeholder key', () => {
    const placeholders = TEMPLATES.filter((file) =>
      keysOf(file).includes('__name__')
    );
    expect(placeholders).toEqual([]);
  });
});
