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

  // The entry is in the settings navigation, not in the bottom bar: under
  // Super administrator for the Platform view (no company needed), under
  // General for the Company view of an admin.
  it.each([
    [ROLES.SUPER_ADMIN, 'superAdmin'],
    [ROLES.GROUP_ADMIN_TECH, 'general'],
    [ROLES.GROUP_ADMIN, 'general'],
    [ROLES.REGULAR_USER, null],
    [ROLES.WRITER, null],
    [ROLES.REVIEWER, null],
  ])('%s: entry shown under %s', (role, category) => {
    const entry = activityNavigationEntry(canOf(VISITORS[role]));
    expect(entry && entry.route).toBe(category ? '/activity' : null);
    expect(entry && entry.category).toBe(category);
  });

  it('shows the bootstrap account, which holds every capability, the Platform entry', () => {
    const entry = activityNavigationEntry(canOf(VISITORS.bootstrap));
    expect(entry).toEqual({
      id: 'activity',
      route: '/activity',
      category: 'superAdmin',
    });
  });

  it('opens the Activity page after sign-in for a super admin and the bootstrap account only', () => {
    const { activityLandingRoute } = require('~/helpers/activity.js');
    expect(activityLandingRoute(canOf(VISITORS[ROLES.SUPER_ADMIN]))).toBe(
      '/activity'
    );
    expect(activityLandingRoute(canOf(VISITORS.bootstrap))).toBe('/activity');
    [
      ROLES.GROUP_ADMIN,
      ROLES.GROUP_ADMIN_TECH,
      ROLES.REGULAR_USER,
      ROLES.WRITER,
      ROLES.REVIEWER,
    ].forEach((role) =>
      expect(activityLandingRoute(canOf(VISITORS[role]))).toBeNull()
    );
  });
});

// The login sends the user back to the consent page it was asked on first
// (ADR 0012), before the Activity page (ADR 0030): a super admin connecting an
// assistant must reach the consent, or the connection fails silently.
describe('where the login sends a user once signed in', () => {
  const { componentOf } = require('../../helpers/mount-sfc.js');
  const CONSENT = '/oauth/consent/abc-123';
  let login;

  beforeAll(() => {
    const stub = {};
    login = componentOf('packages/ui/routes/account/login/index.vue', {
      'vuelidate/lib/validators': { required: () => true },
      '~/helpers/api-routes.js': stub,
      vuex: { mapMutations: () => ({}) },
      'lucide-vue': stub,
      '~/store/page.js': stub,
      '~/helpers/pages-acls.js': require('~/helpers/pages-acls.js'),
      '~/store/user': require('~/store/user'),
      '~/helpers/activity.js': require('~/helpers/activity.js'),
      '~/helpers/two-factor.js': stub,
      '~/helpers/logout-reason.js': stub,
      '../../../../shared/access/return-path.js': require('../../../packages/shared/access/return-path.js'),
      '~/components/account/auth-card.vue': stub,
      '~/components/form/bs-text-field.vue': stub,
      '~/components/account/login-password.vue': stub,
      '~/components/account/two-factor-code.vue': stub,
      '~/components/account/two-factor-setup.vue': stub,
      '~/components/account/recovery-codes.vue': stub,
    });
  });

  async function landingOf(info, query = {}) {
    const push = jest.fn();
    const $route = { query };
    const self = {
      $router: { push },
      $store: { ...storeOf(info), dispatch: jest.fn() },
      returnPath: login.computed.returnPath.call({ $route }),
    };
    await login.methods.signIn.call(self, info);
    return push.mock.calls[0][0];
  }

  it('sends a super admin who signs in from a consent page back to it, not to /activity', async () => {
    expect(
      await landingOf(userOfRole(ROLES.SUPER_ADMIN), { next: CONSENT })
    ).toBe(CONSENT);
  });

  it('sends a super admin to /activity otherwise', async () => {
    expect(await landingOf(userOfRole(ROLES.SUPER_ADMIN))).toBe('/activity');
  });

  it('ignores a next that is not a consent page', async () => {
    expect(
      await landingOf(userOfRole(ROLES.SUPER_ADMIN), { next: '/elsewhere' })
    ).toBe('/activity');
  });

  it.each([
    ['the bootstrap account', '/activity', bootstrapAccount()],
    ['a company admin', '/', userOfRole(ROLES.GROUP_ADMIN)],
  ])('sends %s to %s', async (_, landing, info) => {
    expect(await landingOf(info)).toBe(landing);
  });

  it('sends anyone back to the consent page first', async () => {
    expect(
      await landingOf(userOfRole(ROLES.REGULAR_USER), { next: CONSENT })
    ).toBe(CONSENT);
  });
});

// The home page sends a super admin to the Activity page, except for a link
// that opens a folder or a workspace (`?fid=`, `?wid=`): it keeps going to the
// emails with its query, as before the page existed.
describe('where the home page sends a visitor', () => {
  const fs = require('fs');
  const path = require('path');
  const babel = require('@babel/core');
  const { parseComponent } = require('vue-template-compiler');
  const ROOT = path.join(__dirname, '../../..');
  let middleware;

  beforeAll(() => {
    const file = path.join(ROOT, 'packages/ui/routes/index.vue');
    const { script } = parseComponent(fs.readFileSync(file, 'utf8'));
    const { code } = babel.transformSync(script.content, {
      filename: path.join(path.dirname(file), 'component.js'),
      root: ROOT,
    });
    const imports = {
      '~/routes/mailings/index.vue': { default: {} },
      '~/store/user': require('~/store/user'),
      '../../shared/access/roles.js': require('../../../packages/shared/access/roles.js'),
      '~/helpers/activity.js': require('~/helpers/activity.js'),
    };
    const module = { exports: {} };
    // eslint-disable-next-line no-new-func
    new Function('require', 'module', 'exports', code)(
      (name) => imports[name],
      module,
      module.exports
    );
    ({ middleware } = module.exports.default);
  });

  function homeOf(info, query = {}) {
    const redirect = jest.fn((...args) => args);
    middleware({ store: storeOf(info), redirect, query });
    return redirect.mock.calls[0];
  }

  it('sends a super admin to the Activity page', () => {
    expect(homeOf(userOfRole(ROLES.SUPER_ADMIN))).toEqual(['/activity']);
  });

  it.each([{ fid: 'folder-1' }, { wid: 'workspace-1' }])(
    'sends a super admin who follows a link to a folder or a workspace (%p) to the emails, with the query',
    (query) => {
      expect(homeOf(userOfRole(ROLES.SUPER_ADMIN), query)).toEqual([
        '/mailings',
        query,
      ]);
    }
  );

  it('sends a company admin to the emails, with the query', () => {
    expect(homeOf(userOfRole(ROLES.GROUP_ADMIN), { fid: 'folder-1' })).toEqual([
      '/mailings',
      { fid: 'folder-1' },
    ]);
  });
});
