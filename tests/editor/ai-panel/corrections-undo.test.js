'use strict';

/**
 * « Annuler » on an accepted correction (ADR 0011, board a4): the inverse
 * correction, the corrected text back to the original, written as the
 * acceptance is, so that it is a new step of the editor's history. Undoing a
 * correction that is not the last one leaves the others as they are, and the
 * editor's Ctrl+Z after it applies the correction again.
 *
 * Seam: the corrections session over a mocked API and a mocked editor whose
 * history records each write as the editor does, and tells the session after
 * each step as the editor access does (`onHistory` → `refresh`).
 */

const {
  EMAIL,
  fix,
  withBlocks,
  withHistory,
  correctionsSetup,
} = require('../helpers/corrections-session');

let api;
let editor;
let open;
let session;

const TEXTS = [
  'Les soldes commence demain',
  'Profitez de la colection',
  'Inscrivez vous',
];
const field = (i) => editor.html[`ko_textBlock_${i}:text`];

beforeEach(async () => {
  ({ api, editor, open } = correctionsSetup());
  withBlocks(editor, TEXTS);
  withHistory(editor, () => session && session.refresh());
  api.generate.mockResolvedValue({
    corrections: [
      {
        ...fix('text', 'soldes commence', 'soldes commencent'),
        blockId: 'ko_textBlock_1',
      },
      { ...fix('text', 'colection', 'collection'), blockId: 'ko_textBlock_2' },
      {
        ...fix('text', 'Inscrivez vous', 'Inscrivez-vous'),
        blockId: 'ko_textBlock_3',
      },
    ],
    dropped: 0,
  });
  session = open(EMAIL);
  await session.request();
  session.state.corrections.forEach((c) => session.accept(c.id));
});

afterEach(() => {
  session = null;
});

const statuses = () => session.state.corrections.map((c) => c.status);

describe('spelling correction: « Annuler » on an accepted correction', () => {
  it('puts back the original text of that correction only, as a new step of the history', () => {
    const second = session.state.corrections[1];
    const writes = editor.calls.length;
    expect(session.revert(second.id)).toEqual({ reverted: true });
    expect(editor.calls.slice(writes)).toEqual([
      ['startMultiple'],
      ['writeField', 'ko_textBlock_2', 'text', 'Profitez de la colection'],
      ['stopMultiple'],
    ]);
    expect([field(1), field(2), field(3)]).toEqual([
      'Les soldes commencent demain',
      'Profitez de la colection',
      'Inscrivez-vous',
    ]);
    expect(statuses()).toEqual(['accepted', 'reverted', 'accepted']);
    expect(second.undoRefused).toBe(false);
  });

  it('applies the correction again with the editor undo after it, and keeps the history in order', () => {
    const second = session.state.corrections[1];
    session.revert(second.id);
    session.undo();
    expect(field(2)).toBe('Profitez de la collection');
    expect(statuses()).toEqual(['accepted', 'accepted', 'accepted']);
    // Redone: undone again by « Annuler ».
    session.redo();
    expect(field(2)).toBe('Profitez de la colection');
    expect(second.status).toBe('reverted');
    // Back past « Annuler »: the last acceptance before it is the third.
    session.undo();
    session.undo();
    expect([field(1), field(2), field(3)]).toEqual([
      'Les soldes commencent demain',
      'Profitez de la collection',
      'Inscrivez vous',
    ]);
    expect(statuses()).toEqual(['accepted', 'accepted', 'undone']);
  });

  it('leaves a correction undone with « Annuler » out of « Tout accepter », and accepts it on its own', () => {
    const [first, second] = session.state.corrections;
    session.revert(second.id);
    // The user typed the first back: « Tout accepter » takes it again, not
    // the one undone with « Annuler ».
    editor.edit('ko_textBlock_1', 'text', 'Les soldes commence demain');
    expect(first.status).toBe('undone');
    expect(session.acceptAll()).toEqual({ accepted: 1, stale: 0 });
    expect(statuses()).toEqual(['accepted', 'reverted', 'accepted']);
    expect(session.acceptBlock('ko_textBlock_2')).toEqual({
      accepted: 0,
      stale: 0,
    });
    expect(field(2)).toBe('Profitez de la colection');
    expect(session.accept(second.id)).toEqual({ accepted: 1, stale: 0 });
    expect(field(2)).toBe('Profitez de la collection');
    expect(second.status).toBe('accepted');
  });

  it('writes nothing when the text changed since, and says so', () => {
    const second = session.state.corrections[1];
    editor.edit('ko_textBlock_2', 'text', 'Profitez de notre sélection');
    const writes = editor.calls.length;
    expect(session.revert(second.id)).toEqual({ reverted: false });
    expect(editor.calls.slice(writes)).toEqual([]);
    expect(field(2)).toBe('Profitez de notre sélection');
    expect(second.status).toBe('accepted');
    expect(second.undoRefused).toBe(true);
  });

  it('undoes one of two corrections of the same field, the other staying, its new text holding its old one', async () => {
    editor.html['ko_textBlock_1:text'] = 'Les soldes commence demain';
    api.generate.mockResolvedValue({
      corrections: [
        {
          ...fix('text', 'soldes commence', 'soldes commencent'),
          blockId: 'ko_textBlock_1',
        },
        { ...fix('text', 'demain', 'demain matin'), blockId: 'ko_textBlock_1' },
      ],
      dropped: 0,
    });
    session = open(EMAIL);
    await session.request();
    session.acceptAll();
    const [first, second] = session.state.corrections;
    session.revert(first.id);
    expect(field(1)).toBe('Les soldes commence demain matin');
    expect([first.status, second.status]).toEqual(['reverted', 'accepted']);
    session.undo();
    expect(field(1)).toBe('Les soldes commencent demain matin');
    expect([first.status, second.status]).toEqual(['accepted', 'accepted']);
  });

  it('undoes a correction whose new text is elsewhere in the field too', async () => {
    editor.html['ko_textBlock_1:text'] = 'ça marche. Et sa ?';
    api.generate.mockResolvedValue({
      corrections: [{ ...fix('text', 'sa', 'ça'), blockId: 'ko_textBlock_1' }],
      dropped: 0,
    });
    session = open(EMAIL);
    await session.request();
    const [correction] = session.state.corrections;
    session.accept(correction.id);
    expect(session.revert(correction.id)).toEqual({ reverted: true });
    expect(field(1)).toBe('ça marche. Et sa ?');
    expect(correction.status).toBe('reverted');
  });

  it('only undoes an accepted correction', () => {
    const second = session.state.corrections[1];
    session.revert(second.id);
    const writes = editor.calls.length;
    expect(session.revert(second.id)).toEqual({ reverted: false });
    expect(session.revert(999)).toEqual({ reverted: false });
    expect(editor.calls.slice(writes)).toEqual([]);
    expect(second.undoRefused).toBe(false);
  });
});
