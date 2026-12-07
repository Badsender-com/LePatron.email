/**
 * @jest-environment jsdom
 */
'use strict';

// The consent of a connected application (ADR 0012), mounted with the server
// simulated. Drafting skills and expertises (skills:write, ADR 0014) is
// offered to the one who may draft, by the design system's checkbox, unticked:
// the answer always says yes or no to it, never something else.

const Vue = require('vue');
const { mountSfc, settle } = require('../../helpers/mount-sfc.js');

const {
  ROLES,
  CAPABILITIES,
  roleCan,
} = require('../../../packages/shared/access/roles.js');

const FILE = 'packages/ui/routes/oauth/consent/_uid.vue';

// Stand-ins for Vuetify's components, not components of the app.
/* eslint-disable vue/one-component-per-file */

// What Vuetify's checkbox does: its `change` carries the new value.
Vue.component('VCheckbox', {
  props: { inputValue: Boolean },
  render(h) {
    return h(
      'button',
      {
        class: 'v-checkbox-stub',
        attrs: { 'aria-checked': String(this.inputValue) },
        on: { click: () => this.$emit('change', !this.inputValue) },
      },
      this.$scopedSlots.label ? this.$scopedSlots.label() : []
    );
  },
});

// What Vuetify's select shows: the text of each item it offers.
Vue.component('VSelect', {
  props: {
    items: { type: Array, default: () => [] },
    itemText: { type: String, default: 'text' },
  },
  render(h) {
    return h(
      'ul',
      { class: 'v-select-stub' },
      this.items.map((item) => h('li', item[this.itemText]))
    );
  },
});

const interaction = (scopes) => ({
  client: { name: 'Claude', registration: 'metadataDocument', host: 'a.dev' },
  account: { name: 'Ada', email: 'ada@example.com' },
  groups: [{ id: 'g1', name: 'Company A' }],
  defaultGroupId: 'g1',
  // Drafting is offered on the platform company only (ADR 0019).
  writableGroupIds: scopes.includes('skills:write') ? ['g1'] : [],
  scopes,
  redirectHost: 'a.dev',
});

function mountConsent(
  scopes,
  {
    $get = jest.fn().mockResolvedValue(interaction(scopes)),
    $post = jest.fn().mockResolvedValue({ redirectTo: '#answered' }),
    role = ROLES.REGULAR_USER,
  } = {}
) {
  const vm = mountSfc(FILE, {
    mocks: {
      $t: (key, params = {}) => [key, ...Object.values(params)].join(' | '),
      $route: { params: { uid: 'u1' }, path: '/oauth/consent/u1' },
      $axios: { $get, $post },
    },
    imports: {
      'lucide-vue': {},
      vuex: {
        mapGetters: () => ({
          can: () => (capability) => roleCan(role, capability),
        }),
      },
      '~/store/user': { CAN: 'can', USER: 'user' },
      '../../../../shared/access/roles.js': { CAPABILITIES },
      '~/helpers/api-routes.js': {
        oauthInteraction: (uid) => `/interaction/${uid}`,
        oauthInteractionConsent: (uid) => `/interaction/${uid}/consent`,
        oauthInteractionDeny: (uid) => `/interaction/${uid}/deny`,
      },
      '~/helpers/pages-acls.js': {},
      '~/components/account/login-logo.vue': {},
      '~/helpers/constants/error-codes.js': require('../../../packages/ui/helpers/constants/error-codes.js'),
    },
  });
  return { vm, $post };
}

const allowButton = (vm) =>
  [...vm.$el.querySelectorAll('v-btn')].find((el) =>
    el.textContent.includes('oauthConsent.allowIn')
  );

