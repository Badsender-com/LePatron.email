'use strict';

/**
 * Acceptance tests of the mailbox summary simulation (epic #1879, ADR 0042),
 * at its HTTP seam.
 *
 * The editor sends an email reading the code already measured: what is read,
 * where each block sits, the main button. The route composes the input of the
 * feature skill, invokes it on the text generation engine, and screens its
 * output. Skill invocation, expertise lookup and mailing access are mocked:
 * these tests pin what a caller sees and what the skill is given, not how the
 * prompt is written.
 */

const createError = require('http-errors');

jest.mock(
  '../../../packages/server/ai-skill/services/skill-invocation.service',
  () => ({ invoke: jest.fn() })
);
jest.mock(
  '../../../packages/server/ai-skill/repositories/expertise.repository',
  () => ({ findApplicable: jest.fn() })
);
jest.mock('../../../packages/server/mailing/mailing.service', () => ({
  findOneForUser: jest.fn(),
  assertUserCanEditMailing: jest.fn(),
}));
jest.mock('../../../packages/server/mailing/mailing-metadata.service', () => ({
  findCanonicalEmailType: jest.fn(),
  MAX_SUBJECT_LENGTH: 500,
}));
const mockFoundDocument = (document) => ({
  select: () => ({ lean: () => Promise.resolve(document) }),
});
jest.mock('../../../packages/server/common/models.common.js', () => ({
  Templates: { findById: jest.fn() },
  Groups: { findById: jest.fn(() => mockFoundDocument(null)) },
}));
jest.mock('../../../packages/server/account/auth.guard', () => ({
  GUARD_CAN: (capability) => {
    const guard = function capabilityGuard(req, res, next) {
      if (req.user) return next();
      return res.status(401).json({ message: 'Unauthorized' });
    };
    guard.access = { capabilities: [capability] };
    return guard;
  },
}));
jest.mock('../../../packages/server/ai-usage/ai-rate-limit.js', () => ({
  aiRateLimit: () =>
    function aiRateLimitMiddleware(req, res, next) {
      next();
    },
}));

const express = require('express');
const request = require('../../helpers/local-request.js');
const { routeInspector } = require('../../helpers/express-router');

const ROUTE = '/api/text-generation/mailbox-summary';
const USER = { id: 'u1', group: { id: 'g1' } };
const MAILING_ID = '6500000000000000000000aa';

// Case F of the recette: a condition placed after the button.
const READING = {
  subject: '-20 % sur une sélection de manteaux',
  preheader: 'Jusqu’au dimanche 7 mars',
  blocks: [
    { role: 'text', area: 'header', read: true, text: 'Version web' },
    { role: 'image', area: 'header', read: false, alt: 'Maison Lumen' },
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
      position: { third: 'first' },
      text: 'Je commande',
    },
    {
      role: 'text',
      area: 'body',
      read: true,
      position: { third: 'middle', button: 'after' },
      text:
        'Avec le code LUMEN20, dès 100 € d’achat, jusqu’au dimanche 7 mars.',
    },
    {
      role: 'text',
      area: 'footer',
      read: true,
      text: 'Se désabonner',
    },
  ],
};

const READING_EXPERTISE = {
  expertiseId: 'qc.lecture-ia-messageries',
  title: 'Comment les IA des messageries lisent et résument un email',
  body: '## [principes-communs] Ce que toutes les messageries font',
  examplesGood: [],
  examplesBad: [],
  isTransversal: false,
  versionMajor: 1,
  versionMinor: 0,
  // As the expertise repository projects an active version.
  activatedAt: new Date('2026-12-20T21:12:10.000Z'),
};
const WRITING_EXPERTISE = {
  expertiseId: 'redaction.ecrire-pour-resumes-ia',
  title: 'Écrire un email que les IA des messageries résument juste',
  body: [
    '## [essentiel-en-premier] L’essentiel en premier',
    '## [conditions-pres-de-l-offre] Les conditions près de l’offre',
    '## [marque-nommee] La marque nommée dans le texte',
  ].join('\n\n'),
  examplesGood: [],
  examplesBad: [],
  isTransversal: false,
  versionMajor: 1,
  versionMinor: 0,
  // As the expertise repository projects an active version.
  // Published again since: it verifies nothing of the mailboxes.
  activatedAt: new Date('2026-12-28T09:00:00.000Z'),
};

