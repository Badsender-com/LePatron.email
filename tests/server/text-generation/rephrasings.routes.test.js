'use strict';

/**
 * Acceptance tests of the rephrasing (epic #1926, ADR 0043), at its HTTP seam.
 *
 * The module boundaries are mocked, as for the spelling correction: these
 * tests pin the status codes, what the skill is given, and what reaches the
 * editor: versions whose links and variables are intact, or questions, asked
 * once.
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
}));
// A query as the service chains it: `findById(id).select(…).lean()`.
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

const MAILING_ID = '6500000000000000000000aa';
const USER = { id: 'u1', lang: 'fr', group: { id: 'g1' } };

const FIELD = {
  path: 'longText',
  role: 'text',
  text: 'Profitez de {bold}-30 %{/bold} sur {link1}la collection lin{/link1}',
};
const TITLE = {
  path: 'titleText',
  role: 'title',
  text: 'Les soldes commencent',
};
const BUTTON = {
  path: 'buttonText',
  role: 'button',
  text: '{link1}J’en profite{/link1}',
};

const CONTENT = [{ role: 'title', text: 'Les soldes commencent' }];

const fieldBody = {
  mailingId: MAILING_ID,
  target: {
    kind: 'blockField',
    blockId: 'ko_textBlock_3',
    blockType: 'textBlock',
    field: 'longText',
  },
  fields: [FIELD],
  content: CONTENT,
  orientation: 'shorter',
};
const blockBody = {
  mailingId: MAILING_ID,
  target: {
    kind: 'block',
    blockId: 'ko_textBlock_3',
    blockType: 'textBlock',
  },
  fields: [TITLE, FIELD, BUTTON],
  content: CONTENT,
  orientation: 'warmer',
};

const version = (angle, texts) => ({
  angle,
  fields: Object.entries(texts).map(([field, text]) => ({ field, text })),
});
const THREE = [
  version('L’offre d’abord', {
    longText: '{bold}-30 %{/bold} sur {link1}le lin{/link1}',
  }),
  version('La collection d’abord', {
    longText: '{link1}Le lin{/link1} est à {bold}-30 %{/bold}',
  }),
  version('Direct', { longText: '{link1}Le lin{/link1} à -30 %' }),
];
const QUESTIONS = [
  { question: 'Qu’est-ce que le lecteur y gagne ?', hint: 'Prix, temps…' },
];

let invoke;
let findApplicable;
let mailingService;
let textGenerationRouter;

function makeApp() {
  const app = express();
  app.use(express.json());
  app.use((req, _res, next) => {
    req.user = USER;
    next();
  });
  app.use('/api/text-generation', textGenerationRouter);
  app.use((err, _req, res, _next) => {
    res.status(err.status || 500).json({ message: err.message });
  });
  return app;
}

const answers = (output) =>
  invoke.mockResolvedValue({ output, invocationId: 'inv1' });

const post = (body) =>
  request(makeApp()).post('/api/text-generation/rephrasings').send(body);

const skillInput = () => invoke.mock.calls[0][0].input;

describe('rephrasing: POST /api/text-generation/rephrasings', () => {
  beforeEach(() => {
    jest.resetModules();
    ({
      invoke,
    } = require('../../../packages/server/ai-skill/services/skill-invocation.service'));
    ({
      findApplicable,
    } = require('../../../packages/server/ai-skill/repositories/expertise.repository'));
    mailingService = require('../../../packages/server/mailing/mailing.service');
    textGenerationRouter = require('../../../packages/server/text-generation/text-generation.routes');
    mailingService.findOneForUser.mockResolvedValue({
      id: MAILING_ID,
      _company: 'g1',
    });
    mailingService.assertUserCanEditMailing.mockResolvedValue();
    findApplicable.mockResolvedValue([]);
    answers({ versions: THREE });
  });

  describe('access', () => {
    it('asks for the capability to edit content, then the AI rate limit', () => {
      const guards = routeInspector(textGenerationRouter).guardsOf(
        'post',
        '/rephrasings'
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
      expect((await post(fieldBody)).status).toBe(403);
      expect(invoke).not.toHaveBeenCalled();
    });

    it.each([
      [
        'neither orientation nor instruction',
        { ...fieldBody, orientation: undefined },
      ],
      ['an unknown orientation', { ...fieldBody, orientation: 'sexier' }],
      ['no field', { ...fieldBody, fields: [] }],
      [
        'a field target sending another field',
        { ...fieldBody, fields: [TITLE] },
      ],
      [
        'an alternative text',
        { ...blockBody, fields: [{ ...TITLE, role: 'alt' }] },
      ],
      [
        'more than three answers',
        {
          ...fieldBody,
          answers: Array.from({ length: 4 }, () => ({
            question: 'Quoi ?',
            answer: 'Rien',
          })),
        },
      ],
    ])('answers 400 to %s', async (_, body) => {
      expect((await post(body)).status).toBe(400);
      expect(invoke).not.toHaveBeenCalled();
    });

    it.each([
      'plain-language',
      'shorter',
      'longer',
      'punchier',
      'diplomatic',
      'formal',
      'warmer',
      'playful',
      'reader-experience',
      'reader-benefit',
      'educational',
    ])('takes the orientation %s', async (orientation) => {
      expect((await post({ ...fieldBody, orientation })).status).toBe(200);
      expect(skillInput().orientation).toBe(orientation);
    });
  });

  describe('what the skill is given', () => {
    it('invokes the rephrasing skill for three versions of a field', async () => {
      await post({ ...fieldBody, instruction: 'Insiste sur la matière' });
      expect(invoke.mock.calls[0][0].skillId).toBe('redaction.reformulation');
      expect(skillInput()).toMatchObject({
        fields: [FIELD],
        orientation: 'shorter',
        instruction: 'Insiste sur la matière',
        versionCount: 3,
        userLanguage: 'fr',
        mayAsk: true,
      });
    });

    it('asks for one version of a block', async () => {
      answers({ versions: [version('Chaleureux', { titleText: 'Bonjour' })] });
      await post(blockBody);
      expect(skillInput().versionCount).toBe(1);
    });

    it('takes an instruction alone, without orientation', async () => {
      const res = await post({
        ...fieldBody,
        orientation: undefined,
        instruction: 'Vouvoie le lecteur',
      });
      expect(res.status).toBe(200);
    });

    it('reads a transversal expertise only when it names the scope', async () => {
      const expertise = (expertiseId, isTransversal, scope) => ({
        expertiseId,
        title: expertiseId,
        body: 'Texte',
        isTransversal,
        scope,
        versionMajor: 1,
        versionMinor: 0,
      });
      findApplicable.mockResolvedValue([
        expertise('orientations', false, ['reformulation']),
        expertise('langage-clair', true, ['reformulation']),
        expertise('autre-transversale', true, []),
      ]);
      await post(fieldBody);
      expect(skillInput().expertise.map((e) => e.expertiseId)).toEqual([
        'orientations',
        'langage-clair',
      ]);
    });
  });

  describe('the versions', () => {
    it('gives the versions of a field, with their angle', async () => {
      const res = await post(fieldBody);
      expect(res.status).toBe(200);
      expect(res.body.versions).toHaveLength(3);
      expect(res.body.versions[0]).toEqual({
        angle: 'L’offre d’abord',
        fields: [
          {
            path: 'longText',
            text: '{bold}-30{nbsp}%{/bold} sur {link1}le lin{/link1}',
            newFigures: [],
          },
        ],
        leftOut: [],
      });
      expect(res.body.dropped).toBe(0);
    });

    it('sets aside, and counts, a version of a field that lost its link', async () => {
      answers({
        versions: [
          THREE[0],
          version('Sans lien', { longText: 'Le lin est à -30 %' }),
        ],
      });
      const res = await post(fieldBody);
      expect(res.body.versions.map((v) => v.angle)).toEqual([
        'L’offre d’abord',
      ]);
      expect(res.body.dropped).toBe(1);
    });

    it('leaves out of a block the field that broke a rule, and keeps the others', async () => {
      answers({
        versions: [
          version('Chaleureux', {
            titleText: 'Les soldes vous attendent',
            longText:
              'Faites-vous plaisir : {link1}le lin{/link1} est à {bold}-30 %{/bold}',
            buttonText: 'Je me fais plaisir',
          }),
        ],
      });
      const res = await post(blockBody);
      const [only] = res.body.versions;
      expect(only.fields.map((f) => f.path)).toEqual(['titleText', 'longText']);
      expect(only.leftOut).toEqual([{ path: 'buttonText', rule: 'link' }]);
    });

    it('flags a figure found neither in the email nor in the request', async () => {
      answers({
        versions: [
          version('Pressant', {
            longText:
              'Plus que 48 h : {link1}le lin{/link1} à {bold}-30 %{/bold}',
          }),
        ],
      });
      const res = await post(fieldBody);
      expect(res.body.versions[0].fields[0].newFigures).toEqual(['48']);
    });

    it('leaves out a text that came back in another language', async () => {
      const english = {
        ...FIELD,
        text: 'Your drafts are still there, and you can open them.',
      };
      answers({
        versions: [
          version('Traduit', {
            longText: 'Vos brouillons sont toujours là, et vous les ouvrez.',
          }),
          version('Direct', { longText: 'You can still open your drafts.' }),
        ],
      });
      const res = await post({ ...fieldBody, fields: [english] });
      expect(res.body.versions.map((v) => v.angle)).toEqual(['Direct']);
      expect(res.body.dropped).toBe(1);
    });

    it('names the field of a block that changed language', async () => {
      answers({
        versions: [
          version('Mixte', {
            titleText: 'The sales are here for you and your friends',
            longText: '{link1}Le lin{/link1} est à -30 % pour vous',
          }),
        ],
      });
      const title = { ...TITLE, text: 'Les soldes sont là pour vous' };
      const res = await post({ ...blockBody, fields: [title, FIELD, BUTTON] });
      expect(res.body.versions[0].leftOut).toContainEqual({
        path: 'titleText',
        rule: 'language',
      });
    });

    it('sets the non-breaking spaces and the apostrophes of the email', async () => {
      answers({
        versions: [
          version('Direct', {
            longText: "{link1}L'offre lin{/link1} : -30 % !",
          }),
        ],
      });
      const res = await post(blockBody);
      expect(res.body.versions[0].fields[0].text).toBe(
        '{link1}L’offre lin{/link1}{nbsp}: -30{nbsp}%{nbsp}!'
      );
    });

    it('takes a text whose spaces alone changed as unchanged', async () => {
      answers({
        versions: [
          version('Pareil', {
            longText: FIELD.text.replace('30 %', '30{nbsp}%'),
          }),
        ],
      });
      const res = await post(fieldBody);
      expect(res.body.versions).toEqual([]);
      expect(res.body.dropped).toBe(1);
    });

    it('ignores a field that was not sent', async () => {
      answers({
        versions: [
          version('Direct', {
            longText: '{link1}Le lin{/link1} à -30 %',
            footerText: 'Autre',
          }),
        ],
      });
      const res = await post(fieldBody);
      expect(res.body.versions[0].fields.map((f) => f.path)).toEqual([
        'longText',
      ]);
    });
  });

  describe('the questions', () => {
    it('gives the questions instead of versions', async () => {
      answers({ questions: QUESTIONS });
      const res = await post({ ...fieldBody, orientation: 'reader-benefit' });
      expect(res.status).toBe(200);
      expect(res.body.questions).toEqual(QUESTIONS);
      expect(res.body.versions).toEqual([]);
    });

    it('gives the answers to the skill, which may no longer ask', async () => {
      const given = [
        { question: QUESTIONS[0].question, answer: 'Livré en 24 h' },
      ];
      await post({ ...fieldBody, answers: given });
      expect(skillInput()).toMatchObject({ answers: given, mayAsk: false });
    });

    it('takes a figure of an answer as known', async () => {
      answers({
        versions: [
          version('Bénéfice', {
            longText: '{link1}Le lin{/link1} à -30 %, chez vous en 24 h',
          }),
        ],
      });
      const res = await post({
        ...fieldBody,
        answers: [{ question: QUESTIONS[0].question, answer: 'Livré en 24 h' }],
      });
      expect(res.body.versions[0].fields[0].newFigures).toEqual([]);
    });

    it('lets the user go on without answering', async () => {
      await post({ ...fieldBody, answers: [] });
      expect(skillInput().mayAsk).toBe(false);
    });

    it('answers 502 when the skill asks a second time', async () => {
      answers({ questions: QUESTIONS });
      const res = await post({ ...fieldBody, answers: [] });
      expect(res.status).toBe(502);
      expect(res.body.message).toBe('TEXT_GENERATION_FAILED');
    });
  });
});
