/**
 * @jest-environment jsdom
 */

'use strict';

// While a writer has an email open, one of its composed blocks can be changed
// elsewhere: by someone who may compose, or in another tab. The writer's editor
// then holds a pair the email no longer stores, and a save that brings it is
// refused (ADR 0027). The editor tells the server whether it sends its
// composed blocks as it loaded them, so the refusal names the real cause; on
// that refusal it offers to reload, and holds back no later save.

jest.mock('../../../packages/editor/src/js/ext/confirm-dialog', () => ({
  confirmDialog: jest.fn(() => Promise.resolve(false)),
}));
const {
  confirmDialog,
} = require('../../../packages/editor/src/js/ext/confirm-dialog');
const $ = require('jquery');
// The confirmation is a promise: let it, and what follows it, run.
const settle = () => new Promise((resolve) => setTimeout(resolve, 0));

const serverStorage = require('../../../packages/editor/src/js/ext/badsender-server-storage.js');
const {
  page,
} = require('../../../packages/editor/src/js/ext/synthetic-blocks/stale-composition.js');

const composed = (html) => ({
  type: 'blockBuilderBlock',
  builderHtml: html,
  builderState: `{"html":"${html}"}`,
});
const dataWith = (...blocks) => ({ mainBlocks: { blocks } });

// Each PUT of the email, answered with the next of `refusals` (a server error
// code) or a success. Its body is kept, parsed. A PATCH of the settings
// succeeds, and is kept in `sent.patches`.
function answerSaves(...refusals) {
  const sent = [];
  sent.patches = [];
  jest.spyOn($, 'ajax').mockImplementation((request) => {
    const deferred = $.Deferred();
    if (request.method === 'PATCH') {
      sent.patches.push(JSON.parse(request.data));
      return deferred.resolve({}).promise();
    }
    sent.push(JSON.parse(request.data));
    const refusal = refusals.shift();
    if (refusal) {
      const jqXHR = { responseJSON: { message: refusal } };
      request.error(jqXHR, 'error', 'Refused');
      deferred.reject(jqXHR);
    } else {
      request.success({}, 'success', {});
      deferred.resolve({});
    }
    return deferred.promise();
  });
  return sent;
}

// The editor as the storage plugin sees it, opened on `loaded`, with the
// settings route on.
function openEditor(loaded, settingsStore) {
  let content = loaded;
  const viewModel = {
    metadata: {},
    exportJS: () => JSON.parse(JSON.stringify(content)),
    exportHTML: () => '<html></html>',
    headCss: () => '',
    t: (key) => key,
    notifier: { success: jest.fn(), error: jest.fn(), warning: jest.fn() },
    emailMetadataStore: settingsStore,
  };
  serverStorage({
    metadata: {
      url: { update: '/api/mailings/m/mosaico' },
      emailMetadataConfig: { url: { update: '/api/mailings/m/metadata' } },
    },
  })(viewModel);
  viewModel.edit = (next) => {
    content = next;
  };
  return viewModel;
}

beforeEach(() => {
  jest.restoreAllMocks();
  confirmDialog.mockReset();
  confirmDialog.mockResolvedValue(false);
  jest.spyOn(page, 'reload').mockImplementation(() => {});
});

describe('the save says whether the composed blocks are as loaded', () => {
  it('says so when they are', () => {
    const sent = answerSaves();
    const editor = openEditor(dataWith(composed('a')));

    editor.save.execute();

    expect(sent[0].composedBlocksAsLoaded).toBe(true);
  });

  it('does not when one changed since it was loaded', () => {
    const sent = answerSaves();
    const editor = openEditor(dataWith(composed('a')));

    editor.edit(dataWith(composed('b')));
    editor.save.execute();

    expect(sent[0].composedBlocksAsLoaded).toBe(false);
  });

  // As on the server's gate: an empty composed block is not judged.
  it('leaves an empty composed block out', () => {
    const sent = answerSaves();
    const editor = openEditor(dataWith(composed('a')));

    editor.edit(dataWith(composed('a'), composed('')));
    editor.save.execute();

    expect(sent[0].composedBlocksAsLoaded).toBe(true);
  });

  // What a save stored is what the email holds from then on.
  it('counts what it saved as loaded', () => {
    const sent = answerSaves();
    const editor = openEditor(dataWith(composed('a')));

    editor.edit(dataWith(composed('b')));
    editor.save.execute();
    editor.save.execute();

    expect(sent[1].composedBlocksAsLoaded).toBe(true);
  });
});

