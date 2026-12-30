/**
 * @jest-environment jsdom
 */
'use strict';

/**
 * Acceptance tests of the mailbox summary simulation (epic #1879, ADR 0042):
 * the steps of an analysis action as the user sees them. Run, wait, read the
 * cards, run again; nothing to pick, nothing to apply.
 *
 * Seam: the steps component, over a real session and a mocked API. The fixed
 * labels (the warning, the display conditions) are asserted through the
 * labels the component reads, never through their wording.
 */

const Vue = require('vue/dist/vue.common');

Vue.config.productionTip = false;
Vue.config.devtools = false;

const ACTION = 'simulate-mailbox-summary';

// Each key renders as itself, so that a test reads which label is shown.
const t = (key) => key;

const READING = {
  subject: '-20 % sur une sélection de manteaux',
  blocks: [
    {
      role: 'title',
      area: 'body',
      read: true,
      position: { third: 'first' },
      text: '-20 % sur une sélection de manteaux',
    },
  ],
};

const SIMULATIONS = [
  {
    restitution: 'apple-mail-list',
    lead: 'Résumé de la ligne Apple',
    understoodAction: null,
  },
  {
    restitution: 'apple-mail-open',
    lead: 'Résumé Apple à l’ouverture',
    understoodAction: 'Commander',
  },
  {
    restitution: 'gmail',
    points: [
      'Première puce Gmail',
      'Deuxième puce Gmail',
      'Troisième puce Gmail',
    ],
    understoodAction: 'Commander',
  },
  {
    restitution: 'outlook',
    lead: 'Résumé Outlook',
    points: ['Puce Outlook'],
    understoodAction: 'Commander avec le code',
  },
];

const RESULT = {
  emailLanguage: 'fr',
  verifiedOn: '2026-12-20',
  simulations: SIMULATIONS,
  keyFacts: [],
  factsAtRisk: [],
  unread: [],
  limits: [],
};

let createActionSession;
let definitionOf;
let AiAnalysisSteps;

function loadModules() {
  // Required here, not at the top of the file: the component doesn't exist
  // until #1881 ships it, and a top-level require would break the suite.
  ({
    createActionSession,
  } = require('../../../packages/editor/src/js/ext/ai-panel/action-session'));
  ({
    definitionOf,
  } = require('../../../packages/editor/src/js/ext/ai-panel/actions'));
  ({
    AiAnalysisSteps,
  } = require('../../../packages/editor/src/js/vue/components/ai-panel/ai-analysis-steps'));
}

let reading;
let api;
let steps;
let session;

function mount() {
  session = createActionSession({
    action: ACTION,
    api,
    editor: { mailingId: 'm1', emailReading: () => reading },
  });
  Vue.observable(session.state);
  steps = new AiAnalysisSteps({
    propsData: {
      vm: { t },
      session,
      action: { id: ACTION },
      labelsOf: (id) => definitionOf(id).labels,
    },
  }).$mount();
  document.body.appendChild(steps.$el);
  return steps;
}

const settle = async () => {
  await new Promise((resolve) => setTimeout(resolve));
  await Vue.nextTick();
};
const text = () => steps.$el.textContent;
const footButton = (id) =>
  steps.footerButtons.find((button) => button.id === id);
const run = async (result = RESULT) => {
  api.generate.mockResolvedValue(result);
  steps.onFooter(steps.footerButtons.find((b) => /^run/.test(b.id)).id);
  await settle();
};

beforeEach(() => {
  reading = READING;
  api = { generate: jest.fn() };
});

afterEach(() => {
  if (steps) steps.$destroy();
  steps = null;
  document.body.innerHTML = '';
});

