'use strict';

/**
 * The AI panel's controller (ext/ai-panel/ai-panel-controller.js), outside
 * any component (#1192): what the panel lists, following the canvas
 * selection, and opening an action on its target. The panel only renders it.
 */

const ko = require('knockout');
const {
  createAiPanel,
} = require('../../../packages/editor/src/js/ext/ai-panel/ai-panel-controller');
const {
  ACTIONS,
} = require('../../../packages/editor/src/js/ext/ai-panel/actions');
const {
  targetOfBlock,
} = require('../../../packages/editor/src/js/ext/ai-panel/targets');

const CONTEXT = {
  textGeneration: true,
  skills: ['redaction.objet', 'redaction.pre-header', 'redaction.correction'],
  hasSubject: true,
  hasSubjectField: true,
  hasPreheaderField: true,
  blockHasText: () => true,
};

const block = (type, id) => ({ type: () => type, id: () => id });
const COVER = block('coverBlock', 'ko_coverBlock_1');
const PREHEADER_BLOCK = block('preheaderBlock', 'ko_preheaderBlock_1');

const PROPOSALS = {
  proposals: [{ text: 'Les soldes commencent', angle: 'direct', facts: {} }],
};

function mount({
  context = CONTEXT,
  definitions,
  generate = jest.fn().mockResolvedValue(PROPOSALS),
} = {}) {
  const isOpen = ko.observable(false);
  const selection = ko.observable(null);
  const fieldSelection = ko.observable(null);
  let edited = null;
  // Finding the field being edited reads the block's fields: costly.
  const editedField = jest.fn(() => edited);
  // The editor's undo stack: each step calls back.
  const history = ko.observable(0);
  const editor = {
    context: () => context,
    mailingId: 'mailing-1',
    emailCopy: () => [{ role: 'title', text: 'Les soldes' }],
    getSubject: () => 'Les soldes',
    subject: 'Les soldes',
    knownSubject() {
      return this.subject;
    },
    getPreheader: () => '',
    // As the other right panels name a block (ADR 0020).
    blockLabel: (blockId) =>
      blockId === 'ko_coverBlock_1' ? 'Cover · bloc 2' : 'Text',
    // The cover's text fields: one hidden by the rendering.
    textFieldsOf: () => [
      { path: 'titleText', role: 'title', hidden: false },
      { path: 'text', role: 'text', hidden: false },
      { path: 'buttonText', role: 'button', hidden: false },
      { path: 'imageAlt', role: 'alt', hidden: false },
      { path: 'subtitleText', role: 'title', hidden: true },
    ],
    onHistory(callback) {
      const subscription = history.subscribe(callback);
      return () => subscription.dispose();
    },
  };
  const panel = createAiPanel({
    ko,
    editor,
    api: { generate },
    isOpen,
    selection,
    fieldSelection,
    editedField,
    definitions,
  });
  // The user clicks in a field: the editor selects it, and it is being edited.
  const editField = (target, block) => {
    edited = target;
    selection(block);
    fieldSelection({});
  };
  // The focus leaves the field (to the panel), with no new selection.
  const blur = () => {
    edited = null;
  };
  return {
    panel,
    isOpen,
    selection,
    editor,
    editField,
    blur,
    history,
    editedField,
  };
}

const ids = (actions) => actions.map((action) => action.id);

