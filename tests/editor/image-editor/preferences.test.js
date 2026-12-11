/**
 * @jest-environment jsdom
 */
'use strict';

// What the image editor keeps from one session to the next, and when it opens by
// itself: on every upload until the user says otherwise, never on a GIF or an
// SVG, and always on a picture that is retouched on purpose.

const preferences = require('../../../packages/editor/src/js/image-editor/preferences');

beforeEach(() => window.localStorage.clear());

describe('image editor preferences — opening on upload', () => {
  it('opens on every upload to begin with', () => {
    expect(preferences.opensOnUpload()).toBe(true);
  });

  it('remembers that the user does not want it', () => {
    preferences.setOpensOnUpload(false);

    expect(preferences.opensOnUpload()).toBe(false);

    preferences.setOpensOnUpload(true);
    expect(preferences.opensOnUpload()).toBe(true);
  });

  it('keeps going when the browser will not store anything', () => {
    const blocked = jest
      .spyOn(Storage.prototype, 'getItem')
      .mockImplementation(() => {
        throw new Error('blocked');
      });
    const refused = jest
      .spyOn(Storage.prototype, 'setItem')
      .mockImplementation(() => {
        throw new Error('blocked');
      });

    expect(preferences.opensOnUpload()).toBe(true);
    expect(() => preferences.setOpensOnUpload(false)).not.toThrow();

    blocked.mockRestore();
    refused.mockRestore();
  });
});

describe('image editor preferences — whether the editor opens on a file', () => {
  it('opens on a new picture while the user has not turned it off', () => {
    expect(preferences.shouldOpenEditor({ type: 'image/png' })).toBe(true);

    preferences.setOpensOnUpload(false);
    expect(preferences.shouldOpenEditor({ type: 'image/png' })).toBe(false);
  });

  it('always opens on a picture that is being retouched, which the user asked for', () => {
    preferences.setOpensOnUpload(false);

    expect(
      preferences.shouldOpenEditor({
        type: 'image/jpeg',
        editingExistingImage: true,
      })
    ).toBe(true);
  });

  it('never opens on a GIF or an SVG, which it would flatten', () => {
    expect(preferences.shouldOpenEditor({ type: 'image/gif' })).toBe(false);
    expect(preferences.shouldOpenEditor({ type: 'image/svg+xml' })).toBe(false);
    expect(
      preferences.shouldOpenEditor({
        type: 'image/gif',
        editingExistingImage: true,
      })
    ).toBe(false);
  });
});

describe('image editor preferences — the checkbox of the gallery', () => {
  it('shows the choice made before, and keeps the one the user makes', () => {
    jest.resetModules();
    const handlers = {};
    jest.doMock('knockout', () => ({ bindingHandlers: handlers }));
    require('../../../packages/editor/src/js/bindings/image-editor-preference');
    const prefs = require('../../../packages/editor/src/js/image-editor/preferences');
    prefs.setOpensOnUpload(false);

    const box = document.createElement('input');
    box.type = 'checkbox';
    handlers.imageEditorOpensOnUpload.init(box);
    expect(box.checked).toBe(false);

    box.checked = true;
    box.dispatchEvent(new Event('change'));
    expect(prefs.opensOnUpload()).toBe(true);
  });
});
