/**
 * @jest-environment jsdom
 */
'use strict';

// Epic #1717 — ADR 0033. The editor's entry-point contract, second seam: what
// the upload widget hands to `OpenEditor` and what it gets back. The canvas
// module is replaced by a stub, since Jest runs in jsdom without a canvas
// implementation: how the image looks (shadows, corners, fonts) is checked in
// the running app, not here.
//
// Written before the new editor exists, hence skipped; each block names the
// ticket that turns it on. The module is required inside `beforeAll`.

const mockCanvas = {
  setZoom: jest.fn(),
  render: jest.fn(),
  destroy: jest.fn(),
  toBlob: jest.fn(),
};

// `virtual`: the module does not exist until #1719 ships it
jest.mock(
  '../../../packages/editor/src/js/image-editor/canvas',
  () => ({ createCanvas: jest.fn(() => mockCanvas) }),
  { virtual: true }
);

const ENTRY = '../../../packages/editor/src/js/bindings/image-editor';

const MESSAGES = {
  editor_title: 'Retoucher l’image',
  upload: 'Enregistrer comme nouveau fichier',
  cancel: 'Annuler',
  editor_zoomin: 'Zoom avant',
  editor_zoomout: 'Zoom arrière',
  editor_close: 'Fermer',
  editor_undo: 'Annuler la dernière action',
  editor_redo: 'Rétablir',
  editor_tools: 'Outils',
  editor_tool_transform: 'Transformer',
  rotate_left: 'Pivoter à gauche',
  rotate_right: 'Pivoter à droite',
  horizontal_mirror: 'Miroir horizontal',
  vertical_mirror: 'Miroir vertical',
  reset_editor: 'Réinitialiser',
  editor_discard_title: 'Abandonner les modifications ?',
  editor_discard: 'Abandonner',
  editor_keep: 'Continuer à modifier',
};

const flush = () => new Promise((resolve) => setTimeout(resolve, 0));
const $ = (selector) => document.querySelector(selector);
const click = (selector) => $(selector).click();

// Vue renders on the next tick: what a click reveals is read after it
const press = async (selector) => {
  click(selector);
  await flush();
};
const rotateRight = async () => {
  await press('[data-editor-tool="transform"]');
  await press('[data-editor-rotate-right]');
};

function pickedImage() {
  const image = document.createElement('img');
  image.src = 'data:image/jpeg;base64,AAAA';
  Object.defineProperty(image, 'naturalWidth', { value: 1200 });
  Object.defineProperty(image, 'naturalHeight', { value: 800 });
  return image;
}

function open() {
  const { OpenEditor } = require(ENTRY);
  const next = jest.fn();
  const abort = jest.fn();
  const data = { files: [{ name: 'photo (2).jpg', type: 'image/jpeg' }] };
  const file = { index: 0, name: 'photo (2).jpg', type: 'image/jpeg' };

  OpenEditor(next, abort, data, file, MESSAGES, null, pickedImage());
  return { next, abort, data };
}

// A test that leaves its editor open leaves the keyboard listener it put on the
// document too: emptying the body does not destroy the Vue instance. They are
// taken off after each test, or one test's Ctrl+Z would reach the editors of
// the tests before it.
let documentListeners = [];
let addListener;

beforeEach(() => {
  documentListeners = [];
  const add = document.addEventListener.bind(document);
  addListener = jest
    .spyOn(document, 'addEventListener')
    .mockImplementation((type, listener, options) => {
      documentListeners.push([type, listener, options]);
      return add(type, listener, options);
    });
  document.body.innerHTML = '';
  jest.clearAllMocks();
  mockCanvas.toBlob.mockResolvedValue(
    new Blob(['edited'], { type: 'image/jpeg' })
  );
});

afterEach(() => {
  addListener.mockRestore();
  documentListeners.forEach(([type, listener, options]) =>
    document.removeEventListener(type, listener, options)
  );
});

describe('image editor contract — save', () => {
  // Turned on by #1719 (open the new editor, zoom, save a numbered copy)
  it('replaces the file in the upload queue by the edited one, then continues', async () => {
    const { next, abort, data } = open();

    click('[data-editor-save]');
    await flush();

    const saved = data.files[0];
    expect(saved).toBeInstanceOf(File);
    expect(saved.name).toBe('photo (2).jpg');
    expect(saved.type).toBe('image/jpeg');
    expect(next).toHaveBeenCalledTimes(1);
    expect(abort).not.toHaveBeenCalled();
  });

  it('names the save button as the caller asked, so an existing image says it saves a new file', () => {
    open();

    expect($('[data-editor-save]').textContent.trim()).toBe(
      'Enregistrer comme nouveau fichier'
    );
  });

  it('removes the editor from the page once it has saved', async () => {
    open();

    click('[data-editor-save]');
    await flush();

    expect($('[role="dialog"]')).toBeNull();
  });
});

