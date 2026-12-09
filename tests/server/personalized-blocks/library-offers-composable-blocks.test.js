'use strict';

// The saved-block list offers no block the email save would refuse (ADR 0027):
// no synthetic block while its own template flag is off, no composed block to
// a user who may not compose. Saved template blocks are always offered, and
// nothing is deleted — turning a flag back on brings its blocks back.
//
// Before this, a saved composed block stayed listed and insertable under a
// template whose Block Builder was off, and the email save refused it
// afterwards: the whole save, after the user had worked.

jest.mock('../../../packages/server/common/models.common.js', () => ({
  Templates: { findOne: jest.fn() },
  PersonalizedBlocks: {},
  Users: { collection: { name: 'users' } },
}));
jest.mock(
  '../../../packages/server/personalized-blocks/personalized-block-service.js',
  () => ({ getPersonalizedBlocks: jest.fn() })
);

const {
  Templates,
} = require('../../../packages/server/common/models.common.js');
const personalizedBlockService = require('../../../packages/server/personalized-blocks/personalized-block-service.js');
const controller = require('../../../packages/server/personalized-blocks/personalized-block-controller.js');
const mongoose = require('mongoose');
const { ROLES } = require('../../../packages/shared/access/roles.js');

const GROUP = '507f1f77bcf86cd799439001';
const TEMPLATE = '507f1f77bcf86cd799439002';

const entry = (name, type) => ({
  _id: `id-${name}`,
  name,
  category: 'Divers',
  content: { type, id: '' },
});

const TEMPLATE_ENTRY = entry('Bandeau', 'heroBlock');
const COMPOSED_ENTRY = entry('Deux colonnes', 'blockBuilderBlock');
const HTML_CODE_ENTRY = entry('Code collé', 'htmlCodeBlock');

const flagsAre = (flags) =>
  Templates.findOne.mockReturnValue({
    select: () => ({ lean: () => Promise.resolve(flags) }),
  });

async function list({ role = ROLES.REGULAR_USER } = {}) {
  const res = { json: jest.fn() };
  const next = jest.fn();
  await controller.listPersonalizedBlocks(
    {
      query: { groupId: GROUP, templateId: TEMPLATE },
      user: { id: 'user-1', role, group: { id: GROUP } },
    },
    res,
    next
  );
  expect(next).not.toHaveBeenCalledWith(expect.any(Error));
  return res.json.mock.calls[0][0].items.map((item) => item.name);
}

beforeEach(() => {
  jest.clearAllMocks();
  personalizedBlockService.getPersonalizedBlocks.mockResolvedValue([
    TEMPLATE_ENTRY,
    COMPOSED_ENTRY,
    HTML_CODE_ENTRY,
  ]);
});

