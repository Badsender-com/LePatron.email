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

  it('says only the active companies are shown while the default holds', async () => {
    const vm = mountFilters(DEFAULT);
    await settle(vm);
    expect(vm.$el.textContent).toContain('activity.statusFilterHint');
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