// Turned on by #1881 (run the simulation and read the four summaries)
describe('ai panel: the steps of an analysis, run and read', () => {
  beforeAll(loadModules);

  it('starts on a run button and the warning that this is a simulation', () => {
    mount();
    expect(footButton('run')).toEqual(
      expect.objectContaining({ primary: true })
    );
    expect(text()).toContain(definitionOf(ACTION).labels.warning);
  });

  it('says it is running while it waits, and offers no second run', async () => {
    mount();
    api.generate.mockReturnValue(new Promise(() => {}));
    steps.onFooter('run');
    await Vue.nextTick();
    expect(text()).toContain(definitionOf(ACTION).labels.running);
    expect(steps.footerButtons).toEqual([]);
  });

  it('shows one card per restitution, in order, each with its summary and understood action', async () => {
    mount();
    await run();
    const cards = [...steps.$el.querySelectorAll('[data-restitution]')];
    expect(cards.map((card) => card.dataset.restitution)).toEqual([
      'apple-mail-list',
      'apple-mail-open',
      'gmail',
      'outlook',
    ]);
    expect(cards[3].textContent).toContain('Résumé Outlook');
    expect(cards[3].textContent).toContain('Commander avec le code');
  });

  // Turned on by #1893 (each summary in its mailbox's shape)
  it('draws each summary the way its mailbox shows it', async () => {
    mount();
    await run();
    const [appleList, appleOpen, gmail, outlook] = steps.$el.querySelectorAll(
      '[data-restitution]'
    );
    // Apple's list line: the subject, and the summary in place of the preheader.
    const line = appleList.querySelector('[data-shape="inbox-line"]');
    expect(line.textContent).toContain(READING.subject);
    expect(line.textContent).toContain('Résumé de la ligne Apple');
    expect(
      appleOpen.querySelector('[data-shape="on-open"]').textContent
    ).toContain('Résumé Apple à l’ouverture');
    const bullets = gmail.querySelectorAll('[data-shape="summary-card"] li');
    expect([...bullets].map((li) => li.textContent.trim())).toEqual([
      'Première puce Gmail',
      'Deuxième puce Gmail',
      'Troisième puce Gmail',
    ]);
    const pane = outlook.querySelector('[data-shape="copilot"]');
    expect(pane.textContent).toContain('Résumé Outlook');
    expect(pane.querySelectorAll('li')).toHaveLength(1);
  });

  it('says a summary lets the reader understand no action, when it does not', async () => {
    mount();
    await run();
    const [appleList] = steps.$el.querySelectorAll('[data-restitution]');
    expect(appleList.textContent).toContain(
      definitionOf(ACTION).labels.noAction
    );
  });

  it('keeps the warning above the result', async () => {
    mount();
    await run();
    expect(text()).toContain(definitionOf(ACTION).labels.warning);
  });

  it('says to screen readers that the simulation is ready, or stops saying it runs when it fails', async () => {
    mount();
    const said = [];
    steps.$on('announce', (message) => said.push(message));
    await run();
    const { labels } = definitionOf(ACTION);
    expect(said).toEqual([labels.running, labels.done]);
    said.length = 0;
    api.generate.mockRejectedValue(new Error('network'));
    steps.onFooter('run-again');
    await settle();
    // The error is an alert of its own: the running message is only taken back.
    expect(said).toEqual([labels.running, '']);
  });

  it('offers to run again once the result is read, and offers nothing to apply', async () => {
    mount();
    await run();
    expect(footButton('apply')).toBeUndefined();
    // The foot of every AI action: the main button last, at the right.
    expect(steps.footerButtons.map(({ id }) => id)).toEqual([
      'run-again',
      'done',
    ]);
    expect(footButton('run-again').primary).toBeUndefined();
    expect(footButton('run-again').icon).toBe('lucide-refresh-cw');
    expect(footButton('done').primary).toBe(true);
  });

  it('moves the focus to the progress, then to what the result says overall', async () => {
    mount();
    let answer;
    api.generate.mockReturnValue(
      new Promise((resolve) => {
        answer = resolve;
      })
    );
    steps.onFooter('run');
    await settle();
    expect(document.activeElement.textContent).toContain(
      definitionOf(ACTION).labels.running
    );
    answer(RESULT);
    await settle();
    expect(document.activeElement.classList).toContain('qc-status--ready');
  });

  it('moves the focus to the error when the run fails', async () => {
    mount();
    api.generate.mockRejectedValue(new Error('network'));
    steps.onFooter('run');
    await settle();
    expect(document.activeElement.getAttribute('role')).toBe('alert');
  });

  it('leaves the focus to the user who went on writing meanwhile', async () => {
    mount();
    const field = document.createElement('input');
    document.body.appendChild(field);
    let answer;
    api.generate.mockReturnValue(
      new Promise((resolve) => {
        answer = resolve;
      })
    );
    steps.onFooter('run');
    await settle();
    field.focus();
    answer(RESULT);
    await settle();
    expect(document.activeElement).toBe(field);
  });

  it('goes back to the list of actions once done, without another run', async () => {
    mount();
    await run();
    const back = jest.fn();
    steps.$on('back', back);
    steps.onFooter('done');
    expect(back).toHaveBeenCalledTimes(1);
    expect(api.generate).toHaveBeenCalledTimes(1);
  });

  it('says an error in the status card of the panels, as an alert', async () => {
    mount();
    api.generate.mockRejectedValue(new Error('network'));
    steps.onFooter('run');
    await settle();
    const alert = steps.$el.querySelector('[role="alert"]');
    expect(alert.classList.contains('qc-status--blocking')).toBe(true);
    expect(footButton('run')).toBeTruthy();
  });
});

