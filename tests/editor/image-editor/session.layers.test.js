'use strict';

// Epic #1717 — ADR 0033. The model of an editing session: the layers stacked
// above the base image, and the texts among them. The tests of the image and
// shape layers stay skipped until the tickets named on them ship those.

const MODULE = '../../../packages/editor/src/js/image-editor/session';

const photo = () => ({
  width: 1200,
  height: 800,
  mimeType: 'image/jpeg',
  label: 'photo (2).jpg',
});

describe('image editor session — layers', () => {
  // Turned on by #1724 (a text over the image, and the layers panel). The
  // image and shape layers are added by #1726 and #1727, which extend it.
  let createSession;
  let session;

  beforeAll(() => {
    ({ createSession } = require(MODULE));
  });

  beforeEach(() => {
    session = createSession(photo());
  });

  it('gives a star the number of points it is asked for, from 3 to 12', () => {
    const star = session.addStar({
      x: 0,
      y: 0,
      width: 50,
      height: 50,
      color: '#ff8800',
    });
    expect(session.layer(star).points).toBe(5);

    session.setStarPoints(star, 7);
    expect(session.layer(star).points).toBe(7);
    session.undo();
    expect(session.layer(star).points).toBe(5);

    expect(() => session.setStarPoints(star, 2)).toThrow(RangeError);
    expect(() => session.setStarPoints(star, 13)).toThrow(RangeError);
    const arrow = session.addArrow({
      x: 0,
      y: 0,
      width: 50,
      height: 20,
      color: '#ff8800',
    });
    expect(() => session.setStarPoints(arrow, 6)).toThrow(RangeError);
  });

  it('starts with the base image alone and no layer', () => {
    expect(session.layerOrder()).toEqual([]);
  });

  it('puts a new layer in front of the others, bottom to top', () => {
    const first = session.addText({ text: 'Soldes', x: 40, y: 720 });
    const second = session.addText({ text: '-30 %', x: 40, y: 780 });

    expect(session.layerOrder()).toEqual([first, second]);
  });

  it('moves a layer forward and backward one step at a time', () => {
    const a = session.addText({ text: 'A', x: 0, y: 0 });
    const b = session.addText({ text: 'B', x: 0, y: 0 });
    const c = session.addText({ text: 'C', x: 0, y: 0 });

    session.moveLayer(a, 'forward');
    expect(session.layerOrder()).toEqual([b, a, c]);

    session.moveLayer(c, 'backward');
    expect(session.layerOrder()).toEqual([b, c, a]);
  });

  it('sends a layer to the very front or the very back', () => {
    const a = session.addText({ text: 'A', x: 0, y: 0 });
    const b = session.addText({ text: 'B', x: 0, y: 0 });
    const c = session.addText({ text: 'C', x: 0, y: 0 });

    session.moveLayer(a, 'front');
    expect(session.layerOrder()).toEqual([b, c, a]);

    session.moveLayer(c, 'back');
    expect(session.layerOrder()).toEqual([c, b, a]);
  });

  it('keeps a layer at the end of the stack when it is moved past it', () => {
    const a = session.addText({ text: 'A', x: 0, y: 0 });
    const b = session.addText({ text: 'B', x: 0, y: 0 });

    session.moveLayer(b, 'forward');
    session.moveLayer(a, 'backward');

    expect(session.layerOrder()).toEqual([a, b]);
  });

  it('leaves a hidden layer out of what is saved, and keeps it in the panel', () => {
    const title = session.addText({ text: 'Soldes', x: 40, y: 720 });

    session.setVisible(title, false);

    expect(session.visibleLayers()).toEqual([]);
    expect(session.layerOrder()).toEqual([title]);
  });

  it('removes a layer', () => {
    const title = session.addText({ text: 'Soldes', x: 40, y: 720 });

    session.removeLayer(title);

    expect(session.layerOrder()).toEqual([]);
  });

  it('undoes adding, moving and removing a layer', () => {
    const a = session.addText({ text: 'A', x: 0, y: 0 });
    const b = session.addText({ text: 'B', x: 0, y: 0 });

    session.moveLayer(a, 'forward');
    session.undo();
    expect(session.layerOrder()).toEqual([a, b]);

    session.removeLayer(a);
    session.undo();
    expect(session.layerOrder()).toEqual([a, b]);

    session.undo();
    session.undo();
    expect(session.layerOrder()).toEqual([]);
  });

  it('adds an image as a layer, with the size it was given', () => {
    // Turned on by #1726 (an image from a file or from the gallery)
    const logo = session.addImage({
      source: 'logo.png',
      x: 20,
      y: 20,
      width: 200,
      height: 80,
    });

    expect(session.layer(logo)).toMatchObject({
      type: 'image',
      source: 'logo.png',
      width: 200,
      height: 80,
      visible: true,
      rotation: 0,
    });
  });

  it('puts an image in front of, or behind, any other layer', () => {
    const title = session.addText({ text: 'Soldes', x: 40, y: 720 });
    const logo = session.addImage({
      source: 'logo.png',
      x: 20,
      y: 20,
      width: 200,
      height: 80,
    });
    const badge = session.addText({ text: '-30 %', x: 40, y: 780 });

    session.moveLayer(logo, 'back');
    expect(session.layerOrder()).toEqual([logo, title, badge]);

    session.moveLayer(logo, 'front');
    expect(session.layerOrder()).toEqual([title, badge, logo]);

    session.moveLayer(logo, 'backward');
    expect(session.layerOrder()).toEqual([title, logo, badge]);
  });

  it('gives an image a size by hand, and refuses one that is not a size', () => {
    const logo = session.addImage({
      source: 'logo.png',
      x: 20,
      y: 20,
      width: 200,
      height: 80,
    });

    session.setLayerBox(logo, { x: 50, y: 60, width: 300, height: 120 });

    expect(session.layer(logo)).toMatchObject({
      x: 50,
      y: 60,
      width: 300,
      height: 120,
    });
    expect(() =>
      session.addImage({ source: 'a.png', x: 0, y: 0, width: 0, height: 10 })
    ).toThrow(RangeError);
    expect(() =>
      session.addImage({ source: '', x: 0, y: 0, width: 10, height: 10 })
    ).toThrow(RangeError);
  });

  it('keeps the name of the file an image came from, to name it in the panel', () => {
    const logo = session.addImage({
      source: 'file-1',
      label: 'logo.png',
      x: 0,
      y: 0,
      width: 10,
      height: 10,
    });

    expect(session.layer(logo).label).toBe('logo.png');
  });

  it('undoes adding an image, and removes it from the panel', () => {
    const logo = session.addImage({
      source: 'logo.png',
      x: 0,
      y: 0,
      width: 10,
      height: 10,
    });

    session.removeLayer(logo);
    expect(session.layerOrder()).toEqual([]);

    session.undo();
    expect(session.layerOrder()).toEqual([logo]);
  });

  it('adds a rectangle and an ellipse as layers with a colour', () => {
    // Turned on by #1727 (a rectangle or an ellipse)
    const rectangle = session.addRectangle({
      x: 0,
      y: 0,
      width: 100,
      height: 50,
      color: '#ff8800',
    });
    const ellipse = session.addEllipse({
      x: 0,
      y: 0,
      width: 100,
      height: 50,
      color: '#0088ff',
    });

    expect(session.layer(rectangle)).toMatchObject({
      type: 'rectangle',
      color: '#ff8800',
    });
    expect(session.layer(ellipse)).toMatchObject({
      type: 'ellipse',
      color: '#0088ff',
      visible: true,
      rotation: 0,
    });
  });

  it('puts a band behind a text: it is added after it and sent to the back', () => {
    const title = session.addText({ text: 'Soldes', x: 40, y: 720 });
    const band = session.addRectangle({
      x: 0,
      y: 700,
      width: 1200,
      height: 100,
      color: '#000000',
    });
    expect(session.layerOrder()).toEqual([title, band]);

    session.moveLayer(band, 'back');

    expect(session.layerOrder()).toEqual([band, title]);
    expect(session.visibleLayers().map((layer) => layer.type)).toEqual([
      'rectangle',
      'text',
    ]);
  });

  it('keeps the opacity of the colour of a shape and of a text', () => {
    const band = session.addRectangle({
      x: 0,
      y: 0,
      width: 100,
      height: 50,
      color: 'rgba(0, 0, 0, 0.5)',
    });
    const title = session.addText({ text: 'A', x: 0, y: 0 });

    session.setTextStyle(title, { color: 'rgba(255, 0, 0, 0.25)' });

    expect(session.layer(band).color).toBe('#00000080');
    expect(session.layer(title).color).toBe('#ff000040');
  });

  it('changes the colour of a shape, and writes it as #rrggbb', () => {
    const band = session.addRectangle({
      x: 0,
      y: 0,
      width: 100,
      height: 50,
      color: '#000000',
    });

    session.setShapeColor(band, 'rgb(255, 136, 0)');

    expect(session.layer(band).color).toBe('#ff8800');
  });

  it('refuses a colour that is none, and a colour for what is not a shape', () => {
    const band = session.addRectangle({
      x: 0,
      y: 0,
      width: 100,
      height: 50,
      color: '#000000',
    });
    const title = session.addText({ text: 'A', x: 0, y: 0 });

    expect(() => session.setShapeColor(band, 'nope')).toThrow(RangeError);
    expect(() => session.setShapeColor(title, '#ff0000')).toThrow(RangeError);
    expect(() =>
      session.addEllipse({ x: 0, y: 0, width: 10, height: 10, color: 'nope' })
    ).toThrow(RangeError);
    expect(() =>
      session.addRectangle({
        x: 0,
        y: 0,
        width: 0,
        height: 10,
        color: '#000000',
      })
    ).toThrow(RangeError);
  });

  it('undoes a change of colour, and moves and resizes a shape by hand', () => {
    const band = session.addRectangle({
      x: 0,
      y: 0,
      width: 100,
      height: 50,
      color: '#000000',
    });
    session.setShapeColor(band, '#ff0000');
    session.setLayerBox(band, { x: 10, y: 20, width: 300, height: 40 });

    expect(session.layer(band)).toMatchObject({
      x: 10,
      y: 20,
      width: 300,
      height: 40,
    });
    session.undo();
    session.undo();

    expect(session.layer(band).color).toBe('#000000');
  });
});

