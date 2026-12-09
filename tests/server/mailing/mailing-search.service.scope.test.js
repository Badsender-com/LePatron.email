'use strict';

// Searching every accessible workspace (epic #1144, ADR 0007): the search
// looks through every email of the user's accessible workspaces, in any folder
// or subfolder, within their group (the selected group for a super admin). The
// database applies the rights on the explicit list of accessible locations:
// nothing from another workspace comes back, not even in the count. Each row
// says where the email is and whether the user may open it from there.
//
// The models are in-memory fakes that answer a query as Mongoose and MongoDB
// would (tests/helpers/fake-listing-models.js); the data set is in
// mailing-search.fixtures.js.

const ERROR_CODES = require('../../../packages/server/constant/error-codes.js');
const { createListingStore } = require('../../helpers/fake-listing-models.js');
const {
  MAILINGS,
  CLIENT_GROUP,
  OTHER_GROUP,
  NEWSLETTERS,
  PROMOTIONS,
  YEAR_2026,
  SPRING,
  ARCHIVE,
  OLD,
  IN_NEWSLETTERS,
  IN_PROMOTIONS,
  IN_CLIENT_GROUP,
  seed,
  frank,
  wendy,
  rita,
  companyAdmin,
  techAdmin,
  superAdmin,
  bootstrapAccount,
  BY_NAME,
  names,
  docNamed,
} = require('./mailing-search.fixtures.js');

const mockStore = createListingStore();

jest.mock('../../../packages/server/common/models.common.js', () =>
  require('./mailing-search.fixtures.js').modelsOver(mockStore)
);
jest.mock('../../../packages/server/template/template.service.js', () => ({}));
jest.mock('../../../packages/server/common/file-manage.service.js', () => ({}));
jest.mock('../../../packages/server/utils/logger.js', () => ({
  log: jest.fn(),
  info: jest.fn(),
  warn: jest.fn(),
  error: jest.fn(),
}));

const {
  searchMailings,
  findReadableMailings,
  locateReadableMailing,
} = require('../../../packages/server/mailing/mailing-search.service');

function search(user, { filters = {}, pagination = BY_NAME } = {}) {
  return searchMailings({ user, filters, pagination });
}
const rows = (result) =>
  result.items.docs.map(({ name, hasAccess }) => [name, hasAccess]);
const openable = (list, hasAccess) => list.map((name) => [name, hasAccess]);

describe('searching every accessible workspace, its scope', () => {
  beforeEach(() => seed(mockStore));

  describe('which emails come back, for every role', () => {
    // The group keeps each workspace to its members. Every role may search;
    // what comes back depends on the workspaces, not on the role, but for the
    // admins, who read the whole group.
    it.each([
      [
        'a super admin, in the selected group',
        superAdmin(CLIENT_GROUP),
        IN_CLIENT_GROUP,
      ],
      ['a tech admin', techAdmin, IN_CLIENT_GROUP],
      ['a company admin', companyAdmin, IN_CLIENT_GROUP],
      ['a regular user, member of Newsletters', frank, IN_NEWSLETTERS],
      ['a writer, member of Newsletters', wendy, IN_NEWSLETTERS],
      ['a reviewer, member of Promotions', rita, IN_PROMOTIONS],
    ])(
      '%s finds the emails of its accessible workspaces, in any folder or subfolder, and may open them',
      async (_, user, expected) => {
        const result = await search(user);

        expect(rows(result)).toEqual(openable(expected, true));
        expect(result.items.totalDocs).toBe(expected.length);
      }
    );

    // Every email of the data set has an "s" in its name: a name keeps the
    // same scope, which it reads from the index rather than from the emails.
    it.each([
      ['a super admin', superAdmin(CLIENT_GROUP), IN_CLIENT_GROUP],
      ['a company admin', companyAdmin, IN_CLIENT_GROUP],
      ['a member of Newsletters', frank, IN_NEWSLETTERS],
      ['a member of Promotions', rita, IN_PROMOTIONS],
    ])(
      '%s finds the same emails, and counts them, when a name narrows the search',
      async (_, user, expected) => {
        const result = await search(user, { filters: { name: 'S' } });

        expect(rows(result)).toEqual(openable(expected, true));
        expect(result.items.totalDocs).toBe(expected.length);
      }
    );

    it('never returns an email of a workspace the user cannot access, nor of its folders, nor counts it', async () => {
      const result = await search(frank, { filters: { name: 'spring' } });

      expect(names(result)).toEqual(['Spring sale', 'Spring teaser']);
      expect(result.items.totalDocs).toBe(2);
    });

    it('covers every workspace of the group for every member when the group opens all workspaces to its users', async () => {
      seed(mockStore, { openWorkspaces: true });

      expect(names(await search(frank))).toEqual(IN_CLIENT_GROUP);
      expect(names(await search(rita))).toEqual(IN_CLIENT_GROUP);
    });

    it('never returns an email whose location is gone', async () => {
      const result = await search(companyAdmin, {
        filters: { name: 'orphan' },
      });

      expect(names(result)).toEqual([]);
      expect(result.items.totalDocs).toBe(0);
    });

    it('limits a super admin to the selected group', async () => {
      const inOtherGroup = await search(superAdmin(OTHER_GROUP));

      expect(names(inOtherGroup)).toEqual([
        'Spring deep elsewhere',
        'Spring elsewhere',
      ]);
    });

    it('refuses the bootstrap account, which stays in the settings', async () => {
      await expect(search(bootstrapAccount)).rejects.toMatchObject({
        status: 403,
        message: ERROR_CODES.FORBIDDEN_RESOURCE_OR_ACTION,
      });
    });
  });

  describe('what each email says', () => {
    it('gives its location: workspace, folder, subfolder', async () => {
      const result = await search(companyAdmin);
      const newsletters = { id: NEWSLETTERS, name: 'Newsletters' };
      const promotions = { id: PROMOTIONS, name: 'Promotions' };

      expect(docNamed(result, 'Weekly news').location).toEqual({
        workspace: newsletters,
      });
      expect(docNamed(result, 'Spring sale').location).toEqual({
        workspace: newsletters,
        folder: { id: YEAR_2026, name: '2026' },
      });
      // Its subfolder still carries the workspace: the parent folder decides.
      expect(docNamed(result, 'Spring teaser').location).toEqual({
        workspace: newsletters,
        folder: { id: YEAR_2026, name: '2026' },
        subfolder: { id: SPRING, name: 'Spring' },
      });
      expect(docNamed(result, 'Spring promo').location).toEqual({
        workspace: promotions,
      });
      expect(docNamed(result, 'Spring archive').location).toEqual({
        workspace: promotions,
        folder: { id: ARCHIVE, name: 'Archive' },
      });
      expect(docNamed(result, 'Spring old').location).toEqual({
        workspace: promotions,
        folder: { id: ARCHIVE, name: 'Archive' },
        subfolder: { id: OLD, name: 'Old' },
      });
    });

    it('says whether the user may open it, as the listing of its location does', async () => {
      seed(mockStore, { openWorkspaces: true });

      // Frank and Rita read each other's workspace through the group setting,
      // without being one of its members: they may not open its emails from
      // their location either.
      expect(rows(await search(frank))).toEqual([
        ...openable(IN_PROMOTIONS, false),
        ...openable(IN_NEWSLETTERS, true),
      ]);
      expect(rows(await search(rita))).toEqual([
        ...openable(IN_PROMOTIONS, true),
        ...openable(IN_NEWSLETTERS, false),
      ]);
    });
  });
});

