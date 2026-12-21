'use strict';

// Epic #1717 — every string the image editor shows goes through the editor's
// dictionaries. A key with no entry does not fail anywhere: `vm.t` warns to
// the console and returns the key, so the user reads "editor-close" in the
// interface (tests/editor/gallery-translations.test.js, for the gallery).
//
// The component reads `messages.<name>`; app.js maps each name to a key of the
// dictionaries; the dictionaries hold the French and the English text. All
// three are read off the sources, so a string added to the editor is checked
// without being listed here.

const fs = require('fs');
const path = require('path');

// Two dictionaries per language: the editor's own, and Mosaico's, which holds
// the upload widget's messages the editor reuses (`generic`, for one).
const dictionary = (language) => ({
  ...require(`../../../public/lang/mosaico-${language}.json`),
  ...require(`../../../public/lang/badsender-${language}.js`),
});
const fr = dictionary('fr');
const en = dictionary('en');

const ROOT = path.join(__dirname, '../../../packages/editor/src/js');
const read = (file) => fs.readFileSync(path.join(ROOT, file), 'utf8');

const SOURCES = [
  'vue/components/image-editor/editor.js',
  'vue/components/image-editor/editor.template.js',
  'vue/components/image-editor/layer-actions.js',
  'vue/components/image-editor/layers-panel.js',
  'vue/components/image-editor/layers-panel.template.js',
  'vue/components/image-editor/text-options.template.js',
  'vue/components/image-editor/dock.template.js',
  'vue/components/image-editor/image-actions.js',
  'vue/components/image-editor/upload-preference.js',
  'vue/components/image-editor/stroke-options.js',
  'vue/components/image-editor/image-options.template.js',
  'vue/components/image-editor/shape-options.template.js',
  'vue/components/image-editor/angle-control.template.js',
  'vue/components/image-editor/background-options.template.js',
  'vue/components/image-editor/adjust-options.template.js',
  'vue/components/image-editor/shadow-options.js',
  'vue/components/image-editor/shadow-options.template.js',
  'vue/components/image-editor/layer-label.js',
  'vue/components/image-editor/corners-options.js',
  'vue/components/image-editor/corners-options.template.js',
  'vue/components/image-editor/crop-options.js',
  'vue/components/image-editor/crop-options.template.js',
  'vue/components/image-editor/gallery-picker.template.js',
  'vue/components/image-editor/transform-options.template.js',
];

const messageNames = Array.from(
  new Set(
    SOURCES.flatMap((file) =>
      Array.from(read(file).matchAll(/messages\.([a-z_]+)/g), (m) => m[1])
    )
  )
);

const appSource = read('app.js');
const dictionaryKeyOf = (name) => {
  const match = appSource.match(
    new RegExp(`\\b${name}:\\s*vm\\.t\\(\\s*'([^']+)'`)
  );
  return match && match[1];
};

describe('image editor translations', () => {
  it('reads at least the strings of its top bar', () => {
    expect(messageNames).toEqual(
      expect.arrayContaining([
        'editor_title',
        'editor_zoomin',
        'editor_zoomout',
        'editor_close',
        'upload',
      ])
    );
  });

  it.each(messageNames)('hands "%s" to the editor from app.js', (name) => {
    expect(dictionaryKeyOf(name)).toBeTruthy();
  });

  it.each(messageNames)('has "%s" in French and in English', (name) => {
    const key = dictionaryKeyOf(name);

    expect(fr[key]).toEqual(expect.any(String));
    expect(en[key]).toEqual(expect.any(String));
  });
});

// Names the markup builds (`messages['editor_font_group_' + id]`) are not found
// by reading it, so they are listed here from what builds them
describe('image editor translations — names built in the markup', () => {
  const {
    GROUPS,
  } = require('../../../packages/editor/src/js/image-editor/fonts');
  const built = [
    ...GROUPS.map((group) => `editor_font_group_${group}`),
    ...['top', 'middle', 'bottom'].map(
      (where) => `editor_text_valign_${where}`
    ),
    ...['mailing', 'template'].map((type) => `editor_gallery_${type}`),
    ...['rectangle', 'ellipse'].map((type) => `editor_shape_${type}`),
    ...['offsetX', 'offsetY', 'blur'].map((field) => `editor_shadow_${field}`),
    ...['brightness', 'contrast'].map((name) => `editor_adjust_${name}`),
    ...['topLeft', 'topRight', 'bottomRight', 'bottomLeft'].map(
      (corner) => `editor_corner_${corner}`
    ),
    ...['left', 'center', 'right'].map((align) => `editor_text_align_${align}`),
    ...[
      'crop',
      'resize',
      'transform',
      'text',
      'image',
      'shape',
      'corners',
      'shadow',
      'adjust',
      'background',
    ].map((tool) => `editor_tool_${tool}`),
  ];

  it.each(built)('has "%s" handed over, in French and in English', (name) => {
    const key = dictionaryKeyOf(name);

    expect(key).toBeTruthy();
    expect(fr[key]).toEqual(expect.any(String));
    expect(en[key]).toEqual(expect.any(String));
  });
});

describe('image editor translations — a key is written once', () => {
  // In an object literal the last of two same keys wins, without a word: the
  // text of a tool that was removed then shows in place of the new one.
  const duplicated = (source) => {
    const seen = new Set();
    const twice = new Set();
    for (const [, key] of source.matchAll(/^\s*'?([\w-]+)'?\s*:/gm)) {
      if (seen.has(key)) twice.add(key);
      seen.add(key);
    }
    return [...twice].filter((key) => key.startsWith('editor'));
  };
  const read = (file) =>
    fs.readFileSync(path.join(__dirname, '../../..', file), 'utf8');

  it.each(['public/lang/badsender-fr.js', 'public/lang/badsender-en.js'])(
    'has no editor key twice in %s',
    (file) => {
      expect(duplicated(read(file))).toEqual([]);
    }
  );

  it('hands no editor message over twice in app.js', () => {
    expect(duplicated(read('packages/editor/src/js/app.js'))).toEqual([]);
  });

  it('names the colour of a text as such', () => {
    expect(dictionary('fr')['editor-text-color']).toBe('Couleur du texte');
    expect(dictionary('en')['editor-text-color']).toBe('Text colour');
  });
});
