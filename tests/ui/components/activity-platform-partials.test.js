/**
 * @jest-environment jsdom
 */
'use strict';

// The filters and the comparison chart of the Platform view (ADR 0030) are
// partials of their own: the view owns the filters and the companies, the
// partials show them and send each change back.

const { mountSfc, settle } = require('../../helpers/mount-sfc.js');
const activity = require('~/helpers/activity.js');
const groupStatus = require('~/helpers/group-status.js');

const PARTIALS = 'packages/ui/routes/activity/__partials';
const mocks = { $t: (key) => key, $i18n: { locale: 'en' } };

// Vuetify's tooltip as far as the page uses it: its activator, then its text.
require('vue').component('VTooltip', {
  render(h) {
    return h('span', { class: 'tooltip-stub' }, [
      this.$scopedSlots.activator({ on: {}, attrs: {} }),
      h('span', { class: 'tooltip-text' }, this.$slots.default),
    ]);
  },
});

afterEach(() => {
  document.body.innerHTML = '';
});

describe('the filters of the Platform view', () => {
  function mountFilters(filters) {
    return mountSfc(`${PARTIALS}/activity-platform-filters.vue`, {
      props: {
        period: { preset: 'current', from: '2026-04', to: '2026-04' },
        filters,
        companyOptions: [{ id: 'a', name: 'Company A' }],
        firstMonth: null,
      },
      mocks,
      imports: {
        '~/components/activity/activity-info-tip.vue': {},
        '~/components/activity/activity-period-picker.vue': {},
        '~/components/form/bs-select.vue': {},
        '~/helpers/group-status.js': groupStatus,
        '~/helpers/activity.js': activity,
      },
    });
  }

  const DEFAULT = {
    statuses: [...activity.DEFAULT_PLATFORM_STATUSES],
    companies: [activity.ALL_COMPANIES],
  };

  it('sends the whole filters back when a company is picked, the statuses kept', () => {
    const vm = mountFilters(DEFAULT);
    const sent = jest.fn();
    vm.$on('filters', sent);
    vm.changeCompanies([activity.ALL_COMPANIES, 'a']);
    expect(sent).toHaveBeenCalledWith({
      statuses: DEFAULT.statuses,
      companies: activity.selectCompanies([activity.ALL_COMPANIES, 'a']),
    });
  });

  it('sends the whole filters back when a status is ticked, the companies kept', () => {
    const vm = mountFilters(DEFAULT);
    const sent = jest.fn();
    vm.$on('filters', sent);
    vm.changeStatuses(['active', 'demo']);
    expect(sent).toHaveBeenCalledWith({
      statuses: activity.selectStatuses(['active', 'demo']),
      companies: DEFAULT.companies,
    });
  });

  // The tooltips of the row: the info icons, by what they say.
  const tips = (vm) =>
    [...vm.$el.querySelectorAll('activity-info-tip')].map((tip) =>
      tip.getAttribute('text')
    );

  it('says only the active companies are shown, in a tooltip, while the default holds', async () => {
    const vm = mountFilters(DEFAULT);
    await settle(vm);
    expect(tips(vm)).toEqual(['activity.statusFilterHint']);
    expect(vm.$el.textContent).not.toContain('activity.statusFilterHint');
  });

  it('drops that tooltip once another status is ticked', async () => {
    const vm = mountFilters({ ...DEFAULT, statuses: ['active', 'demo'] });
    await settle(vm);
    expect(tips(vm)).toEqual([]);
  });

  it('has no panel and no line of information between the fields and the cards', async () => {
    const vm = mountFilters(DEFAULT);
    await settle(vm);
    expect(vm.$el.querySelectorAll('p')).toHaveLength(0);
  });
});