describe('image editor session — text', () => {
  // Turned on by #1724 (a text over the image, and the layers panel)
  let createSession;
  let session;

  beforeAll(() => {
    ({ createSession } = require(MODULE));
  });

  beforeEach(() => {
    session = createSession(photo());
  });

  it('adds a text that reads as typed', () => {
    const id = session.addText({ text: 'Soldes -30 %', x: 40, y: 720 });

    expect(session.layer(id)).toMatchObject({
      type: 'text',
      text: 'Soldes -30 %',
    });
  });

  it('sets the size, colour, weight, slant and alignment of a text', () => {
    const id = session.addText({ text: 'Soldes', x: 40, y: 720 });

    session.setTextStyle(id, {
      fontSize: 48,
      color: '#ff0000',
      bold: true,
      italic: true,
      align: 'center',
    });

    expect(session.layer(id)).toMatchObject({
      fontSize: 48,
      color: '#ff0000',
      bold: true,
      italic: true,
      align: 'center',
    });
  });

  it('sets the font family of a text', () => {
    // Turned on by #1725 (about thirty fonts, hosted by the instance)
    const id = session.addText({ text: 'Soldes', x: 40, y: 720 });

    session.setTextStyle(id, { fontFamily: 'Pacifico' });

    expect(session.layer(id).fontFamily).toBe('Pacifico');
  });

  it('wraps a text in a box of the width it was given', () => {
    const id = session.addText({ text: 'Soldes', x: 40, y: 720 });

    session.setLayerBox(id, { width: 300 });

    expect(session.layer(id)).toMatchObject({ width: 300, wrap: true });
  });

  it('sets the words of a text, and refuses a style it does not know', () => {
    const id = session.addText({ text: 'Soldes', x: 40, y: 720 });

    session.setLayerText(id, 'Soldes -30 %');

    expect(session.layer(id).text).toBe('Soldes -30 %');
    expect(() => session.setTextStyle(id, { blur: 3 })).toThrow(RangeError);
    expect(() => session.setTextStyle(id, { color: 'nope' })).toThrow(
      RangeError
    );
    expect(() => session.setTextStyle(id, { fontSize: 0 })).toThrow(RangeError);
  });

  it('is no step when nothing changes', () => {
    const id = session.addText({ text: 'Soldes', x: 40, y: 720 });
    session.undo();
    session.redo();

    session.setTextStyle(id, { bold: false });

    expect(session.canRedo()).toBe(false);
    expect(session.layerOrder()).toEqual([id]);
  });

  it('moves a text without wrapping it, and wraps it when it is given a width', () => {
    const id = session.addText({ text: 'Soldes', x: 40, y: 720 });

    session.setLayerBox(id, { x: 100, y: 200 });
    expect(session.layer(id)).toMatchObject({ x: 100, y: 200, wrap: false });

    session.setLayerBox(id, { width: 300 });
    expect(session.layer(id)).toMatchObject({ x: 100, wrap: true });
  });

  it('makes the image dirty, and undoing it makes it as opened again', () => {
    session.addText({ text: 'Soldes', x: 40, y: 720 });
    expect(session.isDirty()).toBe(true);

    session.undo();

    expect(session.isDirty()).toBe(false);
  });

  it('starts as the text it takes, with no box of its own, aligned to the left and the top', () => {
    const id = session.addText({ text: 'Soldes', x: 40, y: 720 });

    expect(session.layer(id)).toMatchObject({
      width: null,
      height: null,
      wrap: false,
      align: 'left',
      verticalAlign: 'top',
    });
  });

  it('can be given a box with a width and a height, in which it is aligned', () => {
    const id = session.addText({ text: 'Soldes', x: 40, y: 720 });

    session.setLayerBox(id, { width: 300, height: 120 });
    session.setTextStyle(id, { align: 'center', verticalAlign: 'middle' });

    expect(session.layer(id)).toMatchObject({
      width: 300,
      height: 120,
      wrap: true,
      align: 'center',
      verticalAlign: 'middle',
    });
  });

  it('refuses a vertical alignment it does not have', () => {
    const id = session.addText({ text: 'Soldes', x: 40, y: 720 });

    expect(() =>
      session.setTextStyle(id, { verticalAlign: 'bottoms' })
    ).toThrow(RangeError);
    ['top', 'middle', 'bottom'].forEach((where) => {
      session.setTextStyle(id, { verticalAlign: where });
      expect(session.layer(id).verticalAlign).toBe(where);
    });
  });

  it('goes back to taking the room its words need, with no width and no height', () => {
    const id = session.addText({ text: 'Soldes', x: 40, y: 720 });
    session.setLayerBox(id, { width: 300, height: 120 });

    session.setLayerBox(id, { width: null, height: null });

    expect(session.layer(id)).toMatchObject({
      width: null,
      height: null,
      wrap: false,
    });
  });

  it('takes a box of one side only, the other staying as it is', () => {
    const id = session.addText({ text: 'Soldes', x: 40, y: 720 });

    session.setLayerBox(id, { height: 90 });

    expect(session.layer(id)).toMatchObject({ width: null, height: 90 });
  });

  it('keeps the box in proportion when the image is resized', () => {
    const id = session.addText({ text: 'Soldes', x: 100, y: 100 });
    session.setLayerBox(id, { width: 400, height: 200 });

    session.resize({ width: 600 });

    expect(session.layer(id)).toMatchObject({ width: 200, height: 100 });
  });

  it('keeps the shadow of a text, and undoes a change of its box', () => {
    const id = session.addText({ text: 'Soldes', x: 40, y: 720 });
    session.setShadow(id, {
      color: '#000000',
      offsetX: 2,
      offsetY: 2,
      blur: 4,
    });
    session.setLayerBox(id, { width: 300 });

    session.undo();

    expect(session.layer(id).width).toBeNull();
    expect(session.layer(id).shadow).toMatchObject({ blur: 4 });
  });

  it('undoes a change of style', () => {
    const id = session.addText({ text: 'Soldes', x: 40, y: 720 });
    session.setTextStyle(id, { color: '#ff0000' });

    session.undo();

    expect(session.layer(id).color).not.toBe('#ff0000');
  });
});

