'use strict';

// Epic #1717, ticket #1725 — the fonts of the image editor are hosted by the
// instance: about thirty families, grouped by style, every file there on disk,
// and no address of a third party anywhere. How a font looks in the saved
// image is checked in the running app.

const fs = require('fs');
const path = require('path');

const fonts = require('../../../packages/editor/src/js/image-editor/fonts');

const PUBLIC = path.join(__dirname, '../../../public');
const ROOT = path.join(__dirname, '../../../packages/editor/src/js');
const read = (file) => fs.readFileSync(path.join(ROOT, file), 'utf8');

describe('image editor fonts — the catalogue', () => {
  const hosted = fonts.FAMILIES.filter((entry) => entry.faces.length);

  it('offers about thirty hosted families, in four styles', () => {
    expect(hosted.length).toBeGreaterThanOrEqual(28);
    expect(hosted.length).toBeLessThanOrEqual(32);
    expect(fonts.GROUPS).toEqual(['sans', 'serif', 'handwriting', 'display']);
    fonts.GROUPS.forEach((group) => {
      expect(fonts.familiesOf(group).length).toBeGreaterThan(3);
    });
  });

  it('puts every family in one group only, once', () => {
    const all = fonts.GROUPS.flatMap((group) => fonts.familiesOf(group));

    expect(new Set(all).size).toBe(all.length);
    expect(all).toHaveLength(fonts.FAMILIES.length);
  });

  it('keeps the font a text starts with, which every browser has', () => {
    expect(fonts.familiesOf('sans')).toContain(fonts.DEFAULT_FAMILY);
    expect(fonts.faceFor(fonts.DEFAULT_FAMILY, {})).toBeNull();
  });

  it('has the file of every face it lists, served by the instance', () => {
    hosted.forEach((entry) => {
      entry.faces.forEach((face) => {
        const { url } = fonts.faceFor(entry.family, {
          bold: face.startsWith('700'),
          italic: face.endsWith('i'),
        });
        expect(url).toMatch(/^\/fonts\/image-editor\/[a-z0-9-]+\.woff2$/);
        expect(fs.existsSync(path.join(PUBLIC, url))).toBe(true);
      });
    });
  });

  it('lists the licence of what it hosts', () => {
    const licences = fs.readFileSync(
      path.join(PUBLIC, 'fonts/image-editor/LICENSES.md'),
      'utf8'
    );

    hosted.forEach((entry) => expect(licences).toContain(entry.family));
    expect(licences).toContain('SIL Open Font License');
  });

  it('ships the text of each licence with the files, and names the one family that is not under the OFL', () => {
    const read = (name) =>
      fs.readFileSync(path.join(PUBLIC, 'fonts/image-editor', name), 'utf8');

    expect(read('OFL-1.1.txt')).toContain('SIL OPEN FONT LICENSE Version 1.1');
    expect(read('Apache-2.0.txt')).toContain('Apache License');
    expect(read('LICENSES.md')).toMatch(
      /Satisfy: .*Apache License, Version 2\.0/
    );
  });
});

describe('image editor fonts — the face a text is drawn with', () => {
  it('takes the bold and the italic of a family that has them', () => {
    expect(fonts.faceFor('Inter', { bold: true, italic: true })).toMatchObject({
      weight: 700,
      style: 'italic',
    });
    expect(
      fonts.faceFor('Inter', { bold: false, italic: true })
    ).toMatchObject({ weight: 400, style: 'italic' });
  });

  it('takes the nearest face of a family that has only one', () => {
    expect(
      fonts.faceFor('Pacifico', { bold: true, italic: true })
    ).toMatchObject({ weight: 400, style: 'normal' });
  });

  it('knows no face for a family that is not in the catalogue', () => {
    expect(
      fonts.faceFor('Comic Sans', { bold: false, italic: false })
    ).toBeNull();
  });
});

describe('image editor fonts — no third party', () => {
  it('never names a font service', () => {
    ['image-editor/fonts.js', 'image-editor/font-loader.js'].forEach((file) => {
      expect(read(file)).not.toMatch(
        /googleapis|gstatic|typekit|fonts\.com|https?:\/\//
      );
    });
  });
});