describe('the comparison chart of the Platform view', () => {
  const COMPANIES = [
    { id: 'a', name: 'A', emails: 3 },
    { id: 'b', name: 'B', emails: 7 },
  ];

  function mountComparison(props) {
    return mountSfc(`${PARTIALS}/activity-platform-comparison.vue`, {
      props: { companies: COMPANIES, ...props },
      mocks,
      imports: {
        '~/components/activity/activity-chart.vue': {},
        '~/components/form/bs-select.vue': {},
        '~/helpers/activity.js': activity,
      },
    });
  }

  it('sends back the company of the bar clicked', () => {
    const vm = mountComparison();
    const picked = jest.fn();
    vm.$on('select', picked);
    vm.pick(vm.ranked.findIndex(({ id }) => id === 'b'));
    expect(picked).toHaveBeenCalledWith(expect.objectContaining({ id: 'b' }));
  });

  it('marks the bar of the company whose users are listed, none otherwise', () => {
    expect(mountComparison().chartSelected).toBe(-1);
    const vm = mountComparison({ selectedId: 'a' });
    expect(vm.ranked[vm.chartSelected].id).toBe('a');
  });

  it('asks the view to read again from its error state', async () => {
    const vm = mountComparison({ failed: true });
    const retry = jest.fn();
    vm.$on('retry', retry);
    await settle(vm);
    vm.$el.querySelector('[role="alert"] v-btn').click();
    expect(retry).toHaveBeenCalled();
  });
});

describe('the users list of the Platform view', () => {
  const { componentOf } = require('../../helpers/mount-sfc.js');
  const cursorList = componentOf(`${PARTIALS}/activity-cursor-list.vue`, {
    '~/components/data-table/bs-data-table.vue': {},
    '~/components/activity/activity-metric-icon.vue': {},
    '~/components/activity/activity-export-link.vue': {},
    '~/helpers/activity.js': activity,
  });
  // The select of the design system, as far as the section uses it: it holds
  // its items and hands a pick back.
  const SelectStub = {
    name: 'BsSelect',
    props: {
      value: { default: null },
      items: { type: Array, default: () => [] },
    },
    render(h) {
      return h('div', { class: 'select-stub' });
    },
  };

  function mountUsers(props) {
    const vm = mountSfc(`${PARTIALS}/activity-platform-users.vue`, {
      props: {
        companies: [
          { id: 'b', name: 'Beta' },
          { id: 'a', name: 'Alpha' },
        ],
        ...props,
      },
      mocks,
      imports: {
        '~/components/activity/activity-status-text.vue': {},
        '~/components/form/bs-select.vue': SelectStub,
        '~/helpers/constants/roles.js': require('~/helpers/constants/roles.js'),
        '~/helpers/api-routes.js': require('~/helpers/api-routes.js'),
        '~/helpers/activity.js': activity,
        './activity-cursor-list.vue': cursorList,
      },
    });
    return { vm, get: axios.$get };
  }

  const select = (vm) => vm.$el.querySelector('.select-stub').__vue__;

  // The list inside the section is a child: it reads the same mocks.
  const Vue = require('vue');
  let axios;
  beforeEach(() => {
    axios = { $get: jest.fn().mockResolvedValue({ items: [] }) };
    Object.assign(Vue.prototype, { ...mocks, $axios: axios });
  });
  afterEach(() => {
    ['$t', '$i18n', '$axios'].forEach((key) => delete Vue.prototype[key]);
  });

  it('is on the page before a company is picked, says to pick one, and asks nothing', async () => {
    const { vm, get } = mountUsers({ companyId: '' });
    await settle(vm);
    expect(vm.$el.textContent).toContain('activity.usersTitle');
    expect(vm.$el.textContent).toContain('activity.usersPickCompany');
    expect(get).not.toHaveBeenCalled();
  });

  it('offers the companies of the view, by name, in its select', async () => {
    const { vm } = mountUsers({ companyId: '' });
    await settle(vm);
    expect(select(vm).items.map(({ text }) => text)).toEqual(['Alpha', 'Beta']);
  });

  it('sends the company picked back to the view', async () => {
    const { vm } = mountUsers({ companyId: '' });
    const change = jest.fn();
    vm.$on('change', change);
    await settle(vm);
    select(vm).$emit('input', 'a');
    expect(change).toHaveBeenCalledWith('a');
  });

  it('lists the users of the company picked, and stops saying to pick one', async () => {
    const { vm, get } = mountUsers({ companyId: 'a' });
    await settle(vm);
    expect(get).toHaveBeenCalledWith(
      expect.any(String),
      expect.objectContaining({
        params: expect.objectContaining({ companyId: 'a' }),
      })
    );
    expect(select(vm).value).toBe('a');
    expect(vm.$el.textContent).not.toContain('activity.usersPickCompany');
  });

  it('has no icon before its title', () => {
    const { vm } = mountUsers({ companyId: '' });
    expect(vm.$el.querySelector('activity-metric-icon')).toBeNull();
  });
});