describe('ai panel: the controller', () => {
  describe('opening it', () => {
    it('lists the actions of the whole email when nothing is selected', () => {
      const { panel, isOpen } = mount();
      isOpen(true);
      expect(panel.target()).toEqual({ kind: 'email' });
      expect(ids(panel.actions())).toEqual([
        'generate-subject',
        'generate-preheader',
        'correct-text',
      ]);
      expect(panel.session()).toBeNull();
    });

    it('opens a field’s single action directly, from its icon', () => {
      const { panel, isOpen } = mount();
      panel.openTarget({ kind: 'preheader' });
      expect(isOpen()).toBe(true);
      expect(panel.session().state.action).toBe('generate-preheader');
      expect(panel.sessionAction()).toEqual({
        id: 'generate-preheader',
        canApply: true,
      });
    });

    it('refuses an action its target does not offer', () => {
      const { panel } = mount();
      expect(panel.openAction('generate-subject', { kind: 'preheader' })).toBe(
        false
      );
      expect(panel.session()).toBeNull();
    });
  });

  describe('following the selection', () => {
    it('follows the selected block while it lists', () => {
      const { panel, isOpen, selection } = mount();
      isOpen(true);
      selection(COVER);
      expect(panel.target()).toEqual({
        kind: 'block',
        blockId: 'ko_coverBlock_1',
        blockType: 'coverBlock',
      });
      expect(ids(panel.targetActions())).toEqual(['correct-text']);
      selection(null);
      expect(panel.target()).toEqual({ kind: 'email' });
    });

    it('follows the field being edited, and offers « Corriger » on it', () => {
      const { panel, isOpen, editField } = mount();
      isOpen(true);
      const title = {
        kind: 'blockField',
        blockId: 'ko_coverBlock_1',
        blockType: 'coverBlock',
        field: 'titleText',
      };
      editField(title, COVER);
      expect(panel.target()).toEqual(title);
      expect(ids(panel.targetActions())).toEqual(['correct-text']);
    });

    // Board a2, decided on #1465: the field's actions, then its block's.
    it('offers a selected field’s block too, and names both', () => {
      const { panel, isOpen, editField } = mount();
      isOpen(true);
      editField(
        {
          kind: 'blockField',
          blockId: 'ko_coverBlock_1',
          blockType: 'coverBlock',
          field: 'titleText',
        },
        COVER
      );
      expect(ids(panel.targetActions())).toEqual(['correct-text']);
      expect(panel.blockTarget()).toEqual({
        kind: 'block',
        blockId: 'ko_coverBlock_1',
        blockType: 'coverBlock',
      });
      expect(ids(panel.blockActions())).toEqual(['correct-text']);
      expect(panel.targetNames()).toEqual({
        field: 'title',
        block: 'Cover · bloc 2',
        textFields: 4,
      });
    });

    it('offers a selected block’s actions alone, named as the other panels name it', () => {
      const { panel, isOpen, selection } = mount();
      isOpen(true);
      selection(COVER);
      expect(panel.blockTarget()).toBeNull();
      expect(panel.blockActions()).toEqual([]);
      expect(panel.targetNames()).toEqual({
        field: null,
        block: 'Cover · bloc 2',
        textFields: 4,
      });
    });

    it('offers no block for the subject or the preheader, which are in none', () => {
      const { panel, isOpen, selection } = mount();
      isOpen(true);
      selection(PREHEADER_BLOCK);
      expect(panel.blockTarget()).toBeNull();
      expect(panel.blockActions()).toEqual([]);
      expect(panel.targetNames()).toEqual({});
      panel.showList({ kind: 'subject' });
      expect(panel.blockActions()).toEqual([]);
      expect(panel.targetNames()).toEqual({});
    });

    it('opens the block’s action on the block, not on the field', () => {
      const { panel, isOpen, editField } = mount();
      isOpen(true);
      editField(
        {
          kind: 'blockField',
          blockId: 'ko_coverBlock_1',
          blockType: 'coverBlock',
          field: 'titleText',
        },
        COVER
      );
      expect(panel.openAction('correct-text', panel.blockTarget())).toBe(true);
      expect(panel.session().state.target).toEqual({
        kind: 'block',
        blockId: 'ko_coverBlock_1',
        blockType: 'coverBlock',
      });
    });

    it('keeps the field it followed when the focus moves to the panel', () => {
      const { panel, isOpen, editField, blur } = mount();
      isOpen(true);
      const title = {
        kind: 'blockField',
        blockId: 'ko_coverBlock_1',
        blockType: 'coverBlock',
        field: 'titleText',
      };
      editField(title, COVER);
      panel.openAction('correct-text', title);
      // « Toutes les actions »: the focus is in the panel now, not in the field.
      blur();
      panel.showList();
      expect(panel.target()).toEqual(title);
    });

    it('says nothing when a block is selected during an action on the whole email, which it is part of', () => {
      const { panel, selection } = mount();
      panel.openAction('correct-text');
      // « Aller au bloc » from the corrections of the whole email.
      selection(COVER);
      expect(panel.selectionChanged()).toBeNull();
    });

    it('says nothing when the element selected is the one the action is on', () => {
      const { panel, editField } = mount();
      const title = {
        kind: 'blockField',
        blockId: 'ko_coverBlock_1',
        blockType: 'coverBlock',
        field: 'titleText',
      };
      panel.openTarget(title);
      // A click back in the field being corrected.
      editField(title, COVER);
      expect(panel.selectionChanged()).toBeNull();
      // Another field of the same block is another element.
      editField({ ...title, field: 'longText' }, COVER);
      expect(panel.selectionChanged()).toEqual({
        ...title,
        field: 'longText',
      });
    });

    it('looks for the field being edited only while open, and when it opens', () => {
      const { panel, isOpen, editField, editedField } = mount();
      editedField.mockClear();
      const title = {
        kind: 'blockField',
        blockId: 'ko_coverBlock_1',
        blockType: 'coverBlock',
        field: 'titleText',
      };
      // Closed: every click in the canvas costs nothing.
      editField(title, COVER);
      editField(title, COVER);
      expect(editedField).not.toHaveBeenCalled();
      isOpen(true);
      expect(editedField).toHaveBeenCalledTimes(1);
      expect(panel.target()).toEqual(title);
      expect(ids(panel.targetActions())).toEqual(['correct-text']);
      // Open: it follows each click.
      editField(title, COVER);
      expect(editedField).toHaveBeenCalledTimes(3);
    });

    it('opens on what an icon names, not on the selection made while closed', () => {
      const { panel, isOpen, selection } = mount();
      selection(COVER);
      panel.openTarget({ kind: 'preheader' });
      expect(isOpen()).toBe(true);
      expect(panel.session().state.action).toBe('generate-preheader');
      expect(panel.selectionChanged()).toBeNull();
      // « Toutes les actions »: the selection, read when it opened.
      panel.showList();
      expect(panel.target()).toEqual(targetOfBlock(COVER));
    });

    it('offers the preheader’s actions on the block that holds it', () => {
      const { panel, isOpen, selection } = mount();
      isOpen(true);
      selection(PREHEADER_BLOCK);
      expect(ids(panel.targetActions())).toEqual(['generate-preheader']);
    });

    it('keeps the action under way, and says the selection changed only for an element with actions', () => {
      // A block with no action: the definitions without « Corriger ».
      const { panel, selection } = mount({
        definitions: ACTIONS.filter((action) => action.id !== 'correct-text'),
      });
      panel.openAction('generate-subject');
      selection(COVER);
      expect(panel.selectionChanged()).toBeNull();
      selection(PREHEADER_BLOCK);
      expect(panel.selectionChanged()).toEqual({ kind: 'preheader' });
      // A click on the background deselects: nothing new to offer.
      selection(null);
      expect(panel.selectionChanged()).toBeNull();
      expect(panel.session().state.action).toBe('generate-subject');
    });
  });

  describe('coming back to an action', () => {
    it('finds the action under way as it was when its icon is clicked again', async () => {
      const { panel, isOpen } = mount();
      panel.openTarget({ kind: 'subject' });
      const opened = panel.session();
      await opened.request({ brief: 'Ton enjoué' });
      isOpen(false);
      const notified = jest.fn();
      panel.session.subscribe(notified);
      panel.openTarget({ kind: 'subject' });
      expect(isOpen()).toBe(true);
      // The same steps, not drawn again: nothing tells the panel to start over.
      expect(notified).not.toHaveBeenCalled();
      expect(panel.session()).toBe(opened);
      expect(opened.state.brief).toBe('Ton enjoué');
      expect(opened.state.proposals).toHaveLength(1);
    });

    it('finds the same action from the list as from the field’s icon', () => {
      const { panel } = mount();
      panel.openTarget({ kind: 'subject' });
      const opened = panel.session();
      panel.showList();
      panel.openAction('generate-subject');
      expect(panel.session()).toBe(opened);
    });

    it('starts the preheader afresh once the subject it was built on changed', async () => {
      const { panel, editor } = mount();
      panel.openAction('generate-preheader');
      const onFirstSubject = panel.session();
      await onFirstSubject.request();
      panel.showList();
      panel.openAction('generate-preheader');
      expect(panel.session()).toBe(onFirstSubject);

      editor.subject = 'Dernier jour des soldes';
      panel.openAction('generate-preheader');
      expect(panel.session()).not.toBe(onFirstSubject);
      expect(panel.session().state.proposals).toEqual([]);
    });

    it('keeps the last session of each action, and the list keeps them all', async () => {
      const { panel } = mount();
      panel.openAction('generate-subject');
      const subject = panel.session();
      await subject.request({ brief: 'Court' });
      panel.openAction('generate-preheader');
      const preheader = panel.session();
      expect(preheader).not.toBe(subject);
      panel.showList();
      expect(panel.session()).toBeNull();
      panel.openAction('generate-subject');
      expect(panel.session()).toBe(subject);
      expect(subject.state.proposals).toHaveLength(1);
      panel.openAction('generate-preheader');
      expect(panel.session()).toBe(preheader);
    });

    it('keeps the proposals when the user goes to see the actions of the element selected since', async () => {
      const { panel, selection } = mount();
      panel.openAction('generate-subject');
      const subject = panel.session();
      await subject.request();
      selection(PREHEADER_BLOCK);
      panel.showList(panel.selectionChanged());
      expect(ids(panel.targetActions())).toEqual(['generate-preheader']);
      panel.openAction('generate-subject');
      expect(panel.session()).toBe(subject);
      expect(subject.state.proposals).toHaveLength(1);
    });

    it('lets a request left under way end in its own session, not the one shown', async () => {
      let answer;
      const generate = jest.fn(
        () =>
          new Promise((resolve) => {
            answer = resolve;
          })
      );
      const { panel } = mount({ generate });
      panel.openAction('generate-subject');
      const subject = panel.session();
      const asked = subject.request();
      panel.openAction('generate-preheader');
      const preheader = panel.session();
      answer(PROPOSALS);
      await asked;
      expect(panel.session()).toBe(preheader);
      expect(preheader.state.proposals).toEqual([]);
      panel.openAction('generate-subject');
      expect(panel.session()).toBe(subject);
      expect(subject.state.isLoading).toBe(false);
      expect(subject.state.proposals).toHaveLength(1);
    });
  });

  it('keeps the corrections of the whole email apart from those of a block', () => {
    const { panel } = mount();
    panel.openAction('correct-text');
    const email = panel.session();
    email.cancel = jest.fn();
    const onCover = targetOfBlock(COVER);
    panel.openAction('correct-text', onCover);
    const block = panel.session();
    expect(block).not.toBe(email);
    expect(email.cancel).not.toHaveBeenCalled();
    panel.showList();
    panel.openAction('correct-text');
    expect(panel.session()).toBe(email);
    panel.openAction('correct-text', onCover);
    expect(panel.session()).toBe(block);
  });

  describe('an action on a block', () => {
    const rewrite = {
      id: 'rewrite-block',
      family: 'proposals',
      feature: 'textGeneration',
      skill: 'redaction.reecriture',
      targets: ['block'],
      describe: () => ({ canApply: true }),
    };
    const context = { ...CONTEXT, skills: [...CONTEXT.skills, rewrite.skill] };

    it('opens on its target, which the session knows', () => {
      const { panel, isOpen, selection } = mount({
        context,
        definitions: [...ACTIONS, rewrite],
      });
      isOpen(true);
      selection(COVER);
      expect(panel.openAction('rewrite-block', panel.target())).toBe(true);
      expect(panel.session().state.action).toBe('rewrite-block');
      expect(panel.session().state.target).toEqual({
        kind: 'block',
        blockId: 'ko_coverBlock_1',
        blockType: 'coverBlock',
      });
    });

    it('starts afresh on another block, which is other work', () => {
      const { panel, selection } = mount({
        context,
        definitions: [...ACTIONS, rewrite],
      });
      selection(COVER);
      panel.openAction('rewrite-block', panel.target());
      const onCover = panel.session();
      panel.showList(targetOfBlock(block('textBlock', 'ko_textBlock_2')));
      panel.openAction('rewrite-block', panel.target());
      expect(panel.session()).not.toBe(onCover);
      expect(panel.session().state.target.blockId).toBe('ko_textBlock_2');
    });
  });

  it('refreshes the action under way after each step of the editor undo', () => {
    const { panel, history } = mount();
    panel.openTarget({
      kind: 'blockField',
      blockId: 'ko_coverBlock_1',
      blockType: 'coverBlock',
      field: 'titleText',
    });
    const refresh = jest.fn();
    panel.session().refresh = refresh;
    history(1);
    expect(refresh).toHaveBeenCalledTimes(1);
  });

  it('refreshes an action opened again: the undo moved while the list showed', () => {
    const { panel, history } = mount();
    const field = {
      kind: 'blockField',
      blockId: 'ko_coverBlock_1',
      blockType: 'coverBlock',
      field: 'titleText',
    };
    panel.openAction('correct-text', field);
    const left = panel.session();
    left.refresh = jest.fn();
    panel.showList(field);
    history(1);
    expect(left.refresh).not.toHaveBeenCalled();
    panel.openAction('correct-text', field);
    expect(panel.session()).toBe(left);
    expect(left.refresh).toHaveBeenCalledTimes(1);
  });

  describe('the action under way', () => {
    const title = {
      kind: 'blockField',
      blockId: 'ko_coverBlock_1',
      blockType: 'coverBlock',
      field: 'titleText',
    };

    it.each([
      ['going back to the list', (panel) => panel.showList()],
      [
        'opening another action',
        (panel) => panel.openAction('generate-subject'),
      ],
    ])(
      'stops, keeping what it found to come back to, when %s',
      (_label, leave) => {
        const { panel } = mount();
        panel.openTarget(title);
        const shown = panel.session();
        shown.stop = jest.fn();
        shown.cancel = jest.fn();
        leave(panel);
        expect(shown.stop).toHaveBeenCalled();
        expect(shown.cancel).not.toHaveBeenCalled();
        panel.openTarget(title);
        expect(panel.session()).toBe(shown);
      }
    );

    it.each([
      [
        'another target replaces it',
        (panel) => panel.openTarget({ ...title, field: 'longText' }),
      ],
      ['the panel is disposed of', (panel) => panel.dispose()],
    ])('is cancelled when %s', (_label, leave) => {
      const { panel } = mount();
      panel.openTarget(title);
      const cancel = jest.fn();
      panel.session().cancel = cancel;
      leave(panel);
      expect(cancel).toHaveBeenCalled();
    });

    it('stops, keeping what it found, when the panel closes', () => {
      const { panel, isOpen } = mount();
      panel.openTarget(title);
      const stop = jest.fn();
      panel.session().stop = stop;
      isOpen(false);
      expect(stop).toHaveBeenCalled();
      expect(panel.session()).not.toBeNull();
    });
  });

  it('lets go of the view model on dispose', () => {
    const { panel, isOpen, selection, history } = mount();
    panel.openTarget({ kind: 'preheader' });
    const refresh = jest.fn();
    panel.session().refresh = refresh;
    panel.dispose();
    history(1);
    expect(refresh).not.toHaveBeenCalled();
    panel.showList();
    isOpen(true);
    selection(COVER);
    expect(panel.target()).toEqual({ kind: 'email' });
  });
});