describe('the consent of a connected application', () => {
  it('offers drafting with the design system checkbox, unticked', async () => {
    const { vm, $post } = mountConsent(['mcp:read', 'skills:write']);
    await settle(vm);

    const checkbox = vm.$el.querySelector('.v-checkbox-stub');
    expect(vm.$el.querySelector('input[type="checkbox"]')).toBeNull();
    expect(checkbox.getAttribute('aria-checked')).toBe('false');
    expect(checkbox.textContent).toContain('oauthConsent.allowWrite');

    allowButton(vm).dispatchEvent(new Event('click'));
    await settle(vm);

    expect($post).toHaveBeenCalledWith('/interaction/u1/consent', {
      groupId: 'g1',
      allowWrite: false,
    });
  });

  it('grants drafting once ticked, as a boolean', async () => {
    const { vm, $post } = mountConsent(['mcp:read', 'skills:write']);
    await settle(vm);

    vm.$el.querySelector('.v-checkbox-stub').click();
    await settle(vm);
    allowButton(vm).dispatchEvent(new Event('click'));
    await settle(vm);

    expect($post).toHaveBeenCalledWith('/interaction/u1/consent', {
      groupId: 'g1',
      allowWrite: true,
    });
  });

  it('offers no drafting to whoever may not draft', async () => {
    const { vm, $post } = mountConsent(['mcp:read']);
    await settle(vm);

    expect(vm.$el.querySelector('.v-checkbox-stub')).toBeNull();
    allowButton(vm).dispatchEvent(new Event('click'));
    await settle(vm);

    expect($post).toHaveBeenCalledWith('/interaction/u1/consent', {
      groupId: 'g1',
      allowWrite: false,
    });
  });
});

// A super admin's connection differs from anyone else's (ADR 0021, ADR
// 0014): their retex go to the platform company, they read the retex of
// every company, and drafting is offered on the platform company only. Told
// to them alone.
describe('the consent of a super admin', () => {
  const note = (vm) => vm.$el.querySelector('.bs-oauth-consent__super-admin');

  it.each(Object.values(ROLES))(
    'tells what changes for a super admin only, to a %s',
    async (role) => {
      const { vm } = mountConsent(['mcp:read'], { role });
      await settle(vm);

      if (roleCan(role, CAPABILITIES.PLATFORM_MANAGE)) {
        expect(note(vm).textContent).toContain('oauthConsent.superAdminHint');
      } else {
        expect(note(vm)).toBeNull();
      }
    }
  );

  // A super admin's assistant reads the retex of every company: only the
  // mailings are read in the company picked.
  it.each(Object.values(ROLES))(
    'says what stays within the company picked, to a %s',
    async (role) => {
      const { vm } = mountConsent(['mcp:read'], { role });
      await settle(vm);

      expect(
        vm.$el.querySelector('.bs-oauth-consent__group-hint').textContent.trim()
      ).toBe(
        roleCan(role, CAPABILITIES.PLATFORM_MANAGE)
          ? 'oauthConsent.groupHintSuperAdmin'
          : 'oauthConsent.groupHint'
      );
    }
  );

  // A super admin's choice: a client's company, and the platform company,
  // which the server starts them on and names.
  const platformChoice = (scopes, defaultGroupId = 'g2') => ({
    ...interaction(scopes),
    groups: [
      { id: 'g1', name: 'Company A' },
      { id: 'g2', name: 'Badsender' },
    ],
    defaultGroupId,
    platformGroupId: 'g2',
    writableGroupIds: scopes.includes('skills:write') ? ['g2'] : [],
  });
  const mountChoice = (scopes, defaultGroupId) =>
    mountConsent(scopes, {
      $get: jest.fn().mockResolvedValue(platformChoice(scopes, defaultGroupId)),
      role: ROLES.SUPER_ADMIN,
    });
  const groupHint = (vm) =>
    vm.$el.querySelector('.bs-oauth-consent__group-hint').textContent.trim();

  // The platform company is picked for a super admin; another company stays
  // one choice away. With no company picked for them, or one the list does
  // not offer, the user chooses.
  it.each([
    ['the company the server picks', 'g2', 'g2'],
    ['no company when the server picks none', null, null],
    ['no company when the server picks one absent from the list', 'g9', null],
  ])('starts a choice of companies on %s', async (_case, picked, expected) => {
    const { vm } = mountChoice(['mcp:read'], picked);
    await settle(vm);

    expect(vm.groupId).toBe(expected);
  });

  it('names the company it starts on, and leaves writing unticked', async () => {
    const { vm } = mountChoice(['mcp:read', 'skills:write']);
    await settle(vm);

    expect(allowButton(vm).textContent).toContain(
      'oauthConsent.allowIn | Badsender'
    );
    expect(
      vm.$el.querySelector('.v-checkbox-stub').getAttribute('aria-checked')
    ).toBe('false');
  });

  it('marks the platform company in the list, and says how to pick a client', async () => {
    const { vm } = mountChoice(['mcp:read']);
    await settle(vm);

    const items = [...vm.$el.querySelectorAll('.v-select-stub li')].map(
      (li) => li.textContent
    );
    expect(items).toEqual([
      'Company A',
      'oauthConsent.platformGroup | Badsender',
    ]);
    expect(groupHint(vm)).toBe('oauthConsent.groupHintPlatform');
  });

  it('keeps the hint of a super admin once a client company is picked', async () => {
    const { vm } = mountChoice(['mcp:read']);
    await settle(vm);

    vm.groupId = 'g1';
    await settle(vm);

    expect(groupHint(vm)).toBe('oauthConsent.groupHintSuperAdmin');
  });

  it.each([
    [
      'fr',
      require('../../../packages/ui/helpers/locales/fr.js').default,
      /entreprise plateforme/,
    ],
    [
      'en',
      require('../../../packages/ui/helpers/locales/en.js').default,
      /platform company/,
    ],
  ])('says it in %s, naming the platform company', (_l, messages, name) => {
    expect(messages.oauthConsent.superAdminHint).toMatch(name);
    expect(messages.oauthConsent.platformGroup).toMatch(name);
    expect(messages.oauthConsent.platformGroup).toContain('{group}');
  });
});

