'use strict';

/**
 * Acceptance tests of the rephrasing (epic #1926, ADR 0043): its steps in the AI panel,
 * from the request to one step of the editor's undo.
 *
 * Seam: the action's session, over a mocked API and a fake editor.
 */

const {
  FIELD_TARGET,
  BLOCK_TARGET,
  FIELDS,
  fakeEditor,
} = require('../helpers/corrections-session');
const {
  createActionSession,
} = require('../../../packages/editor/src/js/ext/ai-panel/action-session');

const ID = BLOCK_TARGET.blockId;
const COPY_ID = 'ko_textBlock_4';

const TITLE_HTML = FIELDS[ID][0].html;
const TEXT_HTML = FIELDS[ID][1].html;

const versionOf = (texts, leftOut = []) => ({
  angle: 'Chaleureux',
  fields: Object.entries(texts).map(([path, text]) => ({
    path,
    text,
    newFigures: [],
  })),
  leftOut,
});

const NEW_TITLE = 'Demain, les soldes';
const NEW_TEXT = 'Faites-vous plaisir : {bold}-30 %{/bold} sur la collection';
const BLOCK_ANSWER = {
  versions: [versionOf({ titleText: NEW_TITLE, longText: NEW_TEXT })],
  dropped: 0,
};
const FIELD_ANSWER = {
  versions: [
    versionOf({ titleText: NEW_TITLE }),
    versionOf({ titleText: 'Les soldes, c’est demain' }),
    versionOf({ titleText: 'Rendez-vous demain' }),
  ],
  dropped: 0,
};
const QUESTIONS = [
  { question: 'Qu’est-ce que le lecteur y gagne ?', hint: '' },
];

let api;
let editor;
let open;

beforeEach(() => {
  api = { generate: jest.fn() };
  editor = fakeEditor();
  editor.emailCopy = () => [{ role: 'title', text: 'Les soldes' }];
  editor.canDuplicateBlock = () => true;
  editor.blockContent = (blockId) =>
    JSON.stringify(
      FIELDS[ID].map(({ path }) => editor.html[`${blockId}:${path}`])
    );
  editor.duplicateBlock = (blockId) => {
    editor.calls.push(['duplicateBlock', blockId]);
    FIELDS[blockId].forEach(({ path }) => {
      editor.html[`${COPY_ID}:${path}`] = editor.html[`${blockId}:${path}`];
    });
    return COPY_ID;
  };
  open = (target) =>
    createActionSession({ action: 'rephrase-text', target, api, editor });
});

const html = (path, blockId = ID) => editor.html[`${blockId}:${path}`];
const steps = () => editor.calls.map(([name]) => name);

