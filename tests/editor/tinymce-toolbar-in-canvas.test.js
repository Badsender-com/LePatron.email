/**
 * @jest-environment jsdom
 */
'use strict';

const {
  canvasBounds,
  toolbarShift,
  keepToolbarInCanvas,
  installToolbarInCanvas,
} = require('../../packages/editor/src/js/ext/tinymce/toolbar-in-canvas');

const rect = (left, right, top = 100) => ({
  left,
  right,
  top,
  bottom: top + 30,
});

// The canvas under the 52px top bar, from the left bar (400px) to the window's
// edge (1440px), its scrollbar 15px wide. An open panel's room is its padding.
function canvas({ roomForPanel = 0, rail = null } = {}) {
  document.body.innerHTML =
    '<div id="main-wysiwyg-area"></div><div class="panel-rail"></div>';
  const area = document.getElementById('main-wysiwyg-area');
  area.style.paddingRight = `${roomForPanel}px`;
  area.getBoundingClientRect = () => ({ left: 400, right: 1440, top: 52 });
  Object.defineProperty(area, 'clientWidth', { value: 1025 });
  document.querySelector('.panel-rail').getBoundingClientRect = () =>
    rail ? { left: rail, right: rail + 50 } : { left: 0, right: 0 };
}

function editorWithToolbar(left, right, { visible = true, top } = {}) {
  const element = document.createElement('div');
  element.getBoundingClientRect = () => rect(left, right, top);
  const panel = {
    state: { get: (key) => (key === 'visible' ? visible : undefined) },
    getEl: () => element,
    moveBy: jest.fn(),
  };
  return { theme: { panel } };
}

describe('toolbarShift', () => {
  const bounds = { top: 52, left: 400, right: 1000 };

  it('moves a toolbar under the left bar right, to start with the canvas', () => {
    expect(toolbarShift(rect(177, 966), bounds)).toEqual({ x: 223, y: 0 });
  });

  it('moves a toolbar past the right edge left, to end with it', () => {
    expect(toolbarShift(rect(700, 1200), bounds)).toEqual({ x: -200, y: 0 });
  });

  it('keeps the start of a toolbar wider than the canvas visible', () => {
    expect(toolbarShift(rect(300, 1100), bounds)).toEqual({ x: 100, y: 0 });
    expect(toolbarShift(rect(500, 1300), bounds)).toEqual({ x: -100, y: 0 });
  });

  it('moves a toolbar under the top bar down', () => {
    expect(toolbarShift(rect(500, 900, 30), bounds)).toEqual({ x: 0, y: 22 });
  });

  it('leaves a toolbar inside the canvas where it is', () => {
    expect(toolbarShift(rect(400, 1000, 52), bounds)).toEqual({ x: 0, y: 0 });
  });
});

describe('canvasBounds', () => {
  it('ends before the scrollbar, and before the rail floating over it', () => {
    canvas({ rail: 1367 });
    expect(canvasBounds()).toEqual({ top: 52, left: 400, right: 1367 });
    canvas();
    expect(canvasBounds()).toEqual({ top: 52, left: 400, right: 1425 });
  });

  it('ends where the room made for the open panel begins', () => {
    canvas({ roomForPanel: 457, rail: 1367 });
    expect(canvasBounds()).toEqual({ top: 52, left: 400, right: 968 });
  });

  it('is unknown without a canvas', () => {
    document.body.innerHTML = '';
    expect(canvasBounds()).toBeNull();
  });
});

describe('the text editor toolbar', () => {
  beforeEach(() => canvas({ roomForPanel: 457, rail: 1367 }));

  it('is moved out from under the left bar', () => {
    const editor = editorWithToolbar(177, 966);
    expect(keepToolbarInCanvas(editor)).toEqual({ x: 223, y: 0 });
    expect(editor.theme.panel.moveBy).toHaveBeenCalledWith(223, 0);
  });

  it('is moved out from under the open panel and the top bar', () => {
    const editor = editorWithToolbar(770, 1200, { top: 40 });
    expect(keepToolbarInCanvas(editor)).toEqual({ x: -232, y: 12 });
    expect(editor.theme.panel.moveBy).toHaveBeenCalledWith(-232, 12);
  });

  it('stays where it is inside the canvas', () => {
    const editor = editorWithToolbar(500, 900);
    expect(keepToolbarInCanvas(editor)).toEqual({ x: 0, y: 0 });
    expect(editor.theme.panel.moveBy).not.toHaveBeenCalled();
  });

  it('is left alone while hidden, or without a canvas', () => {
    const hidden = editorWithToolbar(177, 966, { visible: false });
    expect(keepToolbarInCanvas(hidden)).toEqual({ x: 0, y: 0 });
    document.body.innerHTML = '';
    const editor = editorWithToolbar(177, 966);
    expect(keepToolbarInCanvas(editor)).toEqual({ x: 0, y: 0 });
    expect(editor.theme.panel.moveBy).not.toHaveBeenCalled();
    expect(keepToolbarInCanvas({})).toEqual({ x: 0, y: 0 });
  });

  it('is kept in the canvas for every editor, installed once', () => {
    const handlers = [];
    const tinymce = { on: jest.fn((name, handler) => handlers.push(handler)) };
    installToolbarInCanvas(tinymce);
    installToolbarInCanvas(tinymce);
    expect(tinymce.on).toHaveBeenCalledTimes(1);
    const editor = { on: jest.fn() };
    handlers[0]({ editor });
    expect(editor.on).toHaveBeenCalledWith(
      'focus nodechange',
      expect.any(Function)
    );
  });
});