const SIMULATIONS = [
  {
    restitution: 'apple-mail-list',
    lead: '-20 % sur une sélection de manteaux d’hiver.',
    understoodAction: null,
  },
  {
    restitution: 'apple-mail-open',
    lead: 'Une sélection de manteaux est à -20 %. Un lien permet de commander.',
    understoodAction: 'Commander un manteau',
  },
  {
    restitution: 'gmail',
    points: [
      'Une sélection de manteaux à -20 %.',
      'Un lien pour commander.',
      'Une offre de saison.',
    ],
    understoodAction: 'Commander un manteau',
  },
  {
    restitution: 'outlook',
    lead: 'L’email annonce -20 % sur une sélection de manteaux.',
    points: ['Dès 100 € avec le code LUMEN20, jusqu’au 7 mars.'],
    understoodAction: 'Commander avec le code',
  },
];

const FACT_AT_RISK = {
  fact: 'Dès 100 € d’achat',
  risk: 'left-out',
  advice: 'Remontez « dès 100 € d’achat » dans le bloc de l’offre.',
  mailboxes: ['apple-mail', 'gmail'],
  ruleIds: ['conditions-pres-de-l-offre'],
};

function simulation(output = {}) {
  return {
    output: {
      simulations: SIMULATIONS,
      keyFacts: [],
      factsAtRisk: [],
      unread: [],
      limits: [],
      ...output,
    },
    invocationId: 'inv1',
  };
}

let invoke;
let findApplicable;
let mailingService;
let router;

function makeApp({ user = USER } = {}) {
  const app = express();
  app.use(express.json());
  app.use((req, _res, next) => {
    req.user = user;
    next();
  });
  app.use('/api/text-generation', router);
  app.use((err, _req, res, _next) => {
    res.status(err.status || 500).json({ message: err.message });
  });
  return app;
}

function loadModules() {
  jest.resetModules();
  ({
    invoke,
  } = require('../../../packages/server/ai-skill/services/skill-invocation.service'));
  ({
    findApplicable,
  } = require('../../../packages/server/ai-skill/repositories/expertise.repository'));
  mailingService = require('../../../packages/server/mailing/mailing.service');
  router = require('../../../packages/server/text-generation/text-generation.routes');

  mailingService.findOneForUser.mockResolvedValue({
    id: MAILING_ID,
    _company: 'g1',
  });
  mailingService.assertUserCanEditMailing.mockResolvedValue();
  require('../../../packages/server/mailing/mailing-metadata.service').findCanonicalEmailType.mockResolvedValue(
    'promotional'
  );
  findApplicable.mockResolvedValue([READING_EXPERTISE, WRITING_EXPERTISE]);
}

const body = { mailingId: MAILING_ID, reading: READING };