describe('image editor contract — close', () => {
  // Turned on by #1719 (open the new editor, zoom, save a numbered copy)
  it('aborts at once, without asking anything, when nothing was changed', async () => {
    const { next, abort } = open();

    click('[data-editor-close]');
    await flush();

    expect(abort).toHaveBeenCalledTimes(1);
    expect(next).not.toHaveBeenCalled();
    expect($('[data-editor-discard]')).toBeNull();
  });

  it('leaves the file in the upload queue as it was received', async () => {
    const { data } = open();
    const received = data.files[0];

    click('[data-editor-close]');
    await flush();

    expect(data.files[0]).toBe(received);
  });
});

describe('image editor contract — close with changes', () => {
  // Turned on by #1720 (rotate and mirror, with undo and redo): until a tool
  // can change the image there is nothing to lose
  it('asks before closing once the image was changed', async () => {
    const { abort } = open();

    await rotateRight();
    await press('[data-editor-close]');

    expect($('[data-editor-discard]')).not.toBeNull();
    expect(abort).not.toHaveBeenCalled();
  });

  it('goes on editing when the user keeps the changes', async () => {
    const { abort } = open();

    await rotateRight();
    await press('[data-editor-close]');
    await press('[data-editor-keep]');

    expect($('[role="dialog"]')).not.toBeNull();
    expect($('[data-editor-discard]')).toBeNull();
    expect(abort).not.toHaveBeenCalled();
  });

  it('aborts when the user abandons the changes', async () => {
    const { abort, next } = open();

    await rotateRight();
    await press('[data-editor-close]');
    await press('[data-editor-discard]');

    expect(abort).toHaveBeenCalledTimes(1);
    expect(next).not.toHaveBeenCalled();
  });

  it('does not ask once every change is undone', async () => {
    const { abort } = open();

    await rotateRight();
    await press('[data-editor-undo]');
    await press('[data-editor-close]');

    expect(abort).toHaveBeenCalledTimes(1);
  });
});

describe('image editor contract — rotate, mirror and history', () => {
  // Turned on by #1720 (rotate and mirror, with undo and redo)
  const lastDrawn = () => mockCanvas.render.mock.calls.slice(-1)[0][0];

  it('draws the image as it was opened at first', () => {
    open();

    expect(lastDrawn()).toMatchObject({
      width: 1200,
      height: 800,
      rotation: 0,
      flipX: false,
      flipY: false,
    });
  });

  it('has nothing to undo or redo at first', () => {
    open();

    expect($('[data-editor-undo]').disabled).toBe(true);
    expect($('[data-editor-redo]').disabled).toBe(true);
    expect($('[data-editor-reset]').disabled).toBe(true);
  });

  it('turns the image to the right and to the left, and the canvas follows', async () => {
    open();
    await press('[data-editor-tool="transform"]');

    await press('[data-editor-rotate-right]');
    expect(lastDrawn()).toMatchObject({
      rotation: 90,
      width: 800,
      height: 1200,
    });

    await press('[data-editor-rotate-left]');
    await press('[data-editor-rotate-left]');
    expect(lastDrawn()).toMatchObject({
      rotation: 270,
      width: 800,
      height: 1200,
    });
  });

  it('mirrors the image horizontally and vertically', async () => {
    open();
    await press('[data-editor-tool="transform"]');

    await press('[data-editor-mirror-horizontal]');
    expect(lastDrawn()).toMatchObject({ flipX: true, flipY: false });

    await press('[data-editor-mirror-vertical]');
    expect(lastDrawn()).toMatchObject({ flipX: true, flipY: true });
  });

  it('undoes and redoes with the buttons', async () => {
    open();
    await rotateRight();
    expect($('[data-editor-undo]').disabled).toBe(false);

    await press('[data-editor-undo]');
    expect(lastDrawn()).toMatchObject({
      rotation: 0,
      width: 1200,
      height: 800,
    });
    expect($('[data-editor-undo]').disabled).toBe(true);
    expect($('[data-editor-redo]').disabled).toBe(false);

    await press('[data-editor-redo]');
    expect(lastDrawn()).toMatchObject({
      rotation: 90,
      width: 800,
      height: 1200,
    });
  });

  it('undoes with Ctrl+Z and redoes with Ctrl+Shift+Z', async () => {
    open();
    await rotateRight();

    document.dispatchEvent(
      new KeyboardEvent('keydown', { key: 'z', ctrlKey: true, bubbles: true })
    );
    await flush();
    expect(lastDrawn()).toMatchObject({ rotation: 0 });

    document.dispatchEvent(
      new KeyboardEvent('keydown', {
        key: 'Z',
        ctrlKey: true,
        shiftKey: true,
        bubbles: true,
      })
    );
    await flush();
    expect(lastDrawn()).toMatchObject({ rotation: 90 });
  });

  it('resets to the image as opened, and the reset can be undone', async () => {
    open();
    await rotateRight();

    await press('[data-editor-reset]');
    expect(lastDrawn()).toMatchObject({ rotation: 0, width: 1200 });

    await press('[data-editor-undo]');
    expect(lastDrawn()).toMatchObject({ rotation: 90, width: 800 });
  });

  it('saves the image as it is drawn: rotated, with the size it has now', async () => {
    const { data } = open();
    await rotateRight();

    await press('[data-editor-save]');

    expect(mockCanvas.toBlob).toHaveBeenCalledWith(
      expect.objectContaining({
        width: 800,
        height: 1200,
        rotation: 90,
        mimeType: 'image/jpeg',
      })
    );
    expect(data.files[0]).toBeInstanceOf(File);
  });

  it('stops listening to the keyboard once the editor is closed', async () => {
    open();
    await press('[data-editor-close]');
    mockCanvas.render.mockClear();

    document.dispatchEvent(
      new KeyboardEvent('keydown', { key: 'z', ctrlKey: true, bubbles: true })
    );
    await flush();

    expect(mockCanvas.render).not.toHaveBeenCalled();
  });
});