describe('the freshness of the figures, in the header of the page', () => {
  function mountFreshness(props) {
    return mountSfc(`${PARTIALS}/activity-freshness.vue`, {
      props,
      mocks,
      imports: {
        'lucide-vue': { RefreshCw: {} },
        '~/components/activity/activity-info-tip.vue': {},
        '~/helpers/activity.js': activity,
      },
    });
  }

  const button = (vm) => vm.$el.querySelector('v-btn');

  it('says the date of the figures, and refreshes them from a discreet icon named in a tooltip', async () => {
    const vm = mountFreshness({ computedAt: '2026-12-03T13:21:00.000Z' });
    const refresh = jest.fn();
    vm.$on('refresh', refresh);
    await settle(vm);
    expect(vm.$el.textContent).toContain('activity.computedAt');
    expect(button(vm).hasAttribute('icon')).toBe(true);
    expect(button(vm).getAttribute('aria-label')).toBe('activity.refresh');
    expect(vm.$el.querySelector('.tooltip-text').textContent).toContain(
      'activity.refresh'
    );
    button(vm).click();
    expect(refresh).toHaveBeenCalled();
  });

  it('says from which month the figures are available in the tooltip of their date', async () => {
    const vm = mountFreshness({
      computedAt: '2026-12-03T13:21:00.000Z',
      historyText: 'Figures available from November 2026.',
    });
    await settle(vm);
    expect(vm.infoTexts).toEqual([
      'activity.computedHint',
      'Figures available from November 2026.',
    ]);
    expect(vm.$el.querySelector('activity-info-tip')).not.toBeNull();
  });

  it('keeps the loading state of a refresh on the button', async () => {
    const vm = mountFreshness({
      computedAt: '2026-12-03T13:21:00.000Z',
      refreshing: true,
    });
    await settle(vm);
    expect(button(vm).getAttribute('loading')).toBe('true');
    expect(button(vm).getAttribute('disabled')).toBe('true');
  });

  it('says the figures were never calculated, and calculates them with the same button', async () => {
    const vm = mountFreshness({ computedAt: null });
    await settle(vm);
    expect(vm.$el.textContent).toContain('activity.neverComputed');
    expect(button(vm).getAttribute('aria-label')).toBe('activity.compute');
  });

  it('says nothing while the figures load, or when they failed', async () => {
    const loading = mountFreshness({ computedAt: null, loading: true });
    const failed = mountFreshness({ computedAt: null, failed: true });
    await settle(loading);
    expect(loading.$el.nodeType).toBe(Node.COMMENT_NODE);
    expect(failed.$el.nodeType).toBe(Node.COMMENT_NODE);
  });
});

describe('an info icon of the page', () => {
  function mountTip(text) {
    return mountSfc('packages/ui/components/activity/activity-info-tip.vue', {
      props: { text, label: 'More about: Status' },
      mocks,
      imports: { 'lucide-vue': { Info: {} } },
    });
  }

  it('is a button named by what it explains, described by the text of its tooltip', async () => {
    const vm = mountTip(['What an active user is.', 'Since when.']);
    await settle(vm);
    const icon = vm.$el.querySelector('button');
    expect(icon.getAttribute('aria-label')).toBe('More about: Status');
    const described = document.getElementById(
      icon.getAttribute('aria-describedby')
    );
    expect(described.textContent).toBe('What an active user is. Since when.');
    expect(vm.$el.querySelector('.tooltip-text').textContent).toContain(
      'What an active user is.'
    );
  });

  it('shows nothing without a text', () => {
    expect(mountTip(['']).$el.nodeType).toBe(Node.COMMENT_NODE);
  });
});