describe('image editor session — a text follows the image', () => {
  let createSession;
  let session;

  beforeAll(() => {
    ({ createSession } = require(MODULE));
  });

  beforeEach(() => {
    session = createSession(photo());
  });

  it('keeps its place in proportion when the image is resized', () => {
    const id = session.addText({ text: 'Soldes', x: 100, y: 50, width: 400 });

    session.resize({ width: 600 });

    expect(session.layer(id)).toMatchObject({ x: 50, y: 25, width: 200 });
    expect(session.layer(id).fontSize).toBe(24);
  });

  it('is moved with the image when it is cropped', () => {
    const id = session.addText({ text: 'Soldes', x: 300, y: 250 });

    session.startCrop({ ratio: 'free' });
    session.setCropRect({ x: 200, y: 100, width: 800, height: 600 });
    session.applyCrop();

    expect(session.layer(id)).toMatchObject({ x: 100, y: 150 });
  });

  it('goes where its middle goes when the image is turned, and turns with it', () => {
    // 1200 x 800 turned to the right is 800 x 1200. A box of 100 x 100 at
    // (50, 50) has its middle at (100, 100), which goes to (700, 100)
    const id = session.addText({ text: 'A', x: 50, y: 50, width: 100 });
    session.setMeasured({ [id]: { width: 100, height: 100 } });

    session.rotate(90);

    expect(session.layer(id)).toMatchObject({ x: 650, y: 50, rotation: 90 });
  });

  it('goes to the other side when the image is mirrored, and stays readable', () => {
    const id = session.addText({ text: 'A', x: 0, y: 0, width: 100 });

    session.mirror('x');

    expect(session.layer(id).x).toBe(1100);
    expect(session.layer(id).rotation).toBe(0);
  });

  it('carries an ellipse along when the image is turned, with its size kept', () => {
    const disc = session.addEllipse({
      x: 100,
      y: 100,
      width: 200,
      height: 100,
      color: '#ff0000',
    });

    session.rotate(90);

    // 1200 x 800 turned to the right is 800 x 1200: the middle (200, 150) of
    // the ellipse goes to (800 - 150, 200) = (650, 200)
    expect(session.layer(disc)).toMatchObject({
      x: 550,
      y: 150,
      width: 200,
      height: 100,
      rotation: 90,
    });
  });

  it('carries an image along in proportion, whatever it is stretched by', () => {
    const logo = session.addImage({
      source: 'logo.png',
      x: 100,
      y: 50,
      width: 200,
      height: 100,
    });

    session.resize({ width: 600 });

    expect(session.layer(logo)).toMatchObject({
      x: 50,
      y: 25,
      width: 100,
      height: 50,
    });
  });

  it('is carried back by an undo of what carried it', () => {
    const id = session.addText({ text: 'Soldes', x: 100, y: 50, width: 400 });
    session.resize({ width: 600 });

    session.undo();

    expect(session.layer(id)).toMatchObject({ x: 100, y: 50, width: 400 });
  });
});

