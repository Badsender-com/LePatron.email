/**
 * @jest-environment jsdom
 */
'use strict';

// The step of the upload widget that opens the image editor (`cropImage`),
// run for real: which files reach the editor, which go straight on, and what
// happens to the upload when the editor cannot open. The widget takes its
// files one after the other, so an upload left pending holds all the next ones.

const $ = require('jquery');

jest.mock('../../packages/editor/src/js/bindings/image-editor', () => ({
  OpenEditor: jest.fn(),
}));

const {
  OpenEditor,
} = require('../../packages/editor/src/js/bindings/image-editor');
const preferences = require('../../packages/editor/src/js/image-editor/preferences');

let cropImage;
// what the next picture does once it is given its source
let pictureOutcome = 'onload';

beforeAll(() => {
  // The module registers itself as a blueimp widget extension on load. Catch
  // the definition instead of standing up the real widget.
  $.blueimp = { fileupload: {} };
  $.widget = (name, base, definition) => {
    cropImage = definition.processActions.cropImage;
  };
  // jsdom never loads an image: it is told here whether it loads or fails
  global.Image = class {
    set src(value) {
      this._src = value;
      const outcome = pictureOutcome;
      setTimeout(() => this[outcome] && this[outcome](), 0);
    }

    get src() {
      return this._src;
    }
  };

  require('../../packages/editor/src/js/bindings/badsender-fileupload-extension.js');
});

beforeEach(() => {
  OpenEditor.mockReset();
  pictureOutcome = 'onload';
  preferences.setOpensOnUpload(true);
  jest.spyOn(console, 'error').mockImplementation(() => {});
});

afterEach(() => jest.restoreAllMocks());

function flush(ticks = 10) {
  let chain = Promise.resolve();
  for (let i = 0; i < ticks; i++) {
    chain = chain.then(() => new Promise((resolve) => setTimeout(resolve, 0)));
  }
  return chain;
}

// Runs the step on a file, and says how it ended: `resolved` (the upload goes
// on), `rejected` (it is given up), or `pending` (it waits for the editor)
async function upload(file, extra = {}) {
  let outcome = 'pending';
  cropImage.call({}, { files: [file], index: 0, messages: {}, ...extra }).then(
    () => {
      outcome = 'resolved';
    },
    () => {
      outcome = 'rejected';
    }
  );
  await flush();
  return outcome;
}

const file = (name, type) => new File([new Blob(['x'])], name, { type });
const png = () => file('photo.png', 'image/png');

describe('the upload widget — what reaches the image editor', () => {
  it('opens the editor on a picture, and waits for it', async () => {
    expect(await upload(png())).toBe('pending');
    expect(OpenEditor).toHaveBeenCalledTimes(1);
  });

  it.each([
    ['a GIF', 'anim.gif', 'image/gif'],
    ['an SVG', 'logo.svg', 'image/svg+xml'],
  ])('sends %s on without the editor', async (label, name, type) => {
    expect(await upload(file(name, type))).toBe('resolved');
    expect(OpenEditor).not.toHaveBeenCalled();
  });

  it('sends a picture on without the editor when the user turned it off', async () => {
    preferences.setOpensOnUpload(false);

    expect(await upload(png())).toBe('resolved');
    expect(OpenEditor).not.toHaveBeenCalled();
  });

  it('still opens the editor on a picture of the gallery being retouched', async () => {
    preferences.setOpensOnUpload(false);

    expect(await upload(png(), { editingExistingImage: true })).toBe('pending');
    const options = OpenEditor.mock.calls[0][8];
    expect(options).toEqual({ editingExisting: true });
  });
});

describe('the upload widget — when the editor cannot open', () => {
  it('gives the upload up when the picture cannot be drawn', async () => {
    pictureOutcome = 'onerror';

    expect(await upload(png())).toBe('rejected');
    expect(OpenEditor).not.toHaveBeenCalled();
  });

  it('gives the upload up when the editor fails to open', async () => {
    OpenEditor.mockImplementation(() => {
      throw new Error('no canvas');
    });

    expect(await upload(png())).toBe('rejected');
  });
});
