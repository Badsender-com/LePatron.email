'use strict';

/**
 * Acceptance tests of the mailbox summary simulation (epic #1879, ADR 0042):
 * where the action is offered, and its steps outside any component.
 *
 * Seams: the action registry, a pure function, and a session per action over
 * a mocked API and a mocked editor. The action belongs to the analysis family:
 * run, read, run again. Nothing is ever written into the email, nothing is
 * stored.
 */

const SKILL = 'qc.simulation-resume';
const ACTION = 'simulate-mailbox-summary';

const ON = {
  textGeneration: true,
  skills: [
    'redaction.objet',
    'redaction.pre-header',
    'redaction.correction',
    SKILL,
  ],
  hasSubject: true,
  hasSubjectField: true,
  hasPreheaderField: true,
  blockHasText: () => true,
};

const READING = {
  subject: '-20 % sur une sélection de manteaux',
  preheader: 'Jusqu’au dimanche 7 mars',
  blocks: [
    {
      role: 'title',
      area: 'body',
      read: true,
      position: { third: 'first', button: 'before' },
      text: '-20 % sur une sélection de manteaux',
    },
    {
      role: 'button',
      area: 'body',
      read: true,
      main: true,
      position: { third: 'last' },
      text: 'Je commande',
    },
  ],
};

const RESULT = {
  emailLanguage: 'fr',
  verifiedOn: '2026-12-20',
  simulations: [
    {
      restitution: 'apple-mail-list',
      text: '-20 % sur les manteaux.',
      understoodAction: null,
    },
    {
      restitution: 'apple-mail-open',
      text: 'Les manteaux sont à -20 %.',
      understoodAction: 'Commander',
    },
    {
      restitution: 'gmail',
      text: 'Manteaux à -20 %, avec un lien pour commander.',
      understoodAction: 'Commander',
    },
    {
      restitution: 'outlook',
      text: 'L’email annonce -20 % sur les manteaux.',
      understoodAction: 'Commander',
    },
  ],
  factsAtRisk: [],
  unread: [],
  limits: [],
};

function fakeEditor(overrides = {}) {
  let reading = READING;
  const calls = [];
  return {
    calls,
    mailingId: 'm1',
    emailReading: () => reading,
    changeReading: (next) => {
      reading = next;
    },
    setSubject: (value) => calls.push(['setSubject', value]),
    setPreheader: (value) => calls.push(['setPreheader', value]),
    startMultiple: () => calls.push(['startMultiple']),
    ...overrides,
  };
}

// Turned on by #1881 (run the simulation and read the four summaries)
describe('ai panel: the mailbox summary simulation is offered', () => {
  let availableActions;

  beforeAll(() => {
    ({
      availableActions,
    } = require('../../../packages/editor/src/js/ext/ai-panel/action-registry'));
  });

  const ids = (result) => result.actions.map((action) => action.id);

  it('is offered on the whole email, after the text actions', () => {
    expect(ids(availableActions({ kind: 'email' }, ON))).toEqual([
      'generate-subject',
      'generate-preheader',
      'correct-text',
      ACTION,
    ]);
  });

  it('is not offered on a field or a block: it reads the whole email', () => {
    [
      { kind: 'subject' },
      { kind: 'preheader' },
      { kind: 'block', blockId: 'ko_textBlock_3', blockType: 'textBlock' },
    ].forEach((target) =>
      expect(ids(availableActions(target, ON))).not.toContain(ACTION)
    );
  });

  it('is not offered where its skill does not run for the company', () => {
    const context = {
      ...ON,
      skills: ON.skills.filter((skill) => skill !== SKILL),
    };
    expect(ids(availableActions({ kind: 'email' }, context))).not.toContain(
      ACTION
    );
  });

  it('is not offered where text generation is off, or to a user who may not edit the content', () => {
    expect(
      availableActions({ kind: 'email' }, { ...ON, textGeneration: false })
    ).toEqual({ actions: [], opens: 'none' });
  });
});