// Turned on by #1881 (run the simulation and read the four summaries)
describe('mailbox summary simulation: POST /api/text-generation/mailbox-summary', () => {
  beforeEach(loadModules);

  describe('access', () => {
    it('needs the capability to edit content, then the AI rate limit', () => {
      const guards = routeInspector(router).guardsOf(
        'post',
        '/mailbox-summary'
      );
      expect(guards[0].access.capabilities).toEqual(['mailing.edit-content']);
      expect(guards.map((guard) => guard.name)).toContain(
        'aiRateLimitMiddleware'
      );
    });

    it('answers 403 for a mailing the user cannot edit, without invoking anything', async () => {
      mailingService.assertUserCanEditMailing.mockRejectedValue(
        createError(403, 'FORBIDDEN_MAILING_EDIT')
      );
      const res = await request(makeApp()).post(ROUTE).send(body);
      expect(res.status).toBe(403);
      expect(invoke).not.toHaveBeenCalled();
    });

    it('never reads the content of the saved mailing: what the editor shows is what is simulated', async () => {
      invoke.mockResolvedValue(simulation());
      await request(makeApp()).post(ROUTE).send(body);
      const projection = mailingService.findOneForUser.mock.calls[0][2];
      expect(Object.keys(projection)).not.toContain('data');
      expect(Object.keys(projection)).not.toContain('previewHtml');
    });
  });

  describe('request validation', () => {
    it.each([
      ['no reading', { mailingId: MAILING_ID }],
      [
        'a reading without a block',
        { mailingId: MAILING_ID, reading: { ...READING, blocks: [] } },
      ],
      [
        'a reading without any read text',
        {
          mailingId: MAILING_ID,
          reading: {
            ...READING,
            blocks: [{ role: 'image', area: 'body', read: false, alt: '' }],
          },
        },
      ],
      [
        'an unknown role',
        {
          mailingId: MAILING_ID,
          reading: {
            ...READING,
            blocks: [{ role: 'video', area: 'body', read: true, text: 'x' }],
          },
        },
      ],
      [
        'two main buttons',
        {
          mailingId: MAILING_ID,
          reading: {
            ...READING,
            blocks: [
              {
                role: 'button',
                area: 'body',
                read: true,
                main: true,
                text: 'A',
              },
              {
                role: 'button',
                area: 'body',
                read: true,
                main: true,
                text: 'B',
              },
            ],
          },
        },
      ],
      ['no mailing', { reading: READING }],
    ])(
      'answers 400 for %s, without invoking anything',
      async (_label, payload) => {
        const res = await request(makeApp()).post(ROUTE).send(payload);
        expect(res.status).toBe(400);
        expect(invoke).not.toHaveBeenCalled();
      }
    );

    it('accepts a reading without a subject or a preheader: their absence is a fact to note', async () => {
      invoke.mockResolvedValue(simulation());
      const res = await request(makeApp())
        .post(ROUTE)
        .send({
          mailingId: MAILING_ID,
          reading: { blocks: READING.blocks },
        });
      expect(res.status).toBe(200);
    });
  });

  describe('the invocation', () => {
    beforeEach(() => invoke.mockResolvedValue(simulation()));

    it('asks for the expertises of the mailbox summary scope, without the transversal ones', async () => {
      await request(makeApp()).post(ROUTE).send(body);
      expect(findApplicable).toHaveBeenCalledWith(
        expect.objectContaining({
          scope: 'resume-messagerie',
          categories: ['qc', 'redaction'],
          groupId: 'g1',
        })
      );
    });

    it('invokes the simulation skill on the text generation engine, under a source of its own', async () => {
      await request(makeApp()).post(ROUTE).send(body);
      expect(invoke).toHaveBeenCalledTimes(1);
      expect(invoke).toHaveBeenCalledWith(
        expect.objectContaining({
          skillId: 'qc.simulation-resume',
          featureType: 'text_generation',
          invocationSource: 'text-generation.mailbox-summary',
          groupId: 'g1',
          userId: 'u1',
        })
      );
    });

    it('gives the skill the email reading as the editor measured it, and the two expertises', async () => {
      await request(makeApp()).post(ROUTE).send(body);
      const call = invoke.mock.calls[0][0];
      expect(call.input.reading).toEqual(READING);
      expect(call.input.expertise.map((e) => e.expertiseId)).toEqual([
        'qc.lecture-ia-messageries',
        'redaction.ecrire-pour-resumes-ia',
      ]);
      expect(call.expertiseConsumed).toEqual([
        {
          expertiseId: 'qc.lecture-ia-messageries',
          versionMajor: 1,
          versionMinor: 0,
        },
        {
          expertiseId: 'redaction.ecrire-pour-resumes-ia',
          versionMajor: 1,
          versionMinor: 0,
        },
      ]);
    });
  });

  describe('the simulations', () => {
    it('returns the four restitutions in their order, each with its understood action', async () => {
      invoke.mockResolvedValue(simulation());
      const res = await request(makeApp()).post(ROUTE).send(body);
      expect(res.status).toBe(200);
      expect(res.body.simulations).toEqual(SIMULATIONS);
    });

    it('puts the restitutions back in their order when the model answers them in another', async () => {
      invoke.mockResolvedValue(
        simulation({ simulations: [...SIMULATIONS].reverse() })
      );
      const res = await request(makeApp()).post(ROUTE).send(body);
      expect(res.body.simulations.map((s) => s.restitution)).toEqual([
        'apple-mail-list',
        'apple-mail-open',
        'gmail',
        'outlook',
      ]);
    });
  });

  describe('when the simulation is not possible', () => {
    it('answers 503 TEXT_GENERATION_UNAVAILABLE when the skill is kept to the platform company', async () => {
      invoke.mockRejectedValue(
        createError(403, 'SKILL_NOT_AVAILABLE_TO_COMPANY')
      );
      const res = await request(makeApp()).post(ROUTE).send(body);
      expect(res.status).toBe(503);
      expect(res.body.message).toBe('TEXT_GENERATION_UNAVAILABLE');
    });

    it('answers 502 TEXT_GENERATION_FAILED when the model answers out of contract', async () => {
      const err = createError(400, 'Skill invocation failed');
      err.invocationStatus = 'VALIDATION_ERROR';
      invoke.mockRejectedValue(err);
      const res = await request(makeApp()).post(ROUTE).send(body);
      expect(res.status).toBe(502);
      expect(res.body.message).toBe('TEXT_GENERATION_FAILED');
    });
  });
});

