/**
 * @jest-environment jsdom
 */
'use strict';

/**
 * The rephrasing of a text field as the user sees it (epic #1926, ADR 0043):
 * ask, read, pick, replace, undo. Seam: the steps component over a real
 * session.
 */

const { FIELD_TARGET, FIELDS } = require('../helpers/corrections-session');
const { mountSteps, version, settle } = require('../helpers/rephrasing-steps');

const ID = FIELD_TARGET.blockId;
const TITLE = FIELDS[ID][0].html;
const ANSWER = {
  versions: [
    version({ titleText: 'Demain, les {bold}soldes{/bold}' }),
    version({ titleText: 'Soldes : J-1' }, { newFigures: ['1'] }),
  ],
  dropped: 1,
};
const WARMER = 'input[value="warmer"]';
const FIRST = 'input[name="ai-rephrase-version"]';

let view;
const mount = (options) => {
  view = mountSteps(FIELD_TARGET, options);
  return view;
};
const shown = async (options) => {
  mount(options).api.generate.mockResolvedValue(ANSWER);
  await view.pick(WARMER);
  await view.press('generate');
};
const replaced = async () => {
  await shown();
  await view.pick(FIRST);
  await view.press('replace');
};
const title = () => view.editor.html[`${ID}:titleText`];

afterEach(() => view.unmount());

describe('rephrasing a field: asking', () => {
  it('shows the current text, and asks for an orientation or an instruction', async () => {
    mount();
    expect(view.text()).toContain('Les soldes commence demain');
    expect(view.footer()).toEqual(['generate (off)']);
    await view.write('textarea', 'Parle de demain');
    expect(view.footer()).toEqual(['generate']);
  });

  it('lets the user take the orientation back, to keep an instruction alone', async () => {
    mount();
    await view.pick(WARMER);
    expect(view.footer()).toEqual(['generate']);
    await view.pick('.ai-panel__orientations-head button');
    expect(view.one('input:checked')).toBeNull();
    expect(view.footer()).toEqual(['generate (off)']);
  });

  it('says at once that a field with an image cannot be rephrased', () => {
    mount({
      change: (editor) => {
        editor.html[`${ID}:titleText`] = '<p>Un <img src="a.png"> titre</p>';
      },
    });
    expect(view.text()).toContain('ai-rephrase-error-unsupported');
    expect(view.one('textarea')).toBeNull();
    expect(view.footer()).toEqual(['generate (off)']);
  });

  it('says why the request failed, and keeps what was asked', async () => {
    mount().api.generate.mockRejectedValue(new Error('Network'));
    await view.pick(WARMER);
    await view.press('generate');
    expect(view.one('[role="alert"]').textContent).toContain(
      'text-generation-error-network'
    );
    expect(view.one(WARMER).checked).toBe(true);
  });
});

describe('rephrasing a field: the versions', () => {
  it('shows them as the reader will read them, without a marker', async () => {
    await shown();
    expect(view.one('.ai-panel__marked-bold').textContent).toBe('soldes');
    expect(view.text()).not.toContain('{bold}');
    expect(view.text()).toContain('ai-rephrase-dropped-one');
    expect(view.announced).toContain('ai-rephrase-versions-count 2');
    expect(document.activeElement.id).toBe('ai-rephrase-versions');
  });

  it('marks the figures the text did not have', async () => {
    await shown();
    expect(view.text()).toContain('ai-rephrase-new-figures 1');
  });

  it('says a style set on a few words will be lost', async () => {
    await shown({
      change: (editor) => {
        editor.html[`${ID}:titleText`] =
          '<p>Les <span style="color:red">soldes</span> demain</p>';
      },
    });
    expect(view.text()).toContain('ai-rephrase-loses-style');
  });

  it('are kept while the request is changed, and when the new one fails', async () => {
    await shown();
    await view.pick('.ai-panel__asked button');
    expect(view.footer()).toEqual(['review', 'generate']);
    view.api.generate.mockRejectedValue(new Error('Network'));
    await view.pick('input[value="shorter"]');
    await view.press('generate');
    await view.press('review');
    expect(view.all('.ai-panel__proposal')).toHaveLength(2);
    // They still answer to what was asked for them.
    expect(view.one('.ai-panel__asked').textContent).toContain(
      'ai-rephrase-warmer'
    );
  });
});

