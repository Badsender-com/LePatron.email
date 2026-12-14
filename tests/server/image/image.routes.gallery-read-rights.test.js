'use strict';

// Who may list a gallery, played through the real route. Reading is not
// writing: every role of the group lists the gallery of its emails and
// templates, whatever the workspace (the reviewer reads it and changes nothing
// in it), and nobody lists the gallery of another group. The write scope has
// its own test (image.routes.gallery-rights).
//
// The models answer like MongoDB would: findOne honours `_id` and `_company`.

jest.mock('sharp', () => jest.fn());
jest.mock('../../../packages/server/common/models.common.js', () => ({
  CacheImages: { findOne: jest.fn() },
  Galleries: { findOne: jest.fn() },
  Mailings: { findOne: jest.fn() },
  Templates: { findOne: jest.fn() },
  Workspaces: {},
  Folders: {},
  Groups: {},
  Tags: {},
  Users: {},
}));

const express = require('express');
const request = require('../../helpers/local-request.js');

const config = require('../../../packages/server/node.config.js');
const {
  Galleries,
  Mailings,
  Templates,
} = require('../../../packages/server/common/models.common.js');
const ERROR_CODES = require('../../../packages/server/constant/error-codes.js');
const { ROLES } = require('../../../packages/shared/access/roles.js');

const GROUP = '507f1f77bcf86cd799439b01';
const OTHER_GROUP = '507f1f77bcf86cd799439c01';
const PLATFORM_GROUP = '507f1f77bcf86cd799439a01';
const PARENT_ID = '507f1f77bcf86cd799439055';
const IMAGE_NAME = `${PARENT_ID}-0123456789abcdef.png`;

const userOfRole = (role) => ({
  id: '507f1f77bcf86cd799439101',
  role,
  group: { id: role === ROLES.SUPER_ADMIN ? PLATFORM_GROUP : GROUP },
});
const bootstrapAccount = { id: config.admin.id, name: 'admin' };

let router;
beforeAll(() => {
  router = require('../../../packages/server/image/image.routes.js');
});

function listAs(user) {
  const server = express();
  server.use((req, _res, next) => {
    req.user = user;
    next();
  });
  server.use('/api/images', router);
  server.use((err, _req, res, _next) => {
    res.status(err.status || 500).json({ message: err.message });
  });
  return request(server).get(`/api/images/gallery/${PARENT_ID}`);
}

const findIn = (documents) => (query) =>
  Promise.resolve(
    documents.find(
      (doc) =>
        String(doc._id) === String(query._id) &&
        (!query._company || String(doc._company) === String(query._company))
    ) || null
  );

// The parent of the gallery: an email or a template of `group`, or nothing.
function parentIs(collection, group) {
  const parent = { _id: PARENT_ID, _company: group };
  Mailings.findOne.mockImplementation(
    findIn(collection === 'mailing' ? [parent] : [])
  );
  Templates.findOne.mockImplementation(
    findIn(collection === 'template' ? [parent] : [])
  );
}

beforeEach(() => {
  jest.clearAllMocks();
  Galleries.findOne.mockResolvedValue({ files: [{ name: IMAGE_NAME }] });
});

async function expectListing(user, status) {
  const res = await listAs(user);
  expect(res.status).toBe(status);
  if (status === 403) {
    expect(res.body.message).toBe(ERROR_CODES.FORBIDDEN_GALLERY_ACCESS);
    expect(res.body.files).toBeUndefined();
    expect(Galleries.findOne).not.toHaveBeenCalled();
  } else {
    expect(res.body.files).toHaveLength(1);
  }
}

// Expected answer for each role: [parent of its group, of another group].
const READ_RIGHTS = [
  [ROLES.SUPER_ADMIN, 200, 200],
  [ROLES.GROUP_ADMIN_TECH, 200, 403],
  [ROLES.GROUP_ADMIN, 200, 403],
  [ROLES.REGULAR_USER, 200, 403],
  [ROLES.WRITER, 200, 403],
  [ROLES.REVIEWER, 200, 403],
];
const column = (index) => READ_RIGHTS.map((row) => [row[0], row[index]]);

describe.each([
  ['an email', 'mailing'],
  ['a template', 'template'],
])('listing the gallery of %s', (_what, collection) => {
  it.each(column(1))('%s: %i in its group', async (role, status) => {
    parentIs(collection, GROUP);
    await expectListing(userOfRole(role), status);
  });

  it.each(column(2))('%s: %i in another group', async (role, status) => {
    parentIs(collection, OTHER_GROUP);
    await expectListing(userOfRole(role), status);
  });
});

describe('the scope of the listing', () => {
  it("reads the parent in the user's group only", async () => {
    parentIs('mailing', GROUP);

    await listAs(userOfRole(ROLES.REVIEWER));

    expect(Mailings.findOne).toHaveBeenCalledWith(
      { _id: PARENT_ID, _company: GROUP },
      expect.anything()
    );
  });

  // The same answer as a parent of another group: the code does not tell what
  // exists elsewhere.
  it('answers a parent that does not exist like one of another group', async () => {
    parentIs('none');

    await expectListing(userOfRole(ROLES.REGULAR_USER), 403);
  });

  it('lets the bootstrap account list any gallery', async () => {
    parentIs('mailing', OTHER_GROUP);

    await expectListing(bootstrapAccount, 200);
  });
});