// Turned on by #1882 (what is not read and where each block sits)
describe('mailbox summary simulation: what the mailboxes do not read', () => {
  beforeEach(loadModules);

  it('returns the unread content that carries information', async () => {
    const unread = [
      {
        content: 'Le logo d’en-tête',
        information: 'Le nom de la marque, absent du texte lu',
      },
    ];
    invoke.mockResolvedValue(simulation({ unread }));
    const res = await request(makeApp()).post(ROUTE).send(body);
    expect(res.body.unread).toEqual(unread);
  });
});

// Turned on by #1883 (the facts at risk, and the rule that fixes each)
describe('mailbox summary simulation: the facts at risk', () => {
  beforeEach(loadModules);

  it('returns each fact at risk with the title of the rule that fixes it', async () => {
    invoke.mockResolvedValue(simulation({ factsAtRisk: [FACT_AT_RISK] }));
    const res = await request(makeApp()).post(ROUTE).send(body);
    expect(res.body.factsAtRisk).toEqual([
      {
        fact: 'Dès 100 € d’achat',
        risk: 'left-out',
        advice: 'Remontez « dès 100 € d’achat » dans le bloc de l’offre.',
        mailboxes: ['apple-mail', 'gmail'],
        rules: [
          {
            id: 'conditions-pres-de-l-offre',
            title: 'Les conditions près de l’offre',
          },
        ],
      },
    ]);
  });

  it('drops a rule the writing expertise does not hold, and keeps the fact', async () => {
    invoke.mockResolvedValue(
      simulation({
        factsAtRisk: [
          {
            ...FACT_AT_RISK,
            ruleIds: ['conditions-pres-de-l-offre', 'regle-inventee'],
          },
        ],
      })
    );
    const res = await request(makeApp()).post(ROUTE).send(body);
    expect(res.body.factsAtRisk[0].rules.map((rule) => rule.id)).toEqual([
      'conditions-pres-de-l-offre',
    ]);
  });

  it('returns the key facts, each with the summaries that keep it in the panel’s order', async () => {
    invoke.mockResolvedValue(
      simulation({
        keyFacts: [
          { fact: 'Code LUMEN20', keptIn: ['outlook', 'apple-mail-open'] },
          { fact: '-20 %', keptIn: [] },
        ],
      })
    );
    const res = await request(makeApp()).post(ROUTE).send(body);
    expect(res.body.keyFacts).toEqual([
      { fact: 'Code LUMEN20', keptIn: ['apple-mail-open', 'outlook'] },
      { fact: '-20 %', keptIn: [] },
    ]);
  });

  it('answers an empty list when no fact is at risk', async () => {
    invoke.mockResolvedValue(simulation({ factsAtRisk: [] }));
    const res = await request(makeApp()).post(ROUTE).send(body);
    expect(res.body.factsAtRisk).toEqual([]);
  });
});

// Turned on by #1884 (languages, display conditions and limits)
describe('mailbox summary simulation: languages, verification and limits', () => {
  beforeEach(loadModules);

  it('gives the skill the language of the email when the editor knows it, and the language of the user', async () => {
    invoke.mockResolvedValue(simulation());
    await request(makeApp({ user: { ...USER, lang: 'fr' } }))
      .post(ROUTE)
      .send({ ...body, emailLanguage: 'en' });
    const { input } = invoke.mock.calls[0][0];
    expect(input.emailLanguage).toBe('en');
    expect(input.userLanguage).toBe('fr');
  });

  it('asks for the expertises that apply to the language of the email', async () => {
    invoke.mockResolvedValue(simulation());
    await request(makeApp())
      .post(ROUTE)
      .send({ ...body, emailLanguage: 'en' });
    expect(findApplicable).toHaveBeenCalledWith(
      expect.objectContaining({ language: 'en' })
    );
  });

  it('returns the language the model detected when the editor gave none', async () => {
    invoke.mockResolvedValue(simulation({ emailLanguage: 'fr' }));
    const res = await request(makeApp()).post(ROUTE).send(body);
    expect(res.body.emailLanguage).toBe('fr');
  });

  it('dates the simulation with the publication of the reading expertise, never with the model', async () => {
    invoke.mockResolvedValue(simulation());
    const res = await request(makeApp()).post(ROUTE).send(body);
    expect(res.body.verifiedOn).toBe('2026-12-20');
  });

  it('returns the limits that weigh on this email', async () => {
    const limits = [
      'Le texte alternatif chez Gmail et Outlook n’a fait l’objet d’aucun test publié.',
    ];
    invoke.mockResolvedValue(simulation({ limits }));
    const res = await request(makeApp()).post(ROUTE).send(body);
    expect(res.body.limits).toEqual(limits);
  });
});
