/**
 * @jest-environment jsdom
 */
'use strict';

/**
 * Duplicating a block with its rephrasing (epic #1926, ADR 0043). Seams: the
 * steps component over a real session, and what the editor access does of a
 * block in the content of the email.
 */

const ko = require('knockout');
const { BLOCK_TARGET, FIELDS } = require('../helpers/corrections-session');
const { mountSteps, version, settle } = require('../helpers/rephrasing-steps');
const {
  createEditorAccess,
} = require('../../../packages/editor/src/js/ext/ai-panel/editor-access');

const ID = BLOCK_TARGET.blockId;
const COPY = 'ko_textBlock_4';
const ANSWER = {
  versions: [version({ titleText: 'Demain', longText: '{bold}-30 %{/bold}' })],
  dropped: 0,
};

// The copies of a fake editor: a block is there while its texts are.
function withCopies(editor) {
  editor.canDuplicateBlock = () => true;
  editor.duplicateBlock = () => {
    FIELDS[ID].forEach(({ path }) => {
      editor.html[`${COPY}:${path}`] = editor.html[`${ID}:${path}`];
    });
    return COPY;
  };
  editor.hasBlock = (id) => editor.html[`${id}:titleText`] !== undefined;
  editor.image = 'a.png';
  editor.blockContent = (id) =>
    JSON.stringify([
      editor.image,
      FIELDS[ID].map(({ path }) => editor.html[`${id}:${path}`]),
    ]);
  editor.removeBlock = (id) => {
    FIELDS[ID].forEach(({ path }) => delete editor.html[`${id}:${path}`]);
  };
}

describe('duplicating a block with its rephrasing', () => {
  let view;
  const shown = async (change = withCopies) => {
    view = mountSteps(BLOCK_TARGET, { change });
    view.api.generate.mockResolvedValue(ANSWER);
    await view.pick('input[value="warmer"]');
    await view.press('generate');
  };
  const html = (path, id = COPY) => view.editor.html[`${id}:${path}`];

  afterEach(() => view.unmount());

  it('says where the copy is', async () => {
    await shown();
    expect(view.footer()).toEqual(['more', 'duplicate', 'replace']);
    await view.press('duplicate');
    expect(html('titleText')).toBe('<p>Demain</p>');
    expect(html('titleText', ID)).toBe(FIELDS[ID][0].html);
    expect(view.text()).toContain('ai-rephrase-duplicated-hint');
    expect(view.footer()).toEqual(['undo', 'done']);
  });

  it('is not offered for a fixed block of the template', async () => {
    await shown((editor) => {
      editor.canDuplicateBlock = () => false;
    });
    expect(view.footer()).toEqual(['more', 'replace']);
  });

  it('is undone by « Annuler », which removes the copy', async () => {
    await shown();
    await view.press('duplicate');
    await view.press('undo');
    expect(view.editor.hasBlock(COPY)).toBe(false);
    expect(view.footer()).toEqual(['more', 'duplicate', 'replace']);
  });

  it('keeps a copy edited since', async () => {
    await shown();
    await view.press('duplicate');
    view.editor.html[`${COPY}:titleText`] = '<p>À la main</p>';
    await view.press('undo');
    expect(view.editor.hasBlock(COPY)).toBe(true);
    expect(view.text()).toContain('ai-rephrase-undo-changed');
  });

  it('keeps a copy whose image was changed since', async () => {
    await shown();
    await view.press('duplicate');
    view.editor.image = 'b.png';
    await view.press('undo');
    expect(view.editor.hasBlock(COPY)).toBe(true);
    expect(view.text()).toContain('ai-rephrase-undo-changed');
  });

  it('follows a copy the editor took back', async () => {
    await shown();
    await view.press('duplicate');
    view.editor.removeBlock(COPY);
    view.session.refresh();
    await settle();
    expect(view.footer()).toEqual(['more', 'duplicate', 'replace']);
  });
});

describe('the copy of a block in the content of the email', () => {
  const block = (id, text) =>
    ko.observable({
      id: ko.observable(id),
      type: ko.observable('textBlock'),
      text: ko.observable(text),
    });
  let blocks;
  let editor;
  let currentUser;

  beforeEach(() => {
    currentUser = ko.observable({
      capabilities: ['mailing.edit-content', 'mailing.edit-structure'],
    });
    blocks = ko.observableArray([
      block(ID, 'Un'),
      block('ko_textBlock_9', 'Deux'),
    ]);
    const viewModel = {
      metadata: { id: 'm1' },
      currentUser,
      content: ko.observable({
        headerBlock: block('ko_headerBlock_1', 'En-tête'),
        mainBlocks: ko.observable({ blocks }),
      }),
      // As the editor: the clone goes after the block, without an id, which
      // the canvas gives as it renders it.
      duplicateBlock(index, parent) {
        const clone = ko.toJS(parent.blocks()[index]);
        parent.blocks.splice(index + 1, 0, block(COPY, clone.text));
      },
      removeBlock: (data, parent) => parent.blocks.remove(data),
    };
    editor = createEditorAccess(viewModel);
  });

  const ids = () => blocks().map((item) => item().id());

  it('goes right after the block, with an id of its own', () => {
    expect(editor.duplicateBlock(ID)).toBe(COPY);
    expect(ids()).toEqual([ID, COPY, 'ko_textBlock_9']);
    editor.writeField(COPY, 'text', 'Copie');
    expect(editor.readField(ID, 'text')).toBe('Un');
  });

  it('is removed alone', () => {
    editor.duplicateBlock(ID);
    editor.removeBlock(COPY);
    expect(ids()).toEqual([ID, 'ko_textBlock_9']);
    expect(editor.hasBlock(COPY)).toBe(false);
  });

  it('is impossible for a fixed block', () => {
    expect(editor.canDuplicateBlock(ID)).toBe(true);
    expect(editor.canDuplicateBlock('ko_headerBlock_1')).toBe(false);
  });

  it('is not offered to who may not edit the structure, as a writer', () => {
    currentUser({ capabilities: ['mailing.edit-content'] });
    expect(editor.canDuplicateBlock(ID)).toBe(false);
  });
});
