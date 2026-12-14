'use strict';

// An export to an ESP is an entry of the email's `espIds`. It carries the date
// it was made on, which the Activity page lists (ADR 0030); the entries made
// before the date was stored hold none and are left as they are.

const MAILING_ID = '5f0000000000000000000301';

jest.mock('../../../packages/server/common/models.common', () => ({
  Mailings: { exists: jest.fn(), findOne: jest.fn(), updateOne: jest.fn() },
  Galleries: {},
  Groups: {},
  Workspaces: {},
  Folders: {},
  Tags: {},
  Users: {},
  Templates: {},
}));
jest.mock(
  '../../../packages/server/workspace/workspace.service.js',
  () => ({})
);
jest.mock('../../../packages/server/folder/folder.service.js', () => ({}));
jest.mock('../../../packages/server/template/template.service.js', () => ({}));
jest.mock('../../../packages/server/common/file-manage.service.js', () => ({}));
jest.mock('../../../packages/server/utils/logger.js', () => ({
  log: jest.fn(),
  warn: jest.fn(),
  error: jest.fn(),
}));

const { Mailings } = require('../../../packages/server/common/models.common');
const mailingService = require('../../../packages/server/mailing/mailing.service');

const OLDER = { profileId: 'p0', campaignId: 'c0' };

beforeEach(() => {
  jest.clearAllMocks();
  jest.useFakeTimers('modern');
  jest.setSystemTime(new Date('2026-12-01T09:30:00Z'));
  Mailings.exists.mockResolvedValue(true);
  Mailings.findOne.mockResolvedValue({ espIds: [OLDER] });
  Mailings.updateOne.mockResolvedValue({});
});

afterEach(() => jest.useRealTimers());

describe('updateMailEspIds', () => {
  it('stores the date of the export with it, after the older exports, untouched', async () => {
    await mailingService.updateMailEspIds(MAILING_ID, {
      profileId: 'p1',
      campaignId: 'c1',
    });
    expect(Mailings.updateOne).toHaveBeenCalledTimes(1);
    const [, update] = Mailings.updateOne.mock.calls[0];
    expect(update.espIds).toEqual([
      OLDER,
      {
        profileId: 'p1',
        campaignId: 'c1',
        exportedAt: new Date('2026-12-01T09:30:00Z'),
      },
    ]);
    // An export made before the date was stored is not given one.
    expect(update.espIds[0]).not.toHaveProperty('exportedAt');
  });

  it('refuses an export with no profile or no campaign, and writes nothing', async () => {
    await expect(
      mailingService.updateMailEspIds(MAILING_ID, { profileId: 'p1' })
    ).rejects.toBeDefined();
    expect(Mailings.updateOne).not.toHaveBeenCalled();
  });
});