// What the consent API answers a refusal: its status, and the code the page
// translates (ERROR_CODES.MCP_CONSENT_…).
const refusal = (status, code) =>
  Object.assign(new Error(code), {
    response: { status, data: { message: code, status } },
  });

const buttonOf = (vm, label) =>
  [...vm.$el.querySelectorAll('v-btn')].find((el) =>
    el.textContent.includes(label)
  );

describe('the consent of a connected application, refused', () => {
  it.each([
    [404, 'MCP_CONSENT_EXPIRED', 'oauthConsent.expired'],
    [401, 'MCP_CONSENT_SIGN_IN_REQUIRED', 'oauthConsent.signInRequired'],
    [
      403,
      'MCP_CONSENT_ACCOUNT_CANNOT_CONNECT',
      'oauthConsent.accountCannotConnect',
    ],
    [403, 'MCP_CONSENT_NO_ACCESS', 'oauthConsent.noAccess'],
    [403, 'MCP_CONSENT_NO_MODULE', 'oauthConsent.noModule'],
    [
      403,
      'MCP_CONSENT_CLIENT_OF_ANOTHER_COMPANY',
      'oauthConsent.clientOfAnotherCompany',
    ],
  ])('says why, on a %s %s', async (status, code, text) => {
    const $get = jest.fn().mockRejectedValue(refusal(status, code));
    const { vm } = mountConsent([], { $get });
    await settle(vm);

    expect(vm.$el.querySelector('.bs-oauth-consent__message').textContent).toBe(
      text
    );
  });

  // Whoever manages the platform opens the MCP module and turns MCP access on
  // (ADR 0017): they are told where, anyone else whom to ask.
  describe.each([
    ['MCP_CONSENT_NO_MODULE', 'noModule'],
    ['MCP_CONSENT_NO_ACCESS', 'noAccess'],
  ])('on %s', (code, key) => {
    it.each(Object.values(ROLES))(
      'says where to lift it, or whom to ask, to a %s',
      async (role) => {
        const $get = jest.fn().mockRejectedValue(refusal(403, code));
        const { vm } = mountConsent([], { $get, role });
        await settle(vm);

        expect(
          vm.$el.querySelector('.bs-oauth-consent__message').textContent
        ).toBe(
          roleCan(role, CAPABILITIES.PLATFORM_MANAGE)
            ? `oauthConsent.${key}CanOpen`
            : `oauthConsent.${key}`
        );
      }
    );

    it('names the company picked, when the consent itself is refused', async () => {
      const $post = jest.fn().mockRejectedValue(refusal(403, code));
      const { vm } = mountConsent(['mcp:read'], {
        $post,
        role: ROLES.SUPER_ADMIN,
      });
      await settle(vm);

      allowButton(vm).dispatchEvent(new Event('click'));
      await settle(vm);

      expect(
        vm.$el.querySelector('.bs-oauth-consent__message').textContent
      ).toBe(`oauthConsent.${key}CanOpenIn | Company A`);
    });
  });

  it.each([
    ['fr', require('../../../packages/ui/helpers/locales/fr.js').default],
    ['en', require('../../../packages/ui/helpers/locales/en.js').default],
  ])('names the company in %s when it is known', (_lang, messages) => {
    const { oauthConsent } = messages;
    expect(oauthConsent.noModuleCanOpenIn).toContain('{group}');
    expect(oauthConsent.noAccessCanOpenIn).toContain('{group}');
    expect(oauthConsent.noAccessCanOpen).toMatch(/MCP/);
  });

  it('says why the consent itself is refused', async () => {
    const $post = jest
      .fn()
      .mockRejectedValue(refusal(400, 'MCP_CONSENT_READ_SCOPE_REQUIRED'));
    const { vm } = mountConsent(['mcp:read'], { $post });
    await settle(vm);

    allowButton(vm).dispatchEvent(new Event('click'));
    await settle(vm);

    expect(vm.$el.querySelector('.bs-oauth-consent__message').textContent).toBe(
      'oauthConsent.readScopeRequired'
    );
  });

  it('still lets the user decline, which answers the application', async () => {
    const $get = jest
      .fn()
      .mockRejectedValue(refusal(403, 'MCP_CONSENT_NO_ACCESS'));
    const { vm, $post } = mountConsent([], { $get });
    await settle(vm);

    buttonOf(vm, 'oauthConsent.deny').dispatchEvent(new Event('click'));
    await settle(vm);

    expect($post).toHaveBeenCalledWith('/interaction/u1/deny', undefined);
  });

  it('offers no answer to a request that has expired', async () => {
    const $get = jest
      .fn()
      .mockRejectedValue(refusal(404, 'MCP_CONSENT_EXPIRED'));
    const { vm } = mountConsent([], { $get });
    await settle(vm);

    expect(buttonOf(vm, 'oauthConsent.deny')).toBeUndefined();
  });

  it('offers no answer once the decline finds the request expired', async () => {
    const $get = jest
      .fn()
      .mockRejectedValue(refusal(403, 'MCP_CONSENT_NO_ACCESS'));
    const $post = jest
      .fn()
      .mockRejectedValue(refusal(404, 'MCP_CONSENT_EXPIRED'));
    const { vm } = mountConsent([], { $get, $post });
    await settle(vm);

    buttonOf(vm, 'oauthConsent.deny').dispatchEvent(new Event('click'));
    await settle(vm);

    expect(vm.$el.querySelector('.bs-oauth-consent__message').textContent).toBe(
      'oauthConsent.expired'
    );
    expect(buttonOf(vm, 'oauthConsent.deny')).toBeUndefined();
  });
});
