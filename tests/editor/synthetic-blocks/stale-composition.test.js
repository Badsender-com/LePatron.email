/**
 * @jest-environment jsdom
 */

'use strict';

// While a writer has an email open, someone who may compose can change one of
// its composed blocks. The writer's editor then holds a pair the email no
// longer stores, and every save is refused (ADR 0027). The editor tells the
// server whether it sends its composed blocks as it loaded them, so the
// refusal names the real cause; on that refusal it offers to reload, and sends
// nothing more until it is reloaded.

const $ = require('jquery');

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

// The PUT of the email, answered with `refusal` (a server error code) or a
// success. Its body is kept, parsed.
function answerSaves(...refusals) {
  const sent = [];
  jest.spyOn($, 'ajax').mockImplementation((request) => {
    sent.push(JSON.parse(request.data));
    const refusal = refusals.shift();
    const deferred = $.Deferred();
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

// The editor as the storage plugin sees it, opened on `loaded`.
function openEditor(loaded) {
  let content = loaded;
  const viewModel = {
    metadata: {},
    exportJS: () => JSON.parse(JSON.stringify(content)),
    exportHTML: () => '<html></html>',
    headCss: () => '',
    t: (key) => key,
    notifier: { success: jest.fn(), error: jest.fn(), warning: jest.fn() },
  };
  serverStorage({ metadata: { url: { update: '/api/mailings/m/mosaico' } } })(
    viewModel
  );
  viewModel.edit = (next) => {
    content = next;
  };
  return viewModel;
}

beforeEach(() => {
  jest.restoreAllMocks();
  jest.spyOn(window, 'confirm').mockReturnValue(false);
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
  it('offers to reload, with its own message', () => {
    answerSaves('BLOCK_BUILDER_STALE');
    const editor = openEditor(dataWith(composed('a')));
    window.confirm.mockReturnValue(true);

    editor.save.execute();

    expect(window.confirm).toHaveBeenCalledWith(
      'save-message-block-builder-stale'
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

  // Every save would be refused the same way until the email is reloaded.
  it('sends no other save until the email is reloaded', () => {
    const sent = answerSaves('BLOCK_BUILDER_STALE');
    const editor = openEditor(dataWith(composed('a')));

    editor.save.execute();
    editor.save.execute();

    expect(sent).toHaveLength(1);
    expect(window.confirm).toHaveBeenCalledTimes(2);
    expect(editor.save.enabled()).toBe(true);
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
    expect(window.confirm).not.toHaveBeenCalled();
    expect(sent).toHaveLength(2);
  });
});