// A mailing named by its id, read by the rule of the search (ADR 0007): what
// another module, the MCP server, asks before it points at an email.
describe('a mailing the user may read', () => {
  beforeEach(() => seed(mockStore));

  const idOf = (name) => MAILINGS.find((m) => m.name === name)._id;

  it('finds those of an accessible workspace, and none of another', async () => {
    const found = await findReadableMailings(frank, [
      idOf('Weekly news'),
      idOf('Spring promo'),
      idOf('Spring old'),
    ]);

    expect(found).toEqual([{ _id: idOf('Weekly news') }]);
  });

  // A check of a right never reads an email's content.
  it('reads the id alone unless told what to read', async () => {
    expect(await findReadableMailings(frank, [idOf('Weekly news')])).toEqual([
      { _id: idOf('Weekly news') },
    ]);
  });

  it('reads many at once, each once, and takes text that is no id as none', async () => {
    const found = await findReadableMailings(
      frank,
      [idOf('Weekly news'), idOf('Weekly news'), { $ne: null }, 'nope'],
      { name: 1 }
    );

    expect(found.map((m) => m.name)).toEqual(['Weekly news']);
  });
});

// A mailing read with where it sits, for the MCP server to read one (#1304):
// the same rule, and nothing of it read before the rule let it through.
describe('a mailing the user may read, and where it sits', () => {
  beforeEach(() => seed(mockStore));

  const idOf = (name) => MAILINGS.find((m) => m.name === name)._id;
  const newsletters = { id: NEWSLETTERS, name: 'Newsletters' };

  it.each([
    ['at the root of a workspace', 'Weekly news', { workspace: newsletters }],
    [
      'in a folder',
      'Spring sale',
      { workspace: newsletters, folder: { id: YEAR_2026, name: '2026' } },
    ],
    [
      'in a subfolder',
      'Spring teaser',
      {
        workspace: newsletters,
        folder: { id: YEAR_2026, name: '2026' },
        subfolder: { id: SPRING, name: 'Spring' },
      },
    ],
  ])('says where one %s sits', async (_where, name, location) => {
    const found = await locateReadableMailing(frank, idOf(name), 'name');

    expect(found.mailing.name).toBe(name);
    expect(found.location).toEqual(location);
  });

  it('reads what it is told, kept or left out', async () => {
    const kept = await locateReadableMailing(
      frank,
      idOf('Weekly news'),
      'name'
    );
    const left = await locateReadableMailing(
      frank,
      idOf('Weekly news'),
      '-name'
    );

    expect(kept.mailing).not.toHaveProperty('author');
    expect(left.mailing).not.toHaveProperty('name');
    expect(left.mailing).toHaveProperty('author');
  });

  it('keeps a super admin to the selected group', async () => {
    const admin = superAdmin(CLIENT_GROUP);

    expect(
      await locateReadableMailing(admin, idOf('Spring old'), 'name')
    ).not.toBeNull();
    expect(
      await locateReadableMailing(admin, idOf('Spring elsewhere'), 'name')
    ).toBeNull();
  });

  it.each([
    ['a workspace the user cannot access', () => idOf('Spring promo')],
    ['a subfolder of such a workspace', () => idOf('Spring old')],
    ['another group', () => idOf('Spring elsewhere')],
    ['text that is no id', () => ({ $ne: null })],
  ])('finds none in %s', async (_case, id) => {
    expect(await locateReadableMailing(frank, id(), '-data')).toBeNull();
  });
});
