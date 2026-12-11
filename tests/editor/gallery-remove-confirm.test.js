/**
 * @jest-environment jsdom
 */
'use strict';

// Deleting a gallery image asks first.
//
// The delete button is one of three 24px icons that appear under the pointer
// when a thumbnail is hovered (US-08), so a mis-click is easy and the result
// is not something the interface can undo.

const $ = require('jquery');
const ko = require('knockout');
const removeGalleryImage = require('../../packages/editor/src/js/ext/badsender-remove-gallery-image.js');
const {
  GALLERY_REQUEST_TIMEOUT_MS,
} = require('../../packages/editor/src/js/ext/gallery-request.js');
// the real strings, so a key that exists nowhere fails here rather than
// reaching a user as its own name
const FR = require('../../public/lang/badsender-fr.js');
const { userOfRole } = require('./helpers/current-user.js');

const FILE = {
  name: '507f1f77bcf86cd799439011-aaa.png',
  label: 'mon image.png',
  deleteUrl: '/api/images/507f1f77bcf86cd799439011-aaa.png',
};

let viewModel;
let requests;

function makeViewModel(files) {
  return {
    mailingGallery: ko.observableArray(files),
    mailingGalleryStatus: ko.observable(files.length),
    // who may delete (access/gallery-actions.test.js covers the others)
    currentUser: userOfRole('regular_user'),
    notifier: { success: jest.fn(), error: jest.fn() },
    // mosaico's own `tt`, reproduced faithfully — the `String.replace(regex,
    // value)` form, not `split().join()`. It has to be the real form: `replace`
    // interprets `$&`, `` $` `` and `$'` in the replacement value, so a label
    // containing one of those renders differently from a naive substitution.
    // A stub that diverged here could pass while production mangled the name.
    t: (key, params) => {
      let out = FR[key];
      if (out === undefined) throw new Error(`missing translation: ${key}`);
      Object.keys(params || {}).forEach((name) => {
        out = out.replace(new RegExp(`__${name}__`, 'g'), params[name]);
      });
      return out;
    },
  };
}

jest.mock('../../packages/editor/src/js/ext/confirm-dialog', () => ({
  confirmDialog: jest.fn(() => Promise.resolve(true)),
}));
const {
  confirmDialog,
} = require('../../packages/editor/src/js/ext/confirm-dialog');
// The confirmation is a promise: let it, and what follows it, run.
const settle = () => new Promise((resolve) => setTimeout(resolve, 0));

beforeEach(() => {
  requests = [];
  $.ajax = (settings) => {
    requests.push(settings);
    return settings;
  };
  viewModel = makeViewModel([FILE]);
  removeGalleryImage(viewModel);
});

afterEach(() => {
  confirmDialog.mockReset();
});

describe('deleting a gallery image', () => {
  it('asks before deleting anything', async () => {
    confirmDialog.mockResolvedValue(true);

    viewModel.removeImage(FILE, 'mailing');

    await settle();

    expect(confirmDialog).toHaveBeenCalledTimes(1);
    expect(requests).toHaveLength(1);
    expect(requests[0].url).toBe(FILE.deleteUrl);
  });

  it('sends nothing at all when the answer is no', async () => {
    confirmDialog.mockResolvedValue(false);

    viewModel.removeImage(FILE, 'mailing');

    await settle();

    expect(requests).toHaveLength(0);
    expect(viewModel.mailingGallery()).toHaveLength(1);
  });

  // The button that opened it is an unlabelled icon, and the pointer may have
  // moved on by the time the dialog is read.
  it('names the image it is about to remove', async () => {
    confirmDialog.mockResolvedValue(false);

    viewModel.removeImage(FILE, 'mailing');

    await settle();

    expect(confirmDialog.mock.calls[0][0]).toContain('mon image.png');
  });

  // A label is free text, and `String.replace` with a string reads `$&`,
  // `` $` `` and `$'` in it as patterns: the dialog would name something else
  // than the image about to go.
  it.each(['prix $& remise.png', "avant $' après.png", 'a $` b.png'])(
    'names %s exactly as it is labelled',
    async (label) => {
      confirmDialog.mockResolvedValue(false);

      viewModel.removeImage({ ...FILE, label }, 'mailing');

      await settle();

      expect(confirmDialog.mock.calls[0][0]).toContain(
        `«\u00a0${label}\u00a0»`
      );
    }
  );

  it('falls back to the stored name when the image has no label', async () => {
    confirmDialog.mockResolvedValue(false);

    viewModel.removeImage({ ...FILE, label: null }, 'mailing');

    await settle();

    expect(confirmDialog.mock.calls[0][0]).toContain(FILE.name);
  });

  // Removal takes the image out of the gallery list; the stored file stays
  // where it is, on purpose, so emails already built with it keep working.
  // A dialog that overstated the stakes would be its own kind of wrong.
  it('says what is not at stake, not only what is', async () => {
    confirmDialog.mockResolvedValue(false);

    viewModel.removeImage(FILE, 'mailing');

    await settle();

    const message = confirmDialog.mock.calls[0][0];
    expect(message).toContain('de la galerie');
    expect(message).toContain("Les emails qui l'utilisent déjà");
    // no leftover placeholder reaching a user
    expect(message).not.toContain('__');
  });
});

describe('deleting a gallery image — when the request fails', () => {
  beforeEach(() => {
    confirmDialog.mockResolvedValue(true);
  });

  // A stalled connection used to leave the thumbnail in place with no error
  // and no way to tell whether the delete went through.
  it('gives the request a timeout', async () => {
    viewModel.removeImage(FILE, 'mailing');
    await settle();

    expect(requests[0].timeout).toBe(GALLERY_REQUEST_TIMEOUT_MS);
  });

  it('tells the user when the delete is refused, and keeps the image', async () => {
    // drive the error branch jQuery would call
    $.ajax = (settings) => {
      settings.error({ status: 500 }, 'error');
      return settings;
    };

    viewModel.removeImage(FILE, 'mailing');

    await settle();

    // `t` resolves the key to its French string here, so assert an error was
    // shown and the image survived, not the raw key
    expect(viewModel.notifier.error).toHaveBeenCalledTimes(1);
    expect(viewModel.mailingGallery()).toHaveLength(1);
  });

  // Past the time budget, the DELETE may still have been applied: saying the
  // image is kept would be a guess, so the gallery is reloaded instead.
  it('says it cannot tell when the delete times out, and reloads', async () => {
    $.ajax = (settings) => {
      settings.error({ status: 0, statusText: 'timeout' }, 'timeout');
      return settings;
    };
    viewModel.loadMailingGallery = jest.fn();

    viewModel.removeImage(FILE, 'mailing');

    await settle();

    expect(viewModel.notifier.error).toHaveBeenCalledWith(
      FR['gallery-request-unconfirmed']
    );
    expect(viewModel.loadMailingGallery).toHaveBeenCalledTimes(1);
  });
});