describe('rephrasing: a text field', () => {
  it('sends the field with its markers, the orientation and the instruction', async () => {
    api.generate.mockResolvedValue(FIELD_ANSWER);
    await open(FIELD_TARGET).request({
      orientation: 'warmer',
      instruction: 'Parle de demain',
    });
    const [route, body] = api.generate.mock.calls[0];
    expect(route).toBe('rephrasings');
    expect(body).toMatchObject({
      mailingId: 'm1',
      target: FIELD_TARGET,
      fields: [
        {
          path: 'titleText',
          role: 'title',
          text: 'Les soldes commence demain',
        },
      ],
      orientation: 'warmer',
      instruction: 'Parle de demain',
    });
    expect(body.answers).toBeUndefined();
  });

  it('writes nothing before the user applies', async () => {
    api.generate.mockResolvedValue(FIELD_ANSWER);
    const session = open(FIELD_TARGET);
    await session.request({ orientation: 'warmer' });
    session.select(1);
    expect(session.state.versions).toHaveLength(3);
    expect(html('titleText')).toBe(TITLE_HTML);
    expect(editor.calls).toEqual([]);
  });

  it('replaces the text with the version picked, its look kept', async () => {
    api.generate.mockResolvedValue(FIELD_ANSWER);
    const session = open(FIELD_TARGET);
    await session.request({ orientation: 'warmer' });
    session.select(1);
    session.replace();
    expect(html('titleText')).toBe('<p>Les soldes, c’est demain</p>');
  });

  it('never offers to duplicate', async () => {
    expect(open(FIELD_TARGET).canDuplicate()).toBe(false);
  });

  it('sends back the versions seen when asked for others', async () => {
    api.generate.mockResolvedValue(FIELD_ANSWER);
    const session = open(FIELD_TARGET);
    await session.request({ orientation: 'warmer' });
    await session.requestMore();
    expect(api.generate.mock.calls[1][1]).toMatchObject({
      orientation: 'warmer',
      avoid: [NEW_TITLE, 'Les soldes, c’est demain', 'Rendez-vous demain'],
    });
  });

  it('asks for others of what is shown, after another request failed', async () => {
    api.generate.mockResolvedValueOnce(FIELD_ANSWER);
    api.generate.mockRejectedValueOnce(new Error('Network'));
    api.generate.mockResolvedValueOnce({ versions: [], questions: QUESTIONS });
    api.generate.mockResolvedValueOnce(FIELD_ANSWER);
    const session = open(FIELD_TARGET);
    await session.request({ orientation: 'warmer' });
    await session.request({ orientation: 'shorter' });
    await session.requestMore();
    await session.answer(['Un cadeau']);
    const [, failed, more, answered] = api.generate.mock.calls.map(
      ([, body]) => body
    );
    expect(failed.avoid).toBeUndefined();
    expect(more).toMatchObject({
      orientation: 'warmer',
      avoid: [NEW_TITLE, 'Les soldes, c’est demain', 'Rendez-vous demain'],
    });
    expect(answered).toMatchObject({
      orientation: 'warmer',
      avoid: more.avoid,
    });
  });

  it('keeps the versions shown when the request for others fails', async () => {
    api.generate.mockResolvedValueOnce(FIELD_ANSWER);
    api.generate.mockRejectedValueOnce(new Error('Network'));
    const session = open(FIELD_TARGET);
    await session.request({ orientation: 'warmer' });
    await session.requestMore();
    expect(session.state.error).toBeTruthy();
    expect(session.state.versions).toHaveLength(3);
  });

  it('does not overwrite an edit made since the request', async () => {
    api.generate.mockResolvedValue(FIELD_ANSWER);
    const session = open(FIELD_TARGET);
    await session.request({ orientation: 'warmer' });
    session.select(0);
    editor.html[`${ID}:titleText`] = '<p>Corrigé à la main</p>';
    expect(session.replace()).toBe(false);
    expect(html('titleText')).toBe('<p>Corrigé à la main</p>');
  });
});

describe('rephrasing: the questions', () => {
  const asked = async () => {
    api.generate.mockResolvedValueOnce({ questions: QUESTIONS, versions: [] });
    api.generate.mockResolvedValueOnce(FIELD_ANSWER);
    const session = open(FIELD_TARGET);
    await session.request({ orientation: 'reader-benefit' });
    return session;
  };

  it('shows the questions in place of the versions', async () => {
    const session = await asked();
    expect(session.state.questions).toEqual(QUESTIONS);
    expect(session.state.versions).toEqual([]);
  });

  it('sends the answers with the same request, then shows the versions', async () => {
    const session = await asked();
    await session.answer(['Livré en 24 h']);
    expect(api.generate.mock.calls[1][1]).toMatchObject({
      orientation: 'reader-benefit',
      answers: [{ question: QUESTIONS[0].question, answer: 'Livré en 24 h' }],
    });
    expect(session.state.questions).toEqual([]);
    expect(session.state.versions).toHaveLength(3);
  });

  it('leaves out a question left blank', async () => {
    const session = await asked();
    await session.answer(['  ']);
    expect(api.generate.mock.calls[1][1].answers).toEqual([]);
  });

  it('goes on without answering', async () => {
    const session = await asked();
    await session.skipQuestions();
    expect(api.generate.mock.calls[1][1].answers).toEqual([]);
    expect(session.state.versions).toHaveLength(3);
  });

  it('keeps the answers for the versions asked after', async () => {
    const session = await asked();
    await session.answer(['Livré en 24 h']);
    api.generate.mockResolvedValueOnce(FIELD_ANSWER);
    await session.requestMore();
    expect(api.generate.mock.calls[2][1].answers).toEqual([
      { question: QUESTIONS[0].question, answer: 'Livré en 24 h' },
    ]);
  });
});