// Turned on by #1882 (what is not read and where each block sits)
describe('ai panel: the steps of an analysis, what is not read', () => {
  beforeAll(loadModules);

  it('lists what the mailboxes do not read, folded', async () => {
    mount();
    await run({
      ...RESULT,
      unread: [
        { content: 'Le logo d’en-tête', information: 'Le nom de la marque' },
      ],
    });
    const unread = steps.$el.querySelector('[data-section="unread"]');
    expect(unread.tagName).toBe('DETAILS');
    expect(unread.open).toBe(false);
    expect(unread.textContent).toContain('Le logo d’en-tête');
  });
});

// Turned on by #1883 (the facts at risk, and the rule that fixes each)
describe('ai panel: the steps of an analysis, the facts at risk', () => {
  beforeAll(loadModules);

  const FACT = {
    fact: 'Dès 100 € d’achat',
    risk: 'left-out',
    advice: 'Remontez « dès 100 € d’achat » avant le bouton.',
    mailboxes: ['apple-mail', 'gmail'],
    rules: [
      {
        id: 'conditions-pres-de-l-offre',
        title: 'Les conditions près de l’offre',
      },
    ],
  };

  it('shows one card per fact at risk, with its risk, its advice, its mailboxes and the rule that fixes it', async () => {
    mount();
    await run({ ...RESULT, factsAtRisk: [FACT] });
    const [card] = steps.$el.querySelectorAll('[data-fact-at-risk]');
    expect(card.textContent).toContain('Dès 100 € d’achat');
    expect(card.textContent).toContain(
      definitionOf(ACTION).labels.risks['left-out']
    );
    expect(card.textContent).toContain(
      'Remontez « dès 100 € d’achat » avant le bouton.'
    );
    expect(card.textContent).toContain('Les conditions près de l’offre');
  });

  // Turned on by #1893 (key facts and short advice)
  it('counts the facts at risk above the summaries, with a link to them', async () => {
    mount();
    await run({ ...RESULT, factsAtRisk: [FACT, { ...FACT, fact: 'Code' }] });
    const link = steps.$el.querySelector('[data-at-risk-count]');
    const card = link.closest('.qc-status--todo');
    expect(card.textContent).toContain(definitionOf(ACTION).labels.atRiskCount);
    const target = steps.$el.querySelector(link.getAttribute('href'));
    expect(target.dataset.section).toBe('facts');
  });

  it('scrolls the panel’s body alone to the advice, so its header stays in view', async () => {
    mount();
    const body = document.createElement('div');
    body.className = 'right-panel-shell__body';
    document.body.appendChild(body);
    body.appendChild(steps.$el);
    await run({ ...RESULT, factsAtRisk: [FACT] });
    const facts = steps.$el.querySelector('[data-section="facts"]');
    body.getBoundingClientRect = () => ({ top: 100 });
    facts.getBoundingClientRect = () => ({ top: 700 });
    // It would scroll every ancestor, the panel's own frame included.
    facts.scrollIntoView = jest.fn();
    const focus = jest.spyOn(facts, 'focus');
    steps.$el.querySelector('[data-at-risk-count]').click();
    expect(facts.scrollIntoView).not.toHaveBeenCalled();
    expect(focus).toHaveBeenCalledWith({ preventScroll: true });
    expect(body.scrollTop).toBe(600);
  });

  it('says which summary keeps each key fact, in words as well as icons', async () => {
    mount();
    await run({
      ...RESULT,
      keyFacts: [{ fact: 'Code LUMEN20', keptIn: ['outlook'] }],
    });
    const { labels } = definitionOf(ACTION);
    const table = steps.$el.querySelector('[data-section="key-facts"] table');
    const [row] = table.querySelectorAll('tbody tr');
    expect(row.querySelector('th').textContent).toContain('Code LUMEN20');
    const cells = [...row.querySelectorAll('td')].map((td) =>
      td.textContent.trim()
    );
    expect(cells).toEqual([labels.lost, labels.lost, labels.lost, labels.kept]);
  });

  it('says no fact is at risk, when none is', async () => {
    mount();
    await run();
    expect(steps.$el.querySelectorAll('[data-fact-at-risk]')).toHaveLength(0);
    expect(steps.$el.querySelector('.qc-status--ready')).not.toBeNull();
    expect(text()).toContain(definitionOf(ACTION).labels.noFactAtRisk);
  });
});

