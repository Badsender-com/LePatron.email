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