describe('rephrasing: a block', () => {
  const ready = async (answer = BLOCK_ANSWER) => {
    api.generate.mockResolvedValue(answer);
    const session = open(BLOCK_TARGET);
    await session.request({ orientation: 'warmer' });
    return session;
  };

  it('sends its visible texts, without hidden, sample and alternative ones', async () => {
    await ready();
    expect(
      api.generate.mock.calls[0][1].fields.map((field) => field.path)
    ).toEqual(['titleText', 'longText']);
  });

  it('replaces every rewritten field in one step of the undo', async () => {
    const session = await ready();
    session.replace();
    expect(html('titleText')).toBe('<p>Demain, les soldes</p>');
    expect(html('longText')).toBe(
      '<p>Faites-vous plaisir : <strong>-30 %</strong> sur la collection</p>'
    );
    expect(steps()).toEqual([
      'startMultiple',
      'writeField',
      'writeField',
      'stopMultiple',
    ]);
  });

  it('keeps the text of a field the user unticked', async () => {
    const session = await ready();
    session.toggleField('longText');
    session.replace();
    expect(html('titleText')).toBe('<p>Demain, les soldes</p>');
    expect(html('longText')).toBe(TEXT_HTML);
  });

  it('has nothing to apply once every field is unticked', async () => {
    const session = await ready();
    session.toggleField('titleText');
    session.toggleField('longText');
    expect(session.canApply()).toBe(false);
  });

  it('names the field left out for a broken rule, which keeps its text', async () => {
    const session = await ready({
      versions: [
        versionOf({ titleText: NEW_TITLE }, [
          { path: 'longText', rule: 'link' },
        ]),
      ],
      dropped: 0,
    });
    expect(session.state.versions[0].leftOut).toEqual([
      { path: 'longText', rule: 'link' },
    ]);
    session.replace();
    expect(html('longText')).toBe(TEXT_HTML);
  });
});

describe('rephrasing: duplicating a block', () => {
  const ready = async () => {
    api.generate.mockResolvedValue(BLOCK_ANSWER);
    const session = open(BLOCK_TARGET);
    await session.request({ orientation: 'warmer' });
    return session;
  };

  it('writes the version in the copy, and leaves the original as it is', async () => {
    const session = await ready();
    session.toggleField('longText');
    session.duplicate();
    expect(html('titleText')).toBe(TITLE_HTML);
    expect(html('titleText', COPY_ID)).toBe('<p>Demain, les soldes</p>');
    expect(html('longText', COPY_ID)).toBe(TEXT_HTML);
  });

  it('is one step of the undo, the copy included', async () => {
    const session = await ready();
    session.duplicate();
    expect(steps()).toEqual([
      'startMultiple',
      'duplicateBlock',
      'writeField',
      'writeField',
      'stopMultiple',
    ]);
  });

  it('is not offered for a fixed block of the template', () => {
    editor.canDuplicateBlock = () => false;
    expect(open(BLOCK_TARGET).canDuplicate()).toBe(false);
  });
});

describe('rephrasing: where the action is offered', () => {
  const {
    availableActions,
  } = require('../../../packages/editor/src/js/ext/ai-panel/action-registry');
  const ON = {
    textGeneration: true,
    skills: ['redaction.reformulation'],
    hasSubject: true,
    hasSubjectField: true,
    hasPreheaderField: true,
    blockHasText: () => true,
  };
  const ids = (target, context = ON) =>
    availableActions(target, context).actions.map((action) => action.id);

  it('is offered on a text field, not on the subject nor the preheader', () => {
    expect(ids(FIELD_TARGET)).toEqual(['rephrase-text']);
    expect(ids({ kind: 'subject' })).toEqual([]);
    expect(ids({ kind: 'preheader' })).toEqual([]);
  });

  it('is offered on a block with text, not on the whole email', () => {
    expect(ids(BLOCK_TARGET)).toEqual(['rephrase-text']);
    expect(ids(BLOCK_TARGET, { ...ON, blockHasText: () => false })).toEqual([]);
    expect(ids({ kind: 'email' })).toEqual([]);
  });

  it('is hidden while the skill is not open to the company', () => {
    expect(ids(FIELD_TARGET, { ...ON, skills: [] })).toEqual([]);
  });
});