describe('rephrasing a field: replacing', () => {
  it('waits for a version to be picked, then writes it and says so', async () => {
    await shown();
    expect(view.footer()).toEqual(['more', 'replace (off)']);
    await view.pick(FIRST);
    await view.press('replace');
    // No bold in the original gives the bold of the version nothing to copy.
    expect(title()).toBe('<p>Demain, les soldes</p>');
    expect(view.footer()).toEqual(['undo', 'done']);
    expect(document.activeElement.textContent).toContain(
      'ai-rephrase-replaced'
    );
  });

  it('writes nothing over an edit made since, and says it', async () => {
    await shown();
    await view.pick(FIRST);
    view.editor.edit(ID, 'titleText', '<p>À la main</p>');
    await view.press('replace');
    expect(title()).toBe('<p>À la main</p>');
    expect(document.activeElement.textContent).toContain('ai-rephrase-stale');
  });

  it('is undone by « Annuler », back to the versions', async () => {
    await replaced();
    await view.press('undo');
    expect(title()).toBe(TITLE);
    expect(view.all('.ai-panel__proposal')).toHaveLength(2);
    expect(view.announced).toContain('ai-panel-undone');
  });

  it('follows the undo and the redo of the editor', async () => {
    await replaced();
    view.editor.undo();
    await settle();
    expect(view.footer()).toEqual(['more', 'replace']);
    view.editor.redo();
    await settle();
    expect(view.footer()).toEqual(['undo', 'done']);
  });

  it('leaves the focus in the email after a Ctrl+Z made there', async () => {
    await replaced();
    const field = document.createElement('div');
    field.tabIndex = 0;
    document.body.appendChild(field);
    field.focus();
    view.editor.undo();
    await settle();
    expect(view.footer()).toEqual(['more', 'replace']);
    expect(view.announced).toContain('ai-panel-undone');
    expect(document.activeElement).toBe(field);
    view.editor.redo();
    await settle();
    expect(view.footer()).toEqual(['undo', 'done']);
    expect(document.activeElement).toBe(field);
  });

  it('does not undo over an edit made after it', async () => {
    await replaced();
    view.editor.edit(ID, 'titleText', '<p>À la main</p>');
    await view.press('undo');
    expect(title()).toBe('<p>À la main</p>');
    expect(view.text()).toContain('ai-rephrase-undo-changed');
  });

  it('starts from the new text once done', async () => {
    await replaced();
    const back = jest.fn();
    view.steps.$on('back', back);
    await view.press('done');
    expect(back).toHaveBeenCalled();
    expect(view.session.state.versions).toEqual([]);
    expect(view.session.state.applied).toBeNull();
  });
});

describe('rephrasing a field: the questions', () => {
  const QUESTIONS = [
    { question: 'Qu’y gagne le lecteur ?', hint: 'Un délai, un prix' },
    { question: 'Jusqu’à quand ?' },
  ];
  const asked = async () => {
    mount()
      .api.generate.mockResolvedValueOnce({
        questions: QUESTIONS,
        versions: [],
      })
      .mockResolvedValue(ANSWER);
    await view.pick(WARMER);
    await view.press('generate');
  };

  it('take the place of the versions, each with its own field', async () => {
    await asked();
    expect(view.all('.ai-panel__question label')).toHaveLength(2);
    expect(view.text()).toContain('Un délai, un prix');
    expect(view.all('.ai-panel__proposal')).toHaveLength(0);
    expect(view.footer()).toEqual(['skip', 'answer (off)']);
    expect(document.activeElement.textContent).toContain(
      'ai-rephrase-questions-title'
    );
  });

  it('are answered in part, then the versions show', async () => {
    await asked();
    await view.write('#ai-rephrase-answer-1', 'Dimanche');
    await view.press('answer');
    expect(view.api.generate.mock.calls[1][1].answers).toEqual([
      { question: 'Jusqu’à quand ?', answer: 'Dimanche' },
    ]);
    expect(view.all('.ai-panel__proposal')).toHaveLength(2);
  });

  it('keep the answers typed when the request fails', async () => {
    await asked();
    await view.write('#ai-rephrase-answer-0', 'Livré en 24 h');
    view.api.generate.mockRejectedValueOnce(new Error('Network'));
    await view.press('answer');
    expect(view.one('#ai-rephrase-answer-0').value).toBe('Livré en 24 h');
    expect(view.one('[role="alert"]')).not.toBeNull();
  });

  it('let the user change the request instead', async () => {
    await asked();
    await view.pick('.ai-panel__ways button');
    expect(view.one(WARMER).checked).toBe(true);
    expect(view.footer()).toEqual(['generate']);
  });
});