// Turned on by #1884 (languages, display conditions and limits)
describe('ai panel: the steps of an analysis, conditions and limits', () => {
  beforeAll(loadModules);

  it('folds the display conditions of each mailbox under its card, from fixed labels', async () => {
    mount();
    await run();
    const [appleList] = steps.$el.querySelectorAll('[data-restitution]');
    const conditions = appleList.querySelector('details');
    expect(conditions.open).toBe(false);
    expect(conditions.textContent).toContain(
      definitionOf(ACTION).labels.conditions['apple-mail-list']
    );
  });

  it('dates the warning with the verification the server gives', async () => {
    mount();
    await run();
    const time = steps.$el.querySelector('time');
    expect(time.getAttribute('datetime')).toBe('2026-12-20');
    expect(time.textContent).toContain('2026');
    expect(time.textContent).not.toContain('2026-12-20');
  });

  it('lists the limits of this email, folded', async () => {
    mount();
    await run({
      ...RESULT,
      limits: ['Le texte alternatif n’est pas vérifié chez Gmail.'],
    });
    const limits = steps.$el.querySelector('[data-section="limits"]');
    expect(limits.open).toBe(false);
    expect(limits.textContent).toContain(
      'Le texte alternatif n’est pas vérifié chez Gmail.'
    );
  });
});

// Turned on by #1885 (the panel says the email changed since the simulation)
describe('ai panel: the steps of an analysis, once the email changed', () => {
  beforeAll(loadModules);

  it('says the email changed since the simulation, and runs it again on demand', async () => {
    mount();
    await run();
    reading = { ...READING, subject: 'Un autre objet' };
    // What the panel does on each change of the email.
    steps.refresh();
    await Vue.nextTick();
    expect(text()).toContain(definitionOf(ACTION).labels.changed);
    // « No fact at risk » is no longer said of this email.
    expect(steps.$el.querySelector('.qc-status--ready')).toBeNull();
    expect(steps.$el.querySelector('.qc-status--stale')).not.toBeNull();
    await run();
    expect(text()).not.toContain(definitionOf(ACTION).labels.changed);
  });
});
