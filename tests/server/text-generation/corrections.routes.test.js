'use strict';

/**
 * Acceptance tests of the spelling correction (epic #1251, ADR 0011), at its
 * HTTP seam.
 *
 * The module boundaries are mocked, as for the subject and the preheader: these
 * tests pin the status codes, what the skill is given, and which corrections
 * reach the editor. A correction the code cannot place in the text — missing,
 * found twice, touching a merge tag, changing nothing, on a field that was not
 * sent — is dropped and counted.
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
  // The capability guard has its own tests: here it only has to be on the
  // route, with the right capability.
  GUARD_CAN: (capability) => {
    const guard = function capabilityGuard(req, res, next) {
      if (req.user) return next();
      return res.status(401).json({ message: 'Unauthorized' });
    };
    guard.access = { capabilities: [capability] };
    return guard;
  },
}));
// The AI rate limit has its own tests: here it only has to be on the route.
jest.mock('../../../packages/server/ai-usage/ai-rate-limit.js', () => ({
  aiRateLimit: () =>
    function aiRateLimitMiddleware(req, res, next) {
      next();
    },
}));

const express = require('express');
const request = require('../../helpers/local-request.js');
const { routeInspector } = require('../../helpers/express-router');

const USER = { id: 'u1', group: { id: 'g1' } };
const MAILING_ID = '6500000000000000000000aa';

const TARGET = {
  kind: 'block',
  blockId: 'ko_textBlock_3',
  blockType: 'textBlock',
};

// The visible text of each field, as the editor sends it.
const FIELDS = [
  { path: 'titleText', role: 'title', text: 'Les soldes commence demain' },
  {
    path: 'longText',
    role: 'text',
    text: 'Bonjour {{prenom}}, profitez de -30 % sur la colection lin.',
  },
];

const body = { mailingId: MAILING_ID, target: TARGET, fields: FIELDS };

// Consecutive blocks in one request, each field naming its block; a path
// may come back in several blocks.
const BLOCKS_TARGET = {
  kind: 'blocks',
  blocks: [
    { blockId: 'ko_textBlock_3', blockType: 'textBlock' },
    { blockId: 'ko_textBlock_4', blockType: 'textBlock' },
  ],
};
const BLOCKS_FIELDS = [
  { blockId: 'ko_textBlock_3', ...FIELDS[0] },
  {
    blockId: 'ko_textBlock_4',
    path: 'titleText',
    role: 'title',
    text: 'Livraison offerte jusqu’a dimanche',
  },
];
const blocksBody = {
  mailingId: MAILING_ID,
  target: BLOCKS_TARGET,
  fields: BLOCKS_FIELDS,
};

let invoke;
let findApplicable;
let mailingService;
let mailingMetadataService;
let textGenerationRouter;

function makeApp({ user = USER } = {}) {
  const app = express();
  app.use(express.json());
  app.use((req, _res, next) => {
    req.user = user;
    next();
  });
  app.use('/api/text-generation', textGenerationRouter);
  // Same contract as the server's apiErrorHandler: status and message.
  app.use((err, _req, res, _next) => {
    res.status(err.status || 500).json({ message: err.message });
  });
  return app;
}

function corrections(...items) {
  return {
    output: { corrections: items },
    invocationId: 'inv1',
  };
}

const fix = (field, before, after, reason = 'Orthographe') => ({
  field,
  before,
  after,
  reason,
});

// Errors as skill invocation throws them (see skill-invocation.service).
function engineOff(reason) {
  const err = createError(
    400,
    "Group g1 has no active 'text_generation' feature"
  );
  err.invocationStatus = 'CONFIG_ERROR';
  err.featureResolutionReason = reason;
  return err;
}
function skillMissing() {
  const err = createError(
    404,
    'Skill "redaction.correction" not found or not ACTIVE'
  );
  err.invocationStatus = 'CONFIG_ERROR';
  return err;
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
  mailingMetadataService = require('../../../packages/server/mailing/mailing-metadata.service');
  textGenerationRouter = require('../../../packages/server/text-generation/text-generation.routes');

  mailingService.findOneForUser.mockResolvedValue({
    id: MAILING_ID,
    _company: 'g1',
  });
  mailingService.assertUserCanEditMailing.mockResolvedValue();
  mailingMetadataService.findCanonicalEmailType.mockResolvedValue(
    'promotional'
  );
  // No expertise of scope `correction` today (ADR 0011).
  findApplicable.mockResolvedValue([]);
}

const post = (payload = body, app = makeApp()) =>
  request(app).post('/api/text-generation/corrections').send(payload);

describe('spelling correction: POST /api/text-generation/corrections', () => {
  beforeEach(loadModules);

  describe('access', () => {
    it('asks for the capability to edit content, then the AI rate limit', () => {
      const guards = routeInspector(textGenerationRouter).guardsOf(
        'post',
        '/corrections'
      );
      expect(guards[0].access.capabilities).toEqual(['mailing.edit-content']);
      expect(guards.map((guard) => guard.name)).toContain(
        'aiRateLimitMiddleware'
      );
    });

    it('answers 404 for a mailing the user cannot see, without invoking anything', async () => {
      mailingService.findOneForUser.mockRejectedValue(
        createError(404, 'MAILING_NOT_FOUND')
      );
      const res = await post();
      expect(res.status).toBe(404);
      expect(invoke).not.toHaveBeenCalled();
    });

    it('answers 403 for a mailing the user cannot edit, without invoking anything', async () => {
      mailingService.assertUserCanEditMailing.mockRejectedValue(
        createError(403, 'FORBIDDEN_MAILING_EDIT')
      );
      const res = await post();
      expect(res.status).toBe(403);
      expect(invoke).not.toHaveBeenCalled();
    });

    it.each([
      ['no field', { ...body, fields: [] }],
      [
        'a field without its path',
        { ...body, fields: [{ role: 'text', text: 'Texte' }] },
      ],
      ['no target', { mailingId: MAILING_ID, fields: FIELDS }],
      [
        'a field target without its field',
        { ...body, target: { ...TARGET, kind: 'blockField' } },
      ],
      [
        'a field target sending other fields',
        {
          ...body,
          target: { ...TARGET, kind: 'blockField', field: 'titleText' },
        },
      ],
      [
        'a block target naming a field',
        { ...body, target: { ...TARGET, field: 'titleText' } },
      ],
      ['a field sent twice', { ...body, fields: [FIELDS[0], FIELDS[0]] }],
      [
        'more than 40 fields',
        {
          ...body,
          fields: Array.from({ length: 41 }, (_, i) => ({
            path: `f${i}`,
            role: 'text',
            text: 'Texte',
          })),
        },
      ],
      [
        'a block type too long',
        {
          ...body,
          target: { ...TARGET, blockType: 'b'.repeat(101) },
        },
      ],
      [
        'a field path too long',
        {
          ...body,
          fields: [{ path: 'p'.repeat(201), role: 'text', text: 'Texte' }],
        },
      ],
      [
        'more than a request holds, the paths counted',
        {
          ...body,
          fields: Array.from({ length: 10 }, (_, i) => ({
            path: `field-${i}-${'p'.repeat(100)}`,
            role: 'text',
            text: 'a'.repeat(4995),
          })),
        },
      ],
      [
        'a block target naming a block per field',
        { ...body, fields: [{ ...FIELDS[0], blockId: 'ko_textBlock_3' }] },
      ],
      [
        'several blocks, one field of a block not named',
        {
          ...blocksBody,
          fields: [...BLOCKS_FIELDS, { ...BLOCKS_FIELDS[0], blockId: 'ko_x' }],
        },
      ],
      [
        'several blocks, one field naming no block',
        {
          ...blocksBody,
          fields: [...BLOCKS_FIELDS, { path: 'x', role: 'text', text: 'T' }],
        },
      ],
      [
        'several blocks, one named twice',
        {
          ...blocksBody,
          target: {
            kind: 'blocks',
            blocks: [...BLOCKS_TARGET.blocks, BLOCKS_TARGET.blocks[0]],
          },
        },
      ],
      [
        'several blocks, one without field',
        { ...blocksBody, fields: [BLOCKS_FIELDS[0]] },
      ],
      [
        'several blocks, a field sent twice',
        { ...blocksBody, fields: [...BLOCKS_FIELDS, BLOCKS_FIELDS[0]] },
      ],
      [
        'more text than a block holds',
        {
          ...body,
          fields: Array.from({ length: 11 }, (_, i) => ({
            path: `f${i}`,
            role: 'text',
            text: 'a'.repeat(5000),
          })),
        },
      ],
    ])(
      'answers 400 for %s, without invoking anything',
      async (_label, payload) => {
        const res = await post(payload);
        expect(res.status).toBe(400);
        expect(invoke).not.toHaveBeenCalled();
      }
    );
  });

  describe('the invocation', () => {
    it('reads the expertise of scope correction', async () => {
      invoke.mockResolvedValue(corrections());
      await post();
      expect(findApplicable).toHaveBeenCalledWith({
        scope: 'correction',
        categories: ['redaction'],
        groupId: 'g1',
      });
    });

    it('invokes the correction skill with the visible text of each field, on the text generation engine', async () => {
      invoke.mockResolvedValue(corrections());
      await post();
      const call = invoke.mock.calls[0][0];
      expect(call).toEqual(
        expect.objectContaining({
          skillId: 'redaction.correction',
          featureType: 'text_generation',
          invocationSource: 'text-generation.correction',
          groupId: 'g1',
          userId: 'u1',
          expertiseConsumed: [],
          // A lot of the email takes longer than a subject: a higher ceiling.
          options: { timeoutMs: 90000 },
        })
      );
      expect(call.input).toEqual({ fields: FIELDS, expertise: [] });
    });

    // The corrected text stays in the language of the email; the reason the
    // panel shows the user, in the language of the interface.
    it('gives the skill the language of the user, for the reasons it shows', async () => {
      await post(body, makeApp({ user: { ...USER, lang: 'en' } }));
      expect(invoke.mock.calls[0][0].input.userLanguage).toBe('en');
    });

    it('leaves out an account language the interface does not speak', async () => {
      await post(body, makeApp({ user: { ...USER, lang: '' } }));
      await post(body, makeApp({ user: { ...USER, lang: 'de' } }));
      invoke.mock.calls.forEach(([call]) =>
        expect(call.input).not.toHaveProperty('userLanguage')
      );
    });
  });

  it('leaves out the transversal writing expertise: correcting is not rewriting', async () => {
    findApplicable.mockResolvedValue([
      {
        expertiseId: 'redaction.principes-email',
        title: 'Principes de rédaction email',
        body: '## [lecteur-d-abord] Le lecteur d’abord',
        examplesGood: [],
        examplesBad: [],
        isTransversal: true,
        versionMajor: 1,
        versionMinor: 1,
      },
      {
        expertiseId: 'correction.marques',
        title: 'Marques à ne jamais corriger',
        body: '## [marques] Marques',
        examplesGood: [],
        examplesBad: [],
        isTransversal: false,
        versionMajor: 1,
        versionMinor: 0,
      },
    ]);
    invoke.mockResolvedValue(corrections());
    await post();
    const call = invoke.mock.calls[0][0];
    expect(call.input.expertise.map((e) => e.expertiseId)).toEqual([
      'correction.marques',
    ]);
    expect(call.expertiseConsumed).toEqual([
      { expertiseId: 'correction.marques', versionMajor: 1, versionMinor: 0 },
    ]);
  });

  describe('the corrections', () => {
    it('keeps a correction whose reason is long, its reason cut for the panel', async () => {
      const long = `Accord du verbe. ${'Explication détaillée. '.repeat(30)}`;
      invoke.mockResolvedValue(
        corrections(
          fix('titleText', 'soldes commence', 'soldes commencent', long)
        )
      );
      const res = await post();
      expect(res.status).toBe(200);
      const [kept] = res.body.corrections;
      expect(kept.after).toBe('soldes commencent');
      expect(kept.reason.length).toBeLessThanOrEqual(300);
      expect(kept.reason.endsWith('…')).toBe(true);
    });

    it('returns the corrections the code can place', async () => {
      invoke.mockResolvedValue(
        corrections(
          fix(
            'titleText',
            'soldes commence',
            'soldes commencent',
            'Accord du verbe'
          ),
          fix('longText', 'la colection', 'la collection')
        )
      );
      const res = await post();
      expect(res.status).toBe(200);
      expect(res.body).toEqual({
        corrections: [
          fix(
            'titleText',
            'soldes commence',
            'soldes commencent',
            'Accord du verbe'
          ),
          fix('longText', 'la colection', 'la collection'),
        ],
        dropped: 0,
      });
    });

    it.each([
      [
        'not in the text',
        fix('longText', 'la colection de lin', 'la collection de lin'),
      ],
      ['touching a merge tag', fix('longText', '{{prenom}},', '{{prenom}} ,')],
      [
        'on a field that was not sent',
        fix('buttonText', 'Je choisi', 'Je choisis'),
      ],
    ])('drops and counts a correction %s', async (_label, dropped) => {
      invoke.mockResolvedValue(
        corrections(fix('longText', 'la colection', 'la collection'), dropped)
      );
      const res = await post();
      expect(res.body.corrections).toEqual([
        fix('longText', 'la colection', 'la collection'),
      ]);
      expect(res.body.dropped).toBe(1);
    });

    it('returns a correction removing its text', async () => {
      invoke.mockResolvedValue(corrections(fix('longText', ' lin', '')));
      const res = await post();
      expect(res.body).toEqual({
        corrections: [fix('longText', ' lin', '')],
        dropped: 0,
      });
    });

    it('drops and counts a removal whose text is not in the field', async () => {
      invoke.mockResolvedValue(corrections(fix('titleText', ' bientôt', '')));
      const res = await post();
      expect(res.body).toEqual({ corrections: [], dropped: 1 });
    });

    it('drops and counts a correction whose text after is elsewhere in the field', async () => {
      invoke.mockResolvedValue(corrections(fix('titleText', 'Lse', 'Les')));
      const res = await post();
      expect(res.body).toEqual({ corrections: [], dropped: 1 });
    });

    it('drops and counts a correction inside a merge tag of any platform', async () => {
      invoke.mockResolvedValue(
        corrections(fix('longText', 'prenom', 'pr\u00e9nom'))
      );
      const res = await post({
        ...body,
        fields: [
          {
            path: 'longText',
            role: 'text',
            // eslint-disable-next-line no-template-curly-in-string
            text: 'Bonjour ${prenom}, \u00e0 bient\u00f4t',
          },
        ],
      });
      expect(res.body).toEqual({ corrections: [], dropped: 1 });
    });

    it('marks a rewrite, a correction changing more than three words, and returns it', async () => {
      const rewrite = fix(
        'titleText',
        'Les soldes commence demain',
        'Nos promotions d\u00e9butent d\u00e8s aujourd\u2019hui',
        'Style'
      );
      invoke.mockResolvedValue(
        corrections(rewrite, fix('longText', 'la colection', 'la collection'))
      );
      const res = await post();
      expect(res.body).toEqual({
        corrections: [
          { ...rewrite, rewrite: true },
          fix('longText', 'la colection', 'la collection'),
        ],
        dropped: 0,
      });
    });

    it('drops and counts a correction found twice in its field', async () => {
      invoke.mockResolvedValue(
        corrections(
          fix('titleText', 'la', 'là'),
          fix('titleText', 'Tra', 'Trois')
        )
      );
      const res = await post({
        ...body,
        fields: [{ path: 'titleText', role: 'title', text: 'Tra la la' }],
      });
      expect(res.body).toEqual({
        corrections: [fix('titleText', 'Tra', 'Trois')],
        dropped: 1,
      });
    });

    it('returns a correction the model repeats once', async () => {
      invoke.mockResolvedValue(
        corrections(
          fix('longText', 'la colection', 'la collection'),
          fix('longText', 'la colection', 'la collection')
        )
      );
      const res = await post();
      expect(res.body).toEqual({
        corrections: [fix('longText', 'la colection', 'la collection')],
        dropped: 0,
      });
    });

    // The model cannot write a non-breaking space, nor tell one from a space
    // (#1258): it reads and writes them as {nbsp}.
    describe('non-breaking spaces', () => {
      const typography = {
        ...body,
        fields: [
          {
            path: 'longText',
            role: 'text',
            text: 'Votre avis compte: r\u00e9pondez avant vendredi\u00a0!',
          },
        ],
      };

      it('sends them to the skill as {nbsp}', async () => {
        invoke.mockResolvedValue(corrections());
        await post(typography);
        expect(invoke.mock.calls[0][0].input.fields[0].text).toBe(
          'Votre avis compte: r\u00e9pondez avant vendredi{nbsp}!'
        );
      });

      it('returns the corrections with the characters themselves', async () => {
        invoke.mockResolvedValue(
          corrections(
            fix('longText', 'compte:', 'compte{nbsp}:', 'Espace ins\u00e9cable')
          )
        );
        const res = await post(typography);
        expect(res.body).toEqual({
          corrections: [
            fix(
              'longText',
              'compte:',
              'compte\u00a0:',
              'Espace ins\u00e9cable'
            ),
          ],
          dropped: 0,
        });
      });

      it('finds an excerpt holding one the text already has', async () => {
        invoke.mockResolvedValue(
          corrections(fix('longText', 'vendredi{nbsp}!', 'vendredi{nbsp}!!'))
        );
        const res = await post(typography);
        expect(res.body.corrections).toEqual([
          fix('longText', 'vendredi\u00a0!', 'vendredi\u00a0!!'),
        ]);
      });
    });

    it('ignores, without counting them, a correction the text already has and one changing nothing', async () => {
      invoke.mockResolvedValue(
        corrections(
          fix('titleText', 'soldes  commence', 'soldes commence'),
          fix('titleText', 'demain', 'demain')
        )
      );
      const res = await post();
      expect(res.body).toEqual({ corrections: [], dropped: 0 });
    });

    it('answers no correction for a text without mistake', async () => {
      invoke.mockResolvedValue(corrections());
      const res = await post();
      expect(res.body).toEqual({ corrections: [], dropped: 0 });
    });
  });

  describe('several blocks', () => {
    it('gives the skill each field by a key unique in the request, its contract unchanged', async () => {
      invoke.mockResolvedValue(corrections());
      const res = await post(blocksBody);
      expect(res.status).toBe(200);
      expect(invoke.mock.calls[0][0].input.fields).toEqual([
        { path: '1:titleText', role: 'title', text: FIELDS[0].text },
        {
          path: '2:titleText',
          role: 'title',
          text: 'Livraison offerte jusqu’a dimanche',
        },
      ]);
    });

    it('returns each correction with its block and its path', async () => {
      invoke.mockResolvedValue(
        corrections(
          fix('2:titleText', 'jusqu’a', 'jusqu’à', 'Accent'),
          fix('1:titleText', 'soldes commence', 'soldes commencent')
        )
      );
      const res = await post(blocksBody);
      expect(res.body).toEqual({
        corrections: [
          {
            ...fix('titleText', 'jusqu’a', 'jusqu’à', 'Accent'),
            blockId: 'ko_textBlock_4',
          },
          {
            ...fix('titleText', 'soldes commence', 'soldes commencent'),
            blockId: 'ko_textBlock_3',
          },
        ],
        dropped: 0,
      });
    });

    it('drops and counts a correction on a key it did not send', async () => {
      invoke.mockResolvedValue(
        corrections(
          fix('titleText', 'soldes commence', 'soldes commencent'),
          fix('3:titleText', 'soldes commence', 'soldes commencent')
        )
      );
      const res = await post(blocksBody);
      expect(res.body).toEqual({ corrections: [], dropped: 2 });
    });
  });

  describe('errors', () => {
    it('answers 403 TEXT_GENERATION_DISABLED when the engine is off', async () => {
      invoke.mockRejectedValue(engineOff('FEATURE_INACTIVE'));
      const res = await post();
      expect(res.status).toBe(403);
      expect(res.body.message).toBe('TEXT_GENERATION_DISABLED');
    });

    it('answers 503 TEXT_GENERATION_UNAVAILABLE when the skill is missing', async () => {
      invoke.mockRejectedValue(skillMissing());
      const res = await post();
      expect(res.status).toBe(503);
      expect(res.body.message).toBe('TEXT_GENERATION_UNAVAILABLE');
    });

    // The editor hides the action then; a request sent all the same, from an
    // editor opened before the change, still gets an answer it can show.
    it('answers 503 TEXT_GENERATION_UNAVAILABLE when the skill is kept to the platform company', async () => {
      invoke.mockRejectedValue(
        createError(403, 'SKILL_NOT_AVAILABLE_TO_COMPANY')
      );
      const res = await post();
      expect(res.status).toBe(503);
      expect(res.body.message).toBe('TEXT_GENERATION_UNAVAILABLE');
    });
  });
});