describe('a composed block changed by someone else', () => {
  it('offers to reload, with its own message', async () => {
    answerSaves('BLOCK_BUILDER_STALE');
    const editor = openEditor(dataWith(composed('a')));
    confirmDialog.mockResolvedValue(true);

    editor.save.execute();
    await settle();

    expect(confirmDialog).toHaveBeenCalledWith(
      'save-message-block-builder-stale',
      expect.any(Object)
    );
    expect(page.reload).toHaveBeenCalled();
    expect(editor.notifier.error).not.toHaveBeenCalledWith(
      'save-message-block-builder-not-permitted'
    );
  });

  it('does not reload unless asked to', () => {
    answerSaves('BLOCK_BUILDER_STALE');
    const editor = openEditor(dataWith(composed('a')));

    editor.save.execute();

    expect(page.reload).not.toHaveBeenCalled();
  });

  // Nothing is held back: each Save is sent, and each stale refusal offers
  // to reload again.
  it('sends the next save as usual', () => {
    const sent = answerSaves('BLOCK_BUILDER_STALE', 'BLOCK_BUILDER_STALE');
    const editor = openEditor(dataWith(composed('a')));

    editor.save.execute();
    editor.save.execute();

    expect(sent).toHaveLength(2);
    expect(confirmDialog).toHaveBeenCalledTimes(2);
    expect(editor.save.enabled()).toBe(true);
  });

  // The server would accept it: the work is not lost to a reload.
  it('saves once the stale block is removed', () => {
    const sent = answerSaves('BLOCK_BUILDER_STALE');
    const editor = openEditor(dataWith(composed('a')));

    editor.save.execute();
    editor.edit(dataWith());
    editor.save.execute();

    expect(sent).toHaveLength(2);
    expect(sent[1].composedBlocksAsLoaded).toBe(true);
    expect(editor.notifier.success).toHaveBeenCalledWith(
      'save-message-success'
    );
  });

  // The settings are never held hostage by the email's save, a stale refusal
  // included: a later Save still sends them, and reports their result.
  it('still saves the settings after a stale refusal', async () => {
    const sent = answerSaves('BLOCK_BUILDER_STALE', 'BLOCK_BUILDER_STALE');
    const store = {
      isDirty: () => true,
      snapshot: () => 'sent',
      payload: () => ({ subject: 'Bonjour' }),
      markSaved: jest.fn(),
    };
    const editor = openEditor(dataWith(composed('a')), store);
    // The PATCH's `then` settles on a later tick, and the PUT waits for it.
    const settled = () => new Promise((resolve) => setTimeout(resolve, 0));

    editor.save.execute();
    await settled();
    editor.save.execute();
    await settled();

    expect(sent.patches).toHaveLength(2);
    expect(store.markSaved).toHaveBeenCalledTimes(2);
    expect(sent).toHaveLength(2);
  });

  it('leaves the compose refusal as it was', () => {
    const sent = answerSaves('BLOCK_BUILDER_NOT_PERMITTED');
    const editor = openEditor(dataWith(composed('a')));

    editor.edit(dataWith(composed('b')));
    editor.save.execute();
    editor.save.execute();

    expect(editor.notifier.error).toHaveBeenCalledWith(
      'save-message-block-builder-not-permitted'
    );
    expect(confirmDialog).not.toHaveBeenCalled();
    expect(sent).toHaveLength(2);
  });
});
