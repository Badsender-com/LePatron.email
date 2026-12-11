'use strict';

// The rows of the layers panel, compiled with the LESS the build uses: what a
// rule does is only readable once the tokens are resolved.
const path = require('path');
const postcss = require('postcss');

const less = require(require.resolve('less', {
  paths: [path.dirname(require.resolve('gulp-less'))],
}));

const CSS_DIR = path.join(__dirname, '../../../packages/editor/src/css');
const ROW = '.image-editor__layer';
const PLACE_AND_REMOVAL = [
  '[data-editor-layer-forward]',
  '[data-editor-layer-backward]',
  '[data-editor-layer-remove]',
];

let root;

beforeAll(async () => {
  const { css } = await less.render(
    [
      '@import "style_variables.less";',
      '@import "badsender-image-editor.less";',
    ].join('\n'),
    { paths: [CSS_DIR] }
  );
  root = postcss.parse(css);
});

// the values `prop` takes in the rules written for exactly `selector`
function valuesOf(selector, prop) {
  const values = [];
  root.walkRules((rule) => {
    if (!rule.selectors.includes(selector)) return;
    rule.walkDecls(prop, (decl) => values.push(decl.value));
  });
  return values;
}

describe('a row of the layers panel', () => {
  it.each(PLACE_AND_REMOVAL)(
    'leaves its width to the name: %s is not shown',
    (button) => {
      expect(valuesOf(`${ROW} ${button}`, 'display')).toEqual(['none']);
    }
  );

  it.each(['[data-editor-layer-visible]', '[data-editor-layer-locked]'])(
    'always shows %s',
    (button) => {
      expect(valuesOf(`${ROW} ${button}`, 'display')).toEqual([]);
    }
  );
});

describe('the row of the layer that is picked', () => {
  it.each(PLACE_AND_REMOVAL)('shows %s', (button) => {
    expect(valuesOf(`${ROW}--selected ${button}`, 'display')).toEqual([
      'inline-flex',
    ]);
  });

  it('puts them on a line of their own, under the name', () => {
    expect(valuesOf(`${ROW}--selected`, 'flex-wrap')).toEqual(['wrap']);
    expect(valuesOf(`${ROW}--selected::after`, 'flex')).toEqual(['0 0 100%']);
    PLACE_AND_REMOVAL.forEach((button) => {
      expect(valuesOf(`${ROW}--selected ${button}`, 'order')).toEqual(['2']);
    });
  });
});