describe('the Platform view', () => {
  const SUMMARY = {
    companies: [
      { id: 'a', name: 'Alpha', status: 'active', emails: 3 },
      { id: 'b', name: 'Beta', status: 'active', emails: 7 },
    ],
    companyOptions: [
      { id: 'a', name: 'Alpha' },
      { id: 'b', name: 'Beta' },
    ],
    totals: { emails: 10 },
    computedAt: '2026-12-03T13:21:00.000Z',
    historyFrom: '2026-11',
    historyComplete: false,
    firstMonth: '2026-11',
  };
  // The partials of the view, as plain components that keep their props.
  const stub = (name, props) => ({
    name,
    props,
    render(h) {
      return h('div', { class: `stub-${name}` });
    },
  });
  const Users = stub('users', ['companies', 'companyId']);
  const Comparison = stub('comparison', ['companies', 'selectedId']);

  function mountView(query = {}) {
    const push = jest.fn();
    const replace = jest.fn().mockResolvedValue();
    const post = jest.fn().mockResolvedValue({});
    const get = jest.fn().mockResolvedValue(SUMMARY);
    const vm = mountSfc(`${PARTIALS}/activity-platform-view.vue`, {
      props: {
        period: { preset: 'current', from: '2026-12', to: '2026-12' },
      },
      mocks: {
        ...mocks,
        $axios: { $get: get, $post: post },
        $router: { push, replace },
        $route: { query },
      },
      imports: {
        vuex: {
          mapGetters: () => ({
            can() {
              return () => true;
            },
          }),
        },
        '~/components/activity/activity-export-link.vue': {},
        '~/components/activity/activity-status-text.vue': {},
        '~/components/data-table/bs-data-table.vue': {},
        '~/helpers/group-status.js': groupStatus,
        '~/helpers/api-routes.js': require('~/helpers/api-routes.js'),
        '~/store/user.js': { CAN: 'CAN', USER: 'user' },
        '../../../../shared/access/roles.js': require('../../../packages/shared/access/roles.js'),
        '~/helpers/activity.js': activity,
        '~/helpers/activity-query.js': require('~/helpers/activity-query.js'),
        './activity-kpis.vue': stub('kpis', []),
        './activity-platform-comparison.vue': Comparison,
        './activity-platform-filters.vue': stub('filters', []),
        './activity-platform-users.vue': Users,
      },
    });
    return { vm, push, replace, post, get };
  }

  const child = (vm, name) =>
    vm.$el.querySelector(`.stub-${name}`) &&
    vm.$el.querySelector(`.stub-${name}`).__vue__;

  it('opens the Company view of the row clicked', async () => {
    const { vm, push } = mountView();
    await settle(vm);
    vm.openCompany(SUMMARY.companies[1]);
    expect(push).toHaveBeenCalledWith({
      path: '/activity',
      query: { companyId: 'b' },
    });
  });

  it('opens the Company view with the filters in its address, for the way back', async () => {
    const { vm, push } = mountView({ status: 'active,demo', period: 'year' });
    await settle(vm);
    vm.openCompany(SUMMARY.companies[0]);
    expect(push).toHaveBeenCalledWith({
      path: '/activity',
      query: { status: 'active,demo', period: 'year', companyId: 'a' },
    });
  });

  it('starts from the filters of its address', async () => {
    const { vm, get } = mountView({ status: 'active,demo,nope' });
    await settle(vm);
    expect(vm.filters.statuses).toEqual(['active', 'demo']);
    expect(get.mock.calls[0][1].params.status).toBe('active,demo');
  });

  it('writes a change of filter into its address, replacing the entry', async () => {
    const { vm, replace } = mountView({ period: 'year' });
    await settle(vm);
    vm.filters = { ...vm.filters, statuses: ['active', 'inactive'] };
    await vm.$nextTick();
    expect(replace).toHaveBeenCalledWith({
      query: { period: 'year', status: 'active,inactive' },
    });
  });

  it('shows the users section from the start, with no company picked, over the companies of the table', async () => {
    const { vm } = mountView();
    await settle(vm);
    expect(child(vm, 'users').companyId).toBe('');
    expect(child(vm, 'users').companies.map(({ id }) => id)).toEqual([
      'a',
      'b',
    ]);
  });

  it('picks the company of the users section from a bar of the comparison, which marks it', async () => {
    const { vm } = mountView();
    await settle(vm);
    child(vm, 'comparison').$emit('select', SUMMARY.companies[1]);
    await vm.$nextTick();
    expect(child(vm, 'users').companyId).toBe('b');
    expect(child(vm, 'comparison').selectedId).toBe('b');
  });

  it('takes the pick of the users select', async () => {
    const { vm } = mountView();
    await settle(vm);
    child(vm, 'users').$emit('change', 'a');
    await vm.$nextTick();
    expect(child(vm, 'users').companyId).toBe('a');
  });

  it('hands the page the freshness of its figures, the missing history included', async () => {
    const { vm } = mountView();
    const sent = jest.fn();
    vm.$on('freshness', sent);
    await settle(vm);
    expect(sent).toHaveBeenLastCalledWith(
      expect.objectContaining({
        computedAt: SUMMARY.computedAt,
        historyText: 'activity.historyIncomplete',
        loading: false,
        refreshing: false,
      })
    );
  });

  it('recomputes the figures on a refresh, then reads them again, and says when that failed', async () => {
    const { vm, post, get } = mountView();
    await settle(vm);
    const reads = get.mock.calls.length;
    await vm.refresh();
    expect(post).toHaveBeenCalledWith('/activity/platform/rollups/refresh');
    expect(get.mock.calls.length).toBe(reads + 1);
    post.mockRejectedValueOnce(new Error('down'));
    await vm.refresh();
    await settle(vm);
    expect(vm.$el.querySelector('v-alert[role="alert"]')).not.toBeNull();
  });
});

