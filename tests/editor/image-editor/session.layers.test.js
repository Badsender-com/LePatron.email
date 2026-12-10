'use strict';

// Epic #1717 — ADR 0033. The model of an editing session: the layers stacked
// above the base image, and the texts among them. Skipped until the tickets
// named below ship the model; see session.history.test.js.

const MODULE = '../../../packages/editor/src/js/image-editor/session';

const photo = () => ({
  width: 1200,
  height: 800,
  mimeType: 'image/jpeg',
  label: 'photo (2).jpg',
});

describe.skip('image editor session — layers', () => {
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

  it('starts with the base image alone and no layer', () => {
    expect(session.layerOrder()).toEqual([]);
  });

  it('puts a new layer in front of the others, bottom to top', () => {
    const band = session.addRectangle({
      x: 0,
      y: 700,
      width: 1200,
      height: 100,
      color: '#000000',
    });
    const title = session.addText({ text: 'Soldes', x: 40, y: 720 });

    expect(session.layerOrder()).toEqual([band, title]);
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
      width: 200,
      height: 80,
    });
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
    });
  });
});

describe.skip('image editor session — text', () => {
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

  it('undoes a change of style', () => {
    const id = session.addText({ text: 'Soldes', x: 40, y: 720 });
    session.setTextStyle(id, { color: '#ff0000' });

    session.undo();

    expect(session.layer(id).color).not.toBe('#ff0000');
  });
});
