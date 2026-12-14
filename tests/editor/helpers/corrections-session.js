'use strict';

/**
 * What the tests of the spelling correction's steps share (epic #1251, ADR
 * 0011): the targets, the text fields of an email, a mocked editor over them,
 * and a session of the « corrections » family over a mocked API.
 */

const {
  createActionSession,
} = require('../../../packages/editor/src/js/ext/ai-panel/action-session');

const FIELD_TARGET = {
  kind: 'blockField',
  blockId: 'ko_textBlock_3',
  blockType: 'textBlock',
  field: 'titleText',
};
const BLOCK_TARGET = {
  kind: 'block',
  blockId: 'ko_textBlock_3',
  blockType: 'textBlock',
};
const EMAIL = { kind: 'email' };

// The text fields of the email, as the listing of a block's text fields
// (#1253) gives them.
const FIELDS = {
  ko_textBlock_3: [
    {
      path: 'titleText',
      role: 'title',
      html: '<p>Les soldes commence demain</p>',
      hidden: false,
      atDefault: false,
    },
    {
      path: 'longText',
      role: 'text',
      html: '<p>Profitez de <strong>-30 %</strong> sur la colection</p>',
      hidden: false,
      atDefault: false,
    },
    {
      path: 'image.alt',
      role: 'alt',
      html: 'Une robe en lin bleu',
      hidden: false,
      atDefault: false,
    },
    {
      path: 'subtitleText',
      role: 'title',
      html: 'Sous-titre caché',
      hidden: true,
      atDefault: false,
    },
    {
      path: 'buttonText',
      role: 'button',
      html: 'Bouton',
      hidden: false,
      atDefault: true,
    },
  ],
  ko_footerBlock_9: [
    {
      path: 'legalText',
      role: 'text',
      html: 'Vous recevez cet email car vous etes inscrit.',
      hidden: false,
      atDefault: false,
    },
  ],
};

function fakeEditor() {
  const html = {};
  Object.entries(FIELDS).forEach(([blockId, fields]) => {
    fields.forEach((f) => {
      html[`${blockId}:${f.path}`] = f.html;
    });
  });
  const calls = [];
  return {
    html,
    calls,
    mailingId: 'm1',
    blocks: () => [
      { blockId: 'ko_textBlock_3', blockType: 'textBlock' },
      { blockId: 'ko_footerBlock_9', blockType: 'footerBlock' },
    ],
    textFieldsOf: (blockId) =>
      FIELDS[blockId].map((f) => ({
        ...f,
        html: html[`${blockId}:${f.path}`],
      })),
    readField: (blockId, path) => html[`${blockId}:${path}`],
    writeField: (blockId, path, value) => {
      calls.push(['writeField', blockId, path, value]);
      html[`${blockId}:${path}`] = value;
    },
    startMultiple: () => calls.push(['startMultiple']),
    stopMultiple: () => calls.push(['stopMultiple']),
  };
}

/**
 * The editor's undo history over a fake editor, as the real one records it: a
 * write is one step, the writes between `startMultiple` and `stopMultiple` one
 * step together; a new step drops what could be redone. `onHistory` is called
 * after each step, an undo and a redo, as the editor access calls the panel.
 * `edit` is the user typing in a field.
 */
function withHistory(editor, onHistory = () => {}) {
  const done = [];
  const undone = [];
  let group = null;
  let depth = 0;
  const { writeField, startMultiple, stopMultiple } = editor;
  const record = (changes) => {
    done.push(changes);
    undone.length = 0;
    onHistory();
  };
  editor.startMultiple = () => {
    startMultiple();
    depth += 1;
    if (depth === 1) group = [];
  };
  editor.stopMultiple = () => {
    stopMultiple();
    depth -= 1;
    if (depth > 0) return;
    const changes = group;
    group = null;
    if (changes.length) record(changes);
  };
  editor.writeField = (blockId, path, value) => {
    const key = `${blockId}:${path}`;
    const change = { key, old: editor.html[key], value };
    writeField(blockId, path, value);
    if (group) group.push(change);
    else record([change]);
  };
  editor.edit = (blockId, path, value) => {
    const key = `${blockId}:${path}`;
    const change = { key, old: editor.html[key], value };
    editor.html[key] = value;
    record([change]);
  };
  editor.undo = () => {
    const changes = done.pop();
    if (!changes) return;
    changes
      .slice()
      .reverse()
      .forEach(({ key, old }) => {
        editor.html[key] = old;
      });
    undone.push(changes);
    onHistory();
  };
  editor.redo = () => {
    const changes = undone.pop();
    if (!changes) return;
    changes.forEach(({ key, value }) => {
      editor.html[key] = value;
    });
    done.push(changes);
    onHistory();
  };
  return editor;
}

const fix = (field, before, after, reason = 'Orthographe') => ({
  field,
  before,
  after,
  reason,
});

// An email of blocks of one text field each, `texts[i]` that of block i + 1;
// or an array of texts, a block of several fields.
function withBlocks(editor, texts) {
  const blocks = texts.map((_, i) => ({
    blockId: `ko_textBlock_${i + 1}`,
    blockType: 'textBlock',
  }));
  const pathsOf = {};
  texts.forEach((text, i) => {
    const { blockId } = blocks[i];
    const list = Array.isArray(text) ? text : [text];
    pathsOf[blockId] = list.map((_, j) => (j ? `text${j}` : 'text'));
    list.forEach((value, j) => {
      editor.html[`${blockId}:${pathsOf[blockId][j]}`] = value;
    });
  });
  editor.blocks = () => blocks;
  editor.textFieldsOf = (blockId) =>
    pathsOf[blockId].map((path) => ({
      path,
      role: 'text',
      html: editor.html[`${blockId}:${path}`],
      hidden: false,
      atDefault: false,
    }));
  return blocks;
}

// What the server answers to a request with no mistake.
const NONE = Object.freeze({ corrections: [], dropped: 0 });

// The blocks a request was sent for, by id.
const blocksOf = ([, body]) =>
  body.target.kind === 'blocks'
    ? body.target.blocks.map((block) => block.blockId)
    : [body.target.blockId];

// A fresh API, editor and wait for each test, and the session of an action.
function correctionsSetup() {
  const api = { generate: jest.fn() };
  const editor = fakeEditor();
  const wait = jest.fn().mockResolvedValue();
  const open = (target) =>
    createActionSession({
      action: 'correct-text',
      target,
      api,
      editor,
      wait,
    });
  return { api, editor, wait, open };
}

module.exports = {
  FIELD_TARGET,
  BLOCK_TARGET,
  EMAIL,
  FIELDS,
  fakeEditor,
  withHistory,
  fix,
  withBlocks,
  NONE,
  blocksOf,
  correctionsSetup,
};