describe('image editor contract — zoom', () => {
  // Turned on by #1719 (open the new editor, zoom, save a numbered copy)
  const percent = () => parseInt($('[data-editor-zoom-value]').textContent, 10);

  it('opens at 100 %', () => {
    open();

    expect(percent()).toBe(100);
  });

  it('zooms in and out, and the canvas follows', async () => {
    open();

    // Vue renders on the next tick, so the page is read after it
    click('[data-editor-zoom-in]');
    await flush();
    expect(percent()).toBeGreaterThan(100);
    expect(mockCanvas.setZoom).toHaveBeenLastCalledWith(percent() / 100);

    click('[data-editor-zoom-out]');
    await flush();
    expect(percent()).toBe(100);
    expect(mockCanvas.setZoom).toHaveBeenLastCalledWith(1);
  });
});

describe.skip('image editor contract — dialog', () => {
  // Turned on by #1733 (usable with a keyboard and a screen reader)
  const focusable = () =>
    Array.from(
      $('[role="dialog"]').querySelectorAll('button, input, select, [tabindex]')
    ).filter((element) => !element.disabled && element.tabIndex >= 0);

  it('is announced as a modal dialog with a name', () => {
    open();

    const dialog = $('[role="dialog"]');
    expect(dialog.getAttribute('aria-modal')).toBe('true');
    expect(dialog.getAttribute('aria-label') || dialog.textContent).toContain(
      'Retoucher l’image'
    );
  });

  it('gives every control an accessible name', () => {
    open();

    const unnamed = Array.from($('[role="dialog"]').querySelectorAll('button'))
      .filter(
        (button) =>
          !button.getAttribute('aria-label') && !button.textContent.trim()
      )
      .map((button) => button.outerHTML);

    expect(unnamed).toEqual([]);
  });

  it('keeps the focus inside: tabbing past the last control goes back to the first', () => {
    open();
    const controls = focusable();
    controls[controls.length - 1].focus();

    document.dispatchEvent(
      new KeyboardEvent('keydown', { key: 'Tab', bubbles: true })
    );

    expect(document.activeElement).toBe(controls[0]);
  });

  it('closes on Escape, as the close button does', async () => {
    const { abort } = open();

    document.dispatchEvent(
      new KeyboardEvent('keydown', { key: 'Escape', bubbles: true })
    );
    await flush();

    expect(abort).toHaveBeenCalledTimes(1);
  });

  it('gives the focus back to what opened it once closed', async () => {
    const opener = document.createElement('button');
    document.body.appendChild(opener);
    opener.focus();
    open();

    click('[data-editor-close]');
    await flush();

    expect(document.activeElement).toBe(opener);
  });
});