describe('the pages of a list, by cursor', () => {
  // 30 rows, 25 a page: the server hands the cursor of the second page.
  const ROWS = Array.from({ length: 30 }, (_, index) => ({ id: `r${index}` }));
  const pageOf = (_url, { params }) =>
    Promise.resolve(
      params.cursor === 'c25'
        ? { items: ROWS.slice(25), nextCursor: null }
        : { items: ROWS.slice(0, 25), nextCursor: 'c25' }
    );

  function mountList() {
    const get = jest.fn(pageOf);
    const vm = mountSfc(`${PARTIALS}/activity-cursor-list.vue`, {
      props: {
        url: '/activity/company/emails',
        params: { month: '2026-11' },
        headers: [{ text: 'Name', value: 'name' }],
        emptyMessage: 'none',
        title: 'Emails',
      },
      mocks: { ...mocks, $axios: { $get: get } },
      imports: {
        '~/components/data-table/bs-data-table.vue': {},
        '~/components/activity/activity-metric-icon.vue': {},
        '~/components/activity/activity-export-link.vue': {},
        '~/helpers/activity.js': activity,
      },
    });
    return { vm, get };
  }

  it('reads 25 rows, then the next 25 by the cursor handed over, then back to the first page', async () => {
    const { vm, get } = mountList();
    await settle(vm);
    expect(get).toHaveBeenLastCalledWith('/activity/company/emails', {
      params: { month: '2026-11', limit: 25 },
    });
    expect(vm.items).toHaveLength(25);
    expect(vm.$el.textContent).toContain('activity.pageNumber');
    await vm.next();
    expect(get).toHaveBeenLastCalledWith('/activity/company/emails', {
      params: { month: '2026-11', limit: 25, cursor: 'c25' },
    });
    expect(vm.items.map(({ id }) => id)).toEqual([
      'r25',
      'r26',
      'r27',
      'r28',
      'r29',
    ]);
    expect(vm.nextCursor).toBeNull();
    await vm.previous();
    expect(get).toHaveBeenLastCalledWith('/activity/company/emails', {
      params: { month: '2026-11', limit: 25 },
    });
    expect(vm.pageNumber).toBe(1);
  });

  it('has no pager for a list of one page', async () => {
    const get = jest.fn().mockResolvedValue({ items: ROWS.slice(0, 3) });
    const vm = mountSfc(`${PARTIALS}/activity-cursor-list.vue`, {
      props: {
        url: '/x',
        headers: [],
        emptyMessage: 'none',
        title: 'Emails',
      },
      mocks: { ...mocks, $axios: { $get: get } },
      imports: {
        '~/components/data-table/bs-data-table.vue': {},
        '~/components/activity/activity-metric-icon.vue': {},
        '~/components/activity/activity-export-link.vue': {},
        '~/helpers/activity.js': activity,
      },
    });
    await settle(vm);
    expect(vm.$el.querySelector('nav')).toBeNull();
  });
});
