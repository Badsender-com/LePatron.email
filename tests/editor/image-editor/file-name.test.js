'use strict';

const {
  splitName,
  cleanBase,
  savedName,
} = require('../../../packages/editor/src/js/image-editor/file-name');

describe('the name of the saved copy', () => {
  it('splits a name from its extension', () => {
    expect(splitName('photo (2).jpg')).toEqual({
      base: 'photo (2)',
      extension: '.jpg',
    });
    expect(splitName('a.b.png')).toEqual({ base: 'a.b', extension: '.png' });
    expect(splitName('sans-extension')).toEqual({
      base: 'sans-extension',
      extension: '',
    });
  });

  it('takes out what a file name cannot hold, and the spaces at its ends', () => {
    expect(cleanBase('  a/b\\c:d*e?f  ')).toBe('abcdef');
    expect(cleanBase('fin...')).toBe('fin');
    expect(cleanBase('x'.repeat(300))).toHaveLength(100);
  });

  it('puts the typed name in front of the extension that is saved', () => {
    expect(savedName('bannière', 'photo.png')).toBe('bannière.png');
    expect(savedName('', 'photo.png')).toBe('photo.png');
    expect(savedName('///', 'photo.png')).toBe('photo.png');
  });
});
