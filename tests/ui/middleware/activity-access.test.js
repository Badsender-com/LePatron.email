import authMiddleware from '~/middleware/authentication-check.js';
import { ROLES } from '../../../packages/shared/access/roles.js';
import {
  storeOf,
  userOfRole,
  bootstrapAccount,
} from '../store/user-getters.js';

// The page access rule of the Activity page (epic #1642, ADR 0030): a page
// names the capability it needs in `meta.acl`, and the middleware grants it
// from the capabilities the server sent. No role is compared. Written for
// every visitor, so a role that gains or loses the page changes this table.

const LOGIN = '/account/login';
const GRANTED = 'granted';

function visit(info, acl) {
  const redirect = jest.fn((path) => path);
  return authMiddleware({
    store: storeOf(info),
    redirect,
    route: { meta: [{ acl }] },
  }).then(() =>
    redirect.mock.calls.length ? redirect.mock.calls[0][0] : GRANTED
  );
}

const VISITORS = {
  'signed out': null,
  bootstrap: bootstrapAccount(),
  [ROLES.SUPER_ADMIN]: userOfRole(ROLES.SUPER_ADMIN),
  [ROLES.GROUP_ADMIN_TECH]: userOfRole(ROLES.GROUP_ADMIN_TECH),
  [ROLES.GROUP_ADMIN]: userOfRole(ROLES.GROUP_ADMIN),
  [ROLES.REGULAR_USER]: userOfRole(ROLES.REGULAR_USER),
  [ROLES.WRITER]: userOfRole(ROLES.WRITER),
  [ROLES.REVIEWER]: userOfRole(ROLES.REVIEWER),
};

// Columns: the Company view (activity.read), the Platform view
// (activity.read-platform).
const EXPECTED = {
  'signed out': [LOGIN, LOGIN],
  bootstrap: [GRANTED, GRANTED],
  [ROLES.SUPER_ADMIN]: [GRANTED, GRANTED],
  [ROLES.GROUP_ADMIN_TECH]: [GRANTED, LOGIN],
  [ROLES.GROUP_ADMIN]: [GRANTED, LOGIN],
  [ROLES.REGULAR_USER]: [LOGIN, LOGIN],
  [ROLES.WRITER]: [LOGIN, LOGIN],
  [ROLES.REVIEWER]: [LOGIN, LOGIN],
};

describe('the access rule of the Activity page', () => {
  let acls;

  beforeAll(() => {
    acls = require('~/helpers/pages-acls.js');
  });

  it('covers every role of the product', () => {
    Object.values(ROLES).forEach((role) => {
      expect(EXPECTED).toHaveProperty([role]);
    });
  });

  it('names the capability in the page rule, not a role', () => {
    expect(acls.ACL_ACTIVITY_READ).toBe('activity.read');
    expect(acls.ACL_ACTIVITY_READ_PLATFORM).toBe('activity.read-platform');
  });

  const cases = [];
  Object.keys(EXPECTED).forEach((visitor) => {
    ['ACL_ACTIVITY_READ', 'ACL_ACTIVITY_READ_PLATFORM'].forEach(
      (name, column) => {
        cases.push([visitor, name, EXPECTED[visitor][column]]);
      }
    );
  });

  it.each(cases)('a %s on a %s page: %s', async (visitor, name, outcome) => {
    expect(await visit(VISITORS[visitor], acls[name])).toBe(outcome);
  });
});

// Turned on by #1646 (the page opens from the navigation), #1652 (default view)
describe('which view opens first', () => {
  let activityViewOf;

  beforeAll(() => {
    ({ activityViewOf } = require('~/helpers/activity.js'));
  });

  const canOf = (info) => (capability) =>
    info.capabilities.includes(capability);

  it('opens the Platform view for a super admin, whatever their selected company (#1652)', () => {
    expect(activityViewOf(canOf(VISITORS[ROLES.SUPER_ADMIN]))).toBe('platform');
  });

  it('opens the Platform view for the bootstrap account, which has no company (#1652)', () => {
    expect(activityViewOf(canOf(VISITORS.bootstrap))).toBe('platform');
  });

  it.each([ROLES.GROUP_ADMIN, ROLES.GROUP_ADMIN_TECH])(
    'opens the Company view for a %s',
    (role) => {
      expect(activityViewOf(canOf(VISITORS[role]))).toBe('company');
    }
  );

  it.each([ROLES.REGULAR_USER, ROLES.WRITER, ROLES.REVIEWER])(
    'opens no view for a %s',
    (role) => {
      expect(activityViewOf(canOf(VISITORS[role]))).toBeNull();
    }
  );
});

describe('where the Activity entry appears in the navigation', () => {
  let activityNavigationEntry;

  beforeAll(() => {
    ({ activityNavigationEntry } = require('~/helpers/activity.js'));
  });

  const canOf = (info) => (capability) =>
    info.capabilities.includes(capability);

  // The entry is in the settings navigation (General), not in the bottom bar.
  it.each([
    [ROLES.SUPER_ADMIN, true],
    [ROLES.GROUP_ADMIN_TECH, true],
    [ROLES.GROUP_ADMIN, true],
    [ROLES.REGULAR_USER, false],
    [ROLES.WRITER, false],
    [ROLES.REVIEWER, false],
  ])('%s: entry shown is %s', (role, shown) => {
    const entry = activityNavigationEntry(canOf(VISITORS[role]));
    expect(entry && entry.route).toBe(shown ? '/activity' : null);
  });
});