describe('image editor session — turning a layer by hand', () => {
  // ADR 0033: every layer can be turned by any angle, on its own
  let createSession;
  let session;

  beforeAll(() => {
    ({ createSession } = require(MODULE));
  });

  beforeEach(() => {
    session = createSession(photo());
  });

  const band = () =>
    session.addRectangle({
      x: 100,
      y: 100,
      width: 400,
      height: 100,
      color: '#000000',
    });

  it('turns a layer by an angle, and writes it between 0 and 360, to a tenth of a degree', () => {
    const id = band();

    session.setLayerRotation(id, 45);
    expect(session.layer(id).rotation).toBe(45);

    session.setLayerRotation(id, 370);
    expect(session.layer(id).rotation).toBe(10);

    session.setLayerRotation(id, -30);
    expect(session.layer(id).rotation).toBe(330);

    session.setLayerRotation(id, 12.34);
    expect(session.layer(id).rotation).toBe(12.3);
  });

  it('turns about the middle of the layer: where it is does not change', () => {
    const id = band();

    session.setLayerRotation(id, 45);

    expect(session.layer(id)).toMatchObject({
      x: 100,
      y: 100,
      width: 400,
      height: 100,
    });
  });

  it('turns a text and an added image as well', () => {
    const text = session.addText({ text: 'Soldes', x: 0, y: 0 });
    const logo = session.addImage({
      source: 'logo.png',
      x: 0,
      y: 0,
      width: 100,
      height: 100,
    });

    session.setLayerRotation(text, 15);
    session.setLayerRotation(logo, 25);

    expect(session.layer(text).rotation).toBe(15);
    expect(session.layer(logo).rotation).toBe(25);
  });

  it('refuses an angle that is not a number', () => {
    const id = band();

    expect(() => session.setLayerRotation(id, NaN)).toThrow(RangeError);
    expect(() => session.setLayerRotation(id, 'a bit')).toThrow(RangeError);
    expect(() => session.setLayerRotation('nope', 10)).toThrow(RangeError);
  });

  it('is one step of the history, and no step when the angle is the same', () => {
    const id = band();
    session.setLayerRotation(id, 45);
    session.setLayerRotation(id, 45);

    session.undo();

    expect(session.layer(id).rotation).toBe(0);
  });

  it('can be given together with a place and a size, as the handles of the canvas do', () => {
    const id = band();

    session.setLayerBox(id, {
      x: 10,
      y: 20,
      width: 300,
      height: 40,
      rotation: 60,
    });

    expect(session.layer(id)).toMatchObject({
      x: 10,
      y: 20,
      width: 300,
      height: 40,
      rotation: 60,
    });
  });

  it('keeps a turned layer readable when the image is mirrored', () => {
    const text = session.addText({ text: 'Soldes', x: 0, y: 0 });
    session.setLayerRotation(text, 30);

    session.mirror('x');

    expect(session.layer(text).rotation).toBe(330);
  });

  it('is carried along by a resize without being skewed: both sides grow by the same share', () => {
    const id = band();
    session.setLayerRotation(id, 30);
    session.setLayerBox(id, { x: 100, y: 100, width: 400, height: 100 });

    session.resize({ width: 600 });

    // half the width, half the height: the band keeps its proportions, which
    // a box turned by 30° could not do if only one side were stretched
    expect(session.layer(id)).toMatchObject({ width: 200, height: 50 });
    expect(session.layer(id).rotation).toBe(30);
  });
});