describe('the library offers no composed block it would refuse', () => {
  it('offers every entry while the Block Builder is on', async () => {
    flagsAre({ blockBuilderEnabled: true, htmlBlockEnabled: true });

    expect(await list()).toEqual(['Bandeau', 'Deux colonnes', 'Code collé']);
  });

  it('offers no composed block while the Block Builder is off', async () => {
    flagsAre({ blockBuilderEnabled: false, htmlBlockEnabled: true });

    expect(await list()).toEqual(['Bandeau', 'Code collé']);
  });

  it('offers no composed block to a user who may not compose', async () => {
    flagsAre({ blockBuilderEnabled: true, htmlBlockEnabled: true });

    expect(await list({ role: ROLES.WRITER })).toEqual([
      'Bandeau',
      'Code collé',
    ]);
  });

  it('reads a template it cannot find as offering no composed block', async () => {
    flagsAre(null);

    expect(await list()).not.toContain('Deux colonnes');
  });

  // Who may compose, as ADR 0004 and ADR 0027 decide it: the roles that may
  // change an email's structure. Written out rather than read from roles.js,
  // so a role moved there without a decision fails here.
  it.each([
    ['super_admin', true],
    ['company_admin_tech', true],
    ['company_admin', true],
    ['regular_user', true],
    ['writer', false],
    ['reviewer', false],
  ])('offers composed blocks to a %s: %s', async (role, offered) => {
    flagsAre({ blockBuilderEnabled: true });

    expect((await list({ role })).includes('Deux colonnes')).toBe(offered);
  });

  it('reads the template within the group of the request', async () => {
    flagsAre({ blockBuilderEnabled: true });

    await list();

    const [[filter]] = Templates.findOne.mock.calls;
    expect(filter._id).toBeInstanceOf(mongoose.Types.ObjectId);
    expect(String(filter._id)).toBe(TEMPLATE);
    expect(filter._company).toBeInstanceOf(mongoose.Types.ObjectId);
    expect(String(filter._company)).toBe(GROUP);
  });

  it.each([
    ['not an id', 'modele'],
    ['an object', { $ne: null }],
  ])(
    'answers 400 to a template id that is %s, and reads no template',
    async (_label, templateId) => {
      flagsAre({ blockBuilderEnabled: true });
      const res = { json: jest.fn() };
      const next = jest.fn();

      await controller.listPersonalizedBlocks(
        {
          query: { groupId: GROUP, templateId },
          user: { id: 'user-1', role: ROLES.REGULAR_USER },
        },
        res,
        next
      );

      expect(next).toHaveBeenCalledWith(
        expect.objectContaining({ status: 400 })
      );
      expect(res.json).not.toHaveBeenCalled();
      expect(Templates.findOne).not.toHaveBeenCalled();
    }
  );

  it('reads no template when no composed block is saved', async () => {
    personalizedBlockService.getPersonalizedBlocks.mockResolvedValue([
      TEMPLATE_ENTRY,
    ]);

    expect(await list()).toEqual(['Bandeau']);
    expect(Templates.findOne).not.toHaveBeenCalled();
  });

  // Its state cannot be read — corrupt, or written by a newer version after a
  // rollback: every email save would refuse it, whoever inserts it.
  it('offers no composed block whose state cannot be read', async () => {
    flagsAre({ blockBuilderEnabled: true });
    personalizedBlockService.getPersonalizedBlocks.mockResolvedValue([
      TEMPLATE_ENTRY,
      {
        ...entry('Illisible', 'blockBuilderBlock'),
        content: {
          type: 'blockBuilderBlock',
          id: '',
          builderHtml: '<table><tr><td>Bonjour</td></tr></table>',
          builderState: '{not json',
        },
      },
      COMPOSED_ENTRY,
    ]);

    expect(await list()).toEqual(['Bandeau', 'Deux colonnes']);
  });

  it('reads no template for a user who may not compose when only composed blocks are saved', async () => {
    personalizedBlockService.getPersonalizedBlocks.mockResolvedValue([
      TEMPLATE_ENTRY,
      COMPOSED_ENTRY,
    ]);

    expect(await list({ role: ROLES.WRITER })).toEqual(['Bandeau']);
    expect(Templates.findOne).not.toHaveBeenCalled();
  });

  it('keeps the order the library gives', async () => {
    personalizedBlockService.getPersonalizedBlocks.mockResolvedValue([
      COMPOSED_ENTRY,
      TEMPLATE_ENTRY,
    ]);
    flagsAre({ blockBuilderEnabled: true });

    expect(await list()).toEqual(['Deux colonnes', 'Bandeau']);
  });
});

// The same rule holds for every synthetic block, each by its own template
// flag: a saved HTML code block inserted under a template whose HTML code
// block is off is refused by the email save just the same.
describe('the library offers no HTML code block it would refuse', () => {
  it('offers no HTML code block while its flag is off', async () => {
    flagsAre({ blockBuilderEnabled: true, htmlBlockEnabled: false });

    expect(await list()).toEqual(['Bandeau', 'Deux colonnes']);
  });

  it('offers HTML code blocks while their flag is on', async () => {
    flagsAre({ blockBuilderEnabled: false, htmlBlockEnabled: true });

    expect(await list()).toEqual(['Bandeau', 'Code collé']);
  });

  it('judges an HTML code block by its flag alone, for a user who may not compose', async () => {
    flagsAre({ blockBuilderEnabled: true, htmlBlockEnabled: false });

    expect(await list({ role: ROLES.WRITER })).toEqual(['Bandeau']);
  });

  it('reads the template when only HTML code blocks are saved', async () => {
    personalizedBlockService.getPersonalizedBlocks.mockResolvedValue([
      TEMPLATE_ENTRY,
      HTML_CODE_ENTRY,
    ]);
    flagsAre({ htmlBlockEnabled: true });

    expect(await list({ role: ROLES.WRITER })).toEqual([
      'Bandeau',
      'Code collé',
    ]);
    expect(Templates.findOne).toHaveBeenCalledTimes(1);
  });
});
