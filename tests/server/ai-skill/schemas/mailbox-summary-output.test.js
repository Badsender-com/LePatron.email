'use strict';

// The output of the mailbox summary simulation (ADR 0042, amended by #1893):
// each summary in the shape of its mailbox, the key facts each summary keeps,
// one short advice per fact at risk, at most three limits.

const { z } = require('zod');

const {
  mailboxSummaryOutput,
} = require('../../../../packages/server/ai-skill/schemas/mailbox-summary');

const SIMULATIONS = [
  {
    restitution: 'apple-mail-list',
    lead: 'Maison Lumen présente sa collection de vestes de printemps.',
    understoodAction: null,
  },
  {
    restitution: 'apple-mail-open',
    lead:
      'Maison Lumen dévoile ses vestes de printemps. L’email invite à découvrir la collection.',
    understoodAction: 'Découvrir la collection',
  },
  {
    restitution: 'gmail',
    points: [
      'Maison Lumen lance sa collection de vestes de printemps.',
      'Les matières de la saison sont présentées.',
      'Un bouton mène à la collection.',
    ],
    understoodAction: 'Découvrir la collection',
  },
  {
    restitution: 'outlook',
    lead: 'Maison Lumen annonce sa collection de vestes de printemps.',
    points: ['Le bouton « Je découvre » mène à la collection.'],
    understoodAction: 'Utiliser le code',
  },
];

const OUTPUT = {
  simulations: SIMULATIONS,
  keyFacts: [
    {
      fact: 'Dès 100 € d’achat',
      keptIn: ['outlook'],
    },
  ],
  factsAtRisk: [
    {
      fact: 'Dès 100 € d’achat',
      risk: 'left-out',
      advice:
        'Remontez « dès 100 € d’achat » dans le bloc de l’offre, avant le bouton.',
      mailboxes: ['apple-mail', 'gmail'],
      ruleIds: ['conditions-pres-de-l-offre'],
    },
  ],
  unread: [],
  limits: ['Un même email ne donne pas toujours le même résumé.'],
};

const withSimulation = (restitution, change) => ({
  ...OUTPUT,
  simulations: SIMULATIONS.map((s) =>
    s.restitution === restitution ? { restitution, ...change } : s
  ),
});

const parses = (output) => mailboxSummaryOutput.safeParse(output).success;

describe('mailbox summary output: each summary in the shape of its mailbox', () => {
  it('accepts a line for Apple, three bullets for Gmail, a lead and bullets for Outlook', () => {
    expect(parses(OUTPUT)).toBe(true);
  });

  // Gmail shows up to three short bullets, two to three as a rule.
  it('refuses a Gmail summary that is not two or three bullets', () => {
    const paragraph = withSimulation('gmail', {
      lead: 'Maison Lumen lance sa collection.',
      understoodAction: null,
    });
    expect(parses(paragraph)).toBe(false);
    const one = withSimulation('gmail', {
      points: ['Une collection.'],
      understoodAction: null,
    });
    expect(parses(one)).toBe(false);
    const two = withSimulation('gmail', {
      points: ['Une collection.', 'Un bouton.'],
      understoodAction: null,
    });
    expect(parses(two)).toBe(true);
  });

  it('refuses bullets on Apple’s list line, and an Outlook summary without its lead', () => {
    expect(
      parses(
        withSimulation('apple-mail-list', {
          lead: 'Une ligne.',
          points: ['Une puce.'],
          understoodAction: null,
        })
      )
    ).toBe(false);
    expect(
      parses(
        withSimulation('outlook', {
          points: ['Une puce.'],
          understoodAction: null,
        })
      )
    ).toBe(false);
  });

  it('leaves out the bullets past what Gmail shows, and keeps the answer', () => {
    const four = withSimulation('gmail', {
      points: ['Une collection.', 'Des matières.', 'Un bouton.', 'Un code.'],
      understoodAction: null,
    });
    expect(mailboxSummaryOutput.parse(four).simulations[2].points).toEqual([
      'Une collection.',
      'Des matières.',
      'Un bouton.',
    ]);
  });

  it('cuts the action understood to a short label, at a word', () => {
    const long = withSimulation('gmail', {
      ...SIMULATIONS[2],
      understoodAction:
        'Lire les articles sur les benchmarks et la décision de la CNIL, ou répondre à l’email',
    });
    const action = mailboxSummaryOutput.parse(long).simulations[2]
      .understoodAction;
    expect(action).toBe(
      'Lire les articles sur les benchmarks et la décision de la…'
    );
    expect(action.length).toBeLessThanOrEqual(60);
  });

  it('tells the model the shape of each summary, which the JSON Schema cannot hold', () => {
    const { properties } = z.toJSONSchema(mailboxSummaryOutput);
    const { lead, points } = properties.simulations.items.properties;
    expect(lead.description).toContain('left out for gmail');
    expect(points.description).toContain('gmail: 2 or 3');
    expect(properties.simulations.description).toContain('outlook');
    // The bounds are still told, though what goes past is cut.
    expect(properties.limits.maxItems).toBe(3);
  });
});

describe('mailbox summary output: key facts, advice and limits', () => {
  it('refuses a key fact kept by a restitution that does not exist', () => {
    expect(
      parses({
        ...OUTPUT,
        keyFacts: [{ fact: 'Code LUMEN20', keptIn: ['yahoo'] }],
      })
    ).toBe(false);
  });

  it('asks an advice of each fact at risk, never a reason', () => {
    const [fact] = OUTPUT.factsAtRisk;
    const { advice, ...withoutAdvice } = fact;
    expect(advice).toBeTruthy();
    expect(parses({ ...OUTPUT, factsAtRisk: [withoutAdvice] })).toBe(false);
    expect(
      parses({
        ...OUTPUT,
        factsAtRisk: [{ ...fact, reason: 'Placée après le bouton.' }],
      })
    ).toBe(false);
  });

  it('cuts an advice too long rather than losing the answer', () => {
    const [fact] = OUTPUT.factsAtRisk;
    const { factsAtRisk } = mailboxSummaryOutput.parse({
      ...OUTPUT,
      factsAtRisk: [{ ...fact, advice: 'x'.repeat(161) }],
    });
    expect(factsAtRisk[0].advice).toBe(`${'x'.repeat(159)}…`);
  });

  it('keeps the first three limits', () => {
    expect(
      mailboxSummaryOutput.parse({ ...OUTPUT, limits: ['a', 'b', 'c', 'd'] })
        .limits
    ).toEqual(['a', 'b', 'c']);
  });
});