describe('image editor session — what a layer can be given besides its place', () => {
  let session;
  let a;
  let b;

  beforeEach(() => {
    session = require(MODULE).createSession(photo());
    a = session.addText({ text: 'A', x: 100, y: 100 });
    b = session.addRectangle({
      x: 10,
      y: 10,
      width: 200,
      height: 100,
      color: '#ff0000',
    });
  });

  it('shows all of a layer, which is free and has no name of its own, to begin with', () => {
    expect(session.layer(a)).toMatchObject({
      opacity: 1,
      locked: false,
      name: '',
    });
    expect(session.layer(b)).toMatchObject({
      opacity: 1,
      locked: false,
      name: '',
    });
  });

  it('gives a layer an opacity from 0 to 1, and holds it there', () => {
    session.setLayerOpacity(a, 0.4);
    expect(session.layer(a).opacity).toBe(0.4);

    session.setLayerOpacity(a, 7);
    expect(session.layer(a).opacity).toBe(1);
    session.setLayerOpacity(a, -3);
    expect(session.layer(a).opacity).toBe(0);
    expect(() => session.setLayerOpacity(a, 'much')).toThrow(RangeError);
  });

  it('makes a slider dragged one step of the history, not one for each value', () => {
    session.setLayerOpacity(a, 0.9, { live: true });
    session.setLayerOpacity(a, 0.7, { live: true });
    session.setLayerOpacity(a, 0.5, { live: true });

    session.undo();

    expect(session.layer(a).opacity).toBe(1);
  });

  it('names a layer, and gives the name back with an empty one', () => {
    session.setLayerName(a, '  Titre  ');
    expect(session.layer(a).name).toBe('Titre');

    session.setLayerName(a, '');
    expect(session.layer(a).name).toBe('');
  });

  it('holds a locked layer in place: no move, no resize, no turn', () => {
    session.setLocked(b, true);

    session.setLayerBox(b, { x: 500, y: 500, width: 10, height: 10 });
    session.setLayerRotation(b, 45);

    expect(session.layer(b)).toMatchObject({
      x: 10,
      y: 10,
      width: 200,
      height: 100,
      rotation: 0,
      locked: true,
    });

    session.setLocked(b, false);
    session.setLayerBox(b, { x: 500 });
    expect(session.layer(b).x).toBe(500);
  });

  it('copies a layer in front of it, a little aside and free, as one step', () => {
    session.setLocked(b, true);
    session.setLayerName(b, 'Bandeau');

    const copy = session.duplicateLayer(b);

    expect(session.layerOrder()).toEqual([a, b, copy]);
    expect(session.layer(copy)).toMatchObject({
      type: 'rectangle',
      x: 30,
      y: 30,
      width: 200,
      height: 100,
      color: '#ff0000',
      name: 'Bandeau',
      locked: false,
    });
    expect(copy).not.toBe(b);

    session.undo();
    expect(session.layerOrder()).toEqual([a, b]);
  });

  it('puts a layer at a place of the stack, 0 being the back, and no step when it is there', () => {
    const c = session.addText({ text: 'C', x: 0, y: 0 });

    session.moveLayerTo(c, 0);
    expect(session.layerOrder()).toEqual([c, a, b]);

    session.moveLayerTo(c, 99);
    expect(session.layerOrder()).toEqual([a, b, c]);

    session.moveLayerTo(c, 2);
    session.undo();
    expect(session.layerOrder()).toEqual([c, a, b]);
  });
});

