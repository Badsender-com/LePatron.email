/**
 * @jest-environment jsdom
 */
'use strict';

// The rules of an image upload, at each place it enters (#1896), run through
// the real blueimp widget: what is sent, what is refused, what is warned about.
// Sending is stopped at `fileuploadsubmit`; the image editor is turned off.
// jsdom draws no picture: a GIF loaded on a canvas would hang here, so a GIF
// that is sent is one that was never resized.

const $ = require('jquery');
const ko = require('knockout');

jest.mock('../../packages/editor/src/js/bindings/image-editor', () => ({
  OpenEditor: jest.fn(),
}));

const preferences = require('../../packages/editor/src/js/image-editor/preferences');

const MB = 1024 * 1024;

beforeAll(() => {
  require('blueimp-file-upload/js/jquery.fileupload');
  require('blueimp-file-upload/js/jquery.fileupload-process');
  require('blueimp-file-upload/js/jquery.fileupload-image');
  require('blueimp-file-upload/js/jquery.fileupload-validate');
  require('../../packages/editor/src/js/bindings/badsender-fileupload-extension.js');
  require('../../packages/editor/src/js/bindings/fileupload.js');
  ko.bindingHandlers.fileupload.extendOptions = {
    url: { mailing: '/mailing', template: '/template' },
  };
  preferences.setOpensOnUpload(false);
});

const ENTRY_POINTS = [
  ['an empty image block', { canvasPreview: true }],
  ['an image already in a block', { canvasPreview: true, cropImage: true }],
  ['the gallery of the email', { cropImage: true }],
  ['the gallery of the template', { cropImage: true, uploadToTemplate: true }],
];

function file(name, type, size) {
  const made = new File(['x'], name, { type });
  Object.defineProperty(made, 'size', { value: size });
  return made;
}

const settle = () => new Promise((resolve) => setTimeout(resolve, 200));

async function drop(bindingOptions, ...files) {
  document.body.innerHTML =
    '<div class="uploadzone"><input type="file" multiple></div>';
  const input = document.querySelector('input');
  const sent = [];
  const onerror = jest.fn();
  const onwarning = jest.fn();
  const data = jest.fn();
  ko.bindingHandlers.fileupload.update(input, () => ({
    ...bindingOptions,
    data,
    onerror,
    onwarning,
  }));
  $(input).on('fileuploadsubmit', (event, upload) => {
    sent.push(upload.files[0]);
    return false;
  });
  files.forEach((one) => $(input).fileupload('add', { files: [one] }));
  await settle();
  return { sent, onerror, onwarning, data };
}

describe.each(ENTRY_POINTS)('an upload on %s', (label, options) => {
  it('takes a heavy GIF as it is, with a warning', async () => {
    const gif = file('anim.gif', 'image/gif', 1.3 * MB);

    const { sent, onerror, onwarning } = await drop(options, gif);

    expect(sent.map((one) => one.name)).toEqual([gif.name]);
    expect(onerror).not.toHaveBeenCalled();
    expect(onwarning).toHaveBeenCalledWith(
      `This image weighs ${(1.3).toLocaleString()} MB: aim for 1 MB at most`,
      'anim.gif'
    );
  });

  it('takes a light GIF, however large its picture, without a word', async () => {
    const gif = file('wide.gif', 'image/gif', 0.5 * MB);

    const { sent, onwarning } = await drop(options, gif);

    expect(sent.map((one) => one.name)).toEqual([gif.name]);
    expect(onwarning).not.toHaveBeenCalled();
  });

  it.each([
    ['an SVG', 'logo.svg', 'image/svg+xml'],
    ['a PDF', 'brief.pdf', 'application/pdf'],
  ])('refuses %s, and keeps the image in place', async (what, name, type) => {
    const { sent, onerror, data } = await drop(options, file(name, type, 10));

    expect(sent.length).toBe(0);
    expect(onerror).toHaveBeenCalledWith('File type not allowed', name);
    expect(data).not.toHaveBeenCalled();
  });

  it('refuses a file over 10 MB', async () => {
    const { sent, onerror } = await drop(
      options,
      file('huge.gif', 'image/gif', 11 * MB)
    );

    expect(sent.length).toBe(0);
    expect(onerror).toHaveBeenCalledWith('File is too large', 'huge.gif');
  });

  it('does not let a refused file stop the others', async () => {
    const gif = file('anim.gif', 'image/gif', 10);

    const { sent } = await drop(
      options,
      file('brief.pdf', 'application/pdf', 10),
      gif
    );

    expect(sent.map((one) => one.name)).toEqual([gif.name]);
  });
});

it('shows a file name as text in a toast', async () => {
  const { onerror } = await drop(
    { cropImage: true },
    file('<img src=x>.pdf', 'application/pdf', 10)
  );

  expect(onerror.mock.calls[0][1]).toBe('&lt;img src=x&gt;.pdf');
});

it('says nothing of a file the image editor gave up', async () => {
  preferences.setOpensOnUpload(true);
  const Picture = global.Image;
  global.Image = class {
    get src() {
      return this.loading;
    }

    set src(value) {
      this.loading = value;
      setTimeout(() => this.onerror(), 0);
    }
  };
  jest.spyOn(console, 'error').mockImplementation(() => {});

  const { sent, onwarning } = await drop(
    { cropImage: true },
    file('photo.png', 'image/png', 2 * MB)
  );

  expect(sent.length).toBe(0);
  expect(onwarning).not.toHaveBeenCalled();
  global.Image = Picture;
  preferences.setOpensOnUpload(false);
});
