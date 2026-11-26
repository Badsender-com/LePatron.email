'use strict';

/**
 * Acceptance tests of the light read behind the comments' refresh (ADR 0020):
 * the editor lists the comments every 30 seconds while the panel is open, so
 * checking the access to the email reads its template's company, not the
 * whole email. Creating a comment keeps the full read, for the block snapshot.
 *
 * Turned on by P5 (the comments' controller).
 */

const mongoose = require('mongoose');

jest.mock('../../../packages/server/common/models.common.js');

const {
  Comments,
  Mailings,
} = require('../../../packages/server/common/models.common.js');
const commentService = require('../../../packages/server/comment/comment.service.js');

const ERROR_CODES = require('../../../packages/server/constant/error-codes.js');

const GROUP = new mongoose.Types.ObjectId();
const OTHER_GROUP = new mongoose.Types.ObjectId();
const MAILING = new mongoose.Types.ObjectId();
const user = {
  _id: new mongoose.Types.ObjectId(),
  role: 'reviewer',
  _company: GROUP,
};
const COMMENTS = [{ _id: new mongoose.Types.ObjectId(), text: 'Le titre' }];

// The email as the read returns it, whatever projection, population or lean
// the service chains before awaiting it: the test pins the access rule, not
// the shape of the query.
function emailOf(company) {
  const mailing = { _id: MAILING, _wireframe: { _company: company } };
  const query = {
    select: () => query,
    populate: () => query,
    lean: () => query,
    then: (resolve, reject) => Promise.resolve(mailing).then(resolve, reject),
  };
  Mailings.findById = jest.fn().mockReturnValue(query);
}

beforeEach(() => {
  Comments.find = jest.fn().mockReturnValue({
    sort: jest.fn().mockReturnThis(),
    populate: jest.fn().mockReturnThis(),
    lean: jest.fn().mockResolvedValue(COMMENTS),
  });
});

describe.skip('listing the comments reads the email lightly (ADR 0020, P5)', () => {
  it.each([
    'super_admin',
    'company_admin_tech',
    'company_admin',
    'regular_user',
    'writer',
    'reviewer',
  ])("lists the comments for a %s of the email's company", async (role) => {
    emailOf(GROUP);

    const comments = await commentService.getByMailing({
      mailingId: MAILING.toString(),
      user: { ...user, role },
    });

    expect(comments).toEqual(COMMENTS);
  });

  it('lists the comments of any company for a super admin', async () => {
    emailOf(OTHER_GROUP);

    const comments = await commentService.getByMailing({
      mailingId: MAILING.toString(),
      user: { ...user, role: 'super_admin' },
    });

    expect(comments).toEqual(COMMENTS);
  });

  it.each([
    'company_admin_tech',
    'company_admin',
    'regular_user',
    'writer',
    'reviewer',
  ])(
    'refuses a %s of another company, before reading any comment',
    async (role) => {
      emailOf(OTHER_GROUP);

      await expect(
        commentService.getByMailing({
          mailingId: MAILING.toString(),
          user: { ...user, role },
        })
      ).rejects.toMatchObject({
        status: 403,
        message: ERROR_CODES.COMMENT_MAILING_ACCESS_DENIED,
      });
      expect(Comments.find).not.toHaveBeenCalled();
    }
  );
});