describe('image editor session — lining layers up', () => {
  let session;
  const rect = (x, y, width, height) =>
    session.addRectangle({ x, y, width, height, color: '#00ff00' });
  const at = (id) => {
    const { x, y } = session.layer(id);
    return { x, y };
  };

  beforeEach(() => {
    session = require(MODULE).createSession(photo());
  });

  it('lines layers up on the left, the right, the top and the bottom of the whole they make', () => {
    const a = rect(100, 50, 200, 100);
    const b = rect(400, 300, 100, 100);

    session.alignLayers([a, b], 'left');
    expect([at(a).x, at(b).x]).toEqual([100, 100]);

    session.alignLayers([a, b], 'right');
    // the whole ends at 300: a is 200 wide, b 100
    expect([at(a).x, at(b).x]).toEqual([100, 200]);

    session.alignLayers([a, b], 'top');
    expect([at(a).y, at(b).y]).toEqual([50, 50]);

    session.alignLayers([a, b], 'bottom');
    expect([at(a).y, at(b).y]).toEqual([50, 50]);
  });

  it('lines layers up on a centre', () => {
    const a = rect(0, 0, 100, 100);
    const b = rect(300, 300, 100, 100);

    session.alignLayers([a, b], 'center');
    expect([at(a).x, at(b).x]).toEqual([150, 150]);

    session.alignLayers([a, b], 'middle');
    expect([at(a).y, at(b).y]).toEqual([150, 150]);
  });

  it('aligns a layer alone to the image: its centre, its edges', () => {
    const a = rect(0, 0, 200, 100);

    session.alignLayers([a], 'center');
    session.alignLayers([a], 'middle');
    expect(at(a)).toEqual({ x: 500, y: 350 });

    session.alignLayers([a], 'right');
    session.alignLayers([a], 'bottom');
    expect(at(a)).toEqual({ x: 1000, y: 700 });
  });

  it('aligns what is seen of a turned layer, not its box', () => {
    const a = rect(0, 0, 200, 100);
    session.setLayerRotation(a, 90);

    // turned a quarter it is 100 wide and 200 high about its middle (100, 50),
    // so it is seen from x = 50: its box goes 50 to the left for that to be 0
    session.alignLayers([a], 'left');

    expect(at(a)).toEqual({ x: -50, y: 0 });
  });

  it('leaves a locked layer where it is, and is one step', () => {
    const a = rect(100, 0, 100, 100);
    const b = rect(300, 0, 100, 100);
    const c = rect(500, 0, 100, 100);
    session.setLocked(c, true);

    session.alignLayers([a, b, c], 'left');

    expect([at(a).x, at(b).x, at(c).x]).toEqual([100, 100, 500]);
    session.undo();
    expect([at(a).x, at(b).x, at(c).x]).toEqual([100, 300, 500]);
  });

  it('is no step when everything is already aligned', () => {
    const a = rect(100, 0, 100, 100);
    const b = rect(100, 300, 100, 100);

    session.alignLayers([a, b], 'left');
    session.undo();

    expect(session.layerOrder()).toEqual([a]);
  });

  it('refuses an edge that is none', () => {
    const a = rect(0, 0, 10, 10);
    expect(() => session.alignLayers([a], 'diagonal')).toThrow(RangeError);
  });

  it('spreads three layers so that the gaps between them are the same', () => {
    const a = rect(0, 0, 100, 100);
    const b = rect(150, 0, 100, 100);
    const c = rect(700, 0, 100, 100);

    session.distributeLayers([a, b, c], 'horizontal');

    // 800 wide in all, 300 of it layers: two gaps of 250
    expect([at(a).x, at(b).x, at(c).x]).toEqual([0, 350, 700]);
  });

  it('spreads along the vertical, whatever the order they were picked in', () => {
    const a = rect(0, 0, 100, 100);
    const b = rect(0, 500, 100, 100);
    const c = rect(0, 100, 100, 100);

    session.distributeLayers([b, a, c], 'vertical');

    expect([at(a).y, at(c).y, at(b).y]).toEqual([0, 250, 500]);
  });

  it('spreads nothing with fewer than three', () => {
    const a = rect(0, 0, 100, 100);
    const b = rect(500, 0, 100, 100);

    session.distributeLayers([a, b], 'horizontal');

    expect([at(a).x, at(b).x]).toEqual([0, 500]);
  });

  it('moves several layers by the same distance, a run of nudges being one step', () => {
    const a = rect(0, 0, 100, 100);
    const b = rect(300, 0, 100, 100);

    session.moveLayersBy([a, b], 1, 0, { live: true });
    session.moveLayersBy([a, b], 1, 0, { live: true });

    expect([at(a).x, at(b).x]).toEqual([2, 302]);
    session.undo();
    expect([at(a).x, at(b).x]).toEqual([0, 300]);
  });
});