// Turned on by #1881 (run the simulation and read the four summaries)
describe('ai panel: the steps of the mailbox summary simulation', () => {
  let createActionSession;
  let api;
  let editor;
  let session;

  beforeAll(() => {
    ({
      createActionSession,
    } = require('../../../packages/editor/src/js/ext/ai-panel/action-session'));
  });

  beforeEach(() => {
    api = { generate: jest.fn() };
    editor = fakeEditor();
    session = createActionSession({ action: ACTION, api, editor });
  });

  it('asks for the simulation with the email reading the editor measured', async () => {
    api.generate.mockResolvedValue(RESULT);
    await session.request();
    expect(api.generate).toHaveBeenCalledWith('mailbox-summary', {
      mailingId: 'm1',
      reading: READING,
    });
  });

  it('is running while it waits, then holds the result to read', async () => {
    let release;
    api.generate.mockReturnValue(
      new Promise((resolve) => {
        release = resolve;
      })
    );
    const pending = session.request();
    expect(session.state.isLoading).toBe(true);
    release(RESULT);
    await pending;
    expect(session.state.isLoading).toBe(false);
    expect(session.state.result).toEqual(RESULT);
  });

  it('says the email has no text a mailbox reads, and asks nothing', async () => {
    editor.changeReading({
      blocks: [{ role: 'image', area: 'body', read: false, alt: '' }],
    });
    await session.request();
    expect(session.state.error).toBe('mailbox-summary-empty-email');
    expect(api.generate).not.toHaveBeenCalled();
  });

  it('says the simulation is unavailable when the server refuses it, and keeps no result', async () => {
    api.generate.mockRejectedValue({
      response: {
        status: 503,
        data: { message: 'TEXT_GENERATION_UNAVAILABLE' },
      },
    });
    await session.request();
    expect(session.state.error).toBeTruthy();
    expect(session.state.result).toBeNull();
  });

  it('keeps the last result to read when running again fails', async () => {
    api.generate.mockResolvedValueOnce(RESULT);
    await session.request();
    editor.changeReading({ ...READING, subject: 'Un autre objet' });
    api.generate.mockRejectedValueOnce(new Error('network'));
    await session.request();
    expect(session.state.error).toBeTruthy();
    expect(session.state.result).toEqual(RESULT);
    expect(session.state.stale).toBe(true);
  });

  it('sends the beginning of an email too long for a request, and says so', async () => {
    api.generate.mockResolvedValue(RESULT);
    editor.changeReading({
      ...READING,
      blocks: [
        { role: 'text', area: 'body', read: true, text: 'a'.repeat(5001) },
      ],
    });
    await session.request();
    const [, { reading }] = api.generate.mock.calls[0];
    expect(reading.blocks[0].text).toHaveLength(5000);
    expect(session.state.isCut).toBe(true);
    // The email itself did not change.
    expect(session.state.stale).toBe(false);
  });

  it('never writes into the email', async () => {
    api.generate.mockResolvedValue(RESULT);
    await session.request();
    expect(editor.calls).toEqual([]);
    expect(session.apply).toBeUndefined();
  });

  it('runs again on demand, the new result replacing the old one', async () => {
    api.generate
      .mockResolvedValueOnce(RESULT)
      .mockResolvedValueOnce({ ...RESULT, limits: ['Une limite'] });
    await session.request();
    await session.request();
    expect(api.generate).toHaveBeenCalledTimes(2);
    expect(session.state.result.limits).toEqual(['Une limite']);
  });
});

// Turned on by #1885 (the panel says the email changed since the simulation)
describe('ai panel: a simulation of an email that changed since', () => {
  let createActionSession;
  let api;
  let editor;
  let session;

  beforeAll(() => {
    ({
      createActionSession,
    } = require('../../../packages/editor/src/js/ext/ai-panel/action-session'));
  });

  beforeEach(async () => {
    api = { generate: jest.fn().mockResolvedValue(RESULT) };
    editor = fakeEditor();
    session = createActionSession({ action: ACTION, api, editor });
    await session.request();
  });

  it('is current while the email reads the same', () => {
    expect(session.isStale()).toBe(false);
  });

  it.each([
    [
      'a text',
      {
        ...READING,
        blocks: [
          { ...READING.blocks[0], text: 'Autre titre' },
          READING.blocks[1],
        ],
      },
    ],
    ['the subject', { ...READING, subject: 'Un autre objet' }],
    ['the preheader', { ...READING, preheader: 'Un autre préheader' }],
    [
      'an image',
      {
        ...READING,
        blocks: [
          ...READING.blocks,
          { role: 'image', area: 'body', read: false, alt: '' },
        ],
      },
    ],
  ])('is stale once %s changed', (_label, changed) => {
    editor.changeReading(changed);
    expect(session.isStale()).toBe(true);
  });

  it('is stale when the email changed during the request', async () => {
    api.generate.mockImplementation(async () => {
      editor.changeReading({ ...READING, subject: 'Un autre objet' });
      return RESULT;
    });
    await session.request();
    expect(session.state.stale).toBe(true);
  });

  it('is current again once run on the changed email', async () => {
    editor.changeReading({ ...READING, subject: 'Un autre objet' });
    await session.request();
    expect(session.isStale()).toBe(false);
  });
});