describe('image editor session — outline, line height, spacing and underline', () => {
  let session;
  let text;
  let shape;

  beforeEach(() => {
    session = require(MODULE).createSession(photo());
    text = session.addText({ text: 'A\nB', x: 0, y: 0 });
    shape = session.addRectangle({
      x: 0,
      y: 0,
      width: 100,
      height: 50,
      color: '#ff0000',
    });
  });

  it('starts a text with the line height of 1.2, no spacing, no underline, no outline', () => {
    expect(session.layer(text)).toMatchObject({
      lineHeight: 1.2,
      letterSpacing: 0,
      underline: false,
      stroke: null,
    });
    expect(session.layer(shape).stroke).toBeNull();
  });

  it('sets the line height and the spacing within what a text can bear', () => {
    session.setTextStyle(text, { lineHeight: 1.55, letterSpacing: 2.5 });
    expect(session.layer(text)).toMatchObject({
      lineHeight: 1.55,
      letterSpacing: 2.5,
    });

    session.setTextStyle(text, { lineHeight: 9, letterSpacing: -50 });
    expect(session.layer(text)).toMatchObject({
      lineHeight: 3,
      letterSpacing: -10,
    });

    expect(() => session.setTextStyle(text, { lineHeight: 'tall' })).toThrow(
      RangeError
    );
  });

  it('underlines a text and takes it away', () => {
    session.setTextStyle(text, { underline: true });
    expect(session.layer(text).underline).toBe(true);
    session.setTextStyle(text, { underline: false });
    expect(session.layer(text).underline).toBe(false);
  });

  it('gives a text and a shape an outline, and takes it away with a width of 0', () => {
    session.setLayerStroke(text, { color: '#ff0000', width: 3 });
    session.setLayerStroke(shape, { color: '#00f', width: 2.26 });

    expect(session.layer(text).stroke).toEqual({ color: '#ff0000', width: 3 });
    expect(session.layer(shape).stroke).toEqual({
      color: '#0000ff',
      width: 2.3,
    });

    session.setLayerStroke(shape, { color: '#00f', width: 0 });
    session.setLayerStroke(text, null);
    expect(session.layer(shape).stroke).toBeNull();
    expect(session.layer(text).stroke).toBeNull();
  });

  it('refuses an outline that is of no colour, or on a picture', () => {
    const picture = session.addImage({
      source: 'a.png',
      x: 0,
      y: 0,
      width: 10,
      height: 10,
    });

    expect(() =>
      session.setLayerStroke(text, { color: 'nope', width: 2 })
    ).toThrow(RangeError);
    expect(() =>
      session.setLayerStroke(picture, { color: '#000', width: 2 })
    ).toThrow(RangeError);
  });

  it('makes a text taller with a larger line height, before it is drawn', () => {
    const before = session.state().layers.length;
    session.setTextStyle(text, { lineHeight: 2 });
    const box = require('../../../packages/editor/src/js/image-editor/layers').boxOf(
      session.layer(text)
    );

    expect(before).toBe(2);
    expect(box.height).toBe(2 * 48 * 2);
  });
});
