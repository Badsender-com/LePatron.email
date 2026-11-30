/**
 * @jest-environment jsdom
 */

'use strict';

/**
 * Acceptance tests of the ready rule (ADR 0020): an email is ready when no
 * error or warning is left unignored and every check ran; an info counts only
 * if it blocks. It is the rule the top bar badge called `cleared`, renamed
 * `ready`, and now the one rule of the rail badge, the card of the quality
 * panel and the banner of the send test tab, which counted errors only.
 */

const ko = require('knockout');
const Vue = require('vue/dist/vue.common');
const {
  createCounts,
} = require('../../../packages/editor/src/js/ext/quality/quality-counts.js');
const {
  SendTestPanel,
} = require('../../../packages/editor/src/js/vue/components/quality-drawer/send-test-panel.js');

const en = require('../../../public/lang/badsender-en.js');
const fr = require('../../../public/lang/badsender-fr.js');

Vue.config.productionTip = false;
Vue.config.devtools = false;

const finding = (severity, fields = {}) => ({ severity, ...fields });
const PASSED = { status: 'passed' };

function countsOf(findings, checks = [PASSED], remoteStatus = 'idle') {
  return createCounts(ko, {
    active: ko.observable(findings),
    checks: ko.observable(checks),
    remoteStatus: ko.observable(remoteStatus),
  });
}

// `strings`, a language of public/lang, to read the banner as the user does.
async function mountBanner(props, strings = {}) {
  const vm = {
    t: (key, params = {}) =>
      Object.keys(params).reduce(
        (s, k) => s.replace(`__${k}__`, params[k]),
        strings[key] || key
      ),
    exportHTML: jest.fn(() => '<p>email</p>'),
    metadata: { id: 'm1', groupId: 'grp' },
    notifier: { success: jest.fn(), error: jest.fn() },
    quality: { review: jest.fn(() => null) },
  };
  document.body.innerHTML = '<div id="root"></div>';
  const app = new Vue({
    render: (h) => h(SendTestPanel, { props: { vm, active: false, ...props } }),
  }).$mount('#root');
  await new Promise((resolve) => setTimeout(resolve, 0));
  return app;
}

describe('the ready rule (ADR 0020)', () => {
  describe('ready', () => {
    it('is ready with infos left, the rename of cleared', () => {
      const counts = countsOf([finding('info')]);
      expect(counts.ready()).toBe(true);
      expect(counts.cleared).toBeUndefined();
    });

    it('is not ready with a warning, nor with a blocking info', () => {
      expect(countsOf([finding('warning')]).ready()).toBe(false);
      expect(countsOf([finding('info', { blocking: true })]).ready()).toBe(
        false
      );
    });

    it('is not ready while a check did not run', () => {
      expect(countsOf([], [PASSED, { status: 'error' }]).ready()).toBe(false);
    });

    it("is not ready while the server's checks are awaited", () => {
      expect(countsOf([], [PASSED], 'running').ready()).toBe(false);
    });

    it('gives no verdict without a check', () => {
      expect(countsOf([], []).ready()).toBe(false);
    });
  });

  describe('the banner of the send test tab', () => {
    let app;
    afterEach(() => app && app.$destroy());

    const RAN = [PASSED, PASSED];
    const NOT_RUN = [PASSED, { status: 'error' }, { status: 'cancelled' }];
    const text = () => app.$el.querySelector('.qc-notice').textContent;
    const actions = () =>
      Array.from(
        app.$el.querySelectorAll('.qc-notice .qc-link-button')
      ).map((b) => b.textContent.trim());

    it('recalls the warnings left too, not only the errors (board q4)', async () => {
      app = await mountBanner({
        status: 'done',
        ready: false,
        issueCount: 2,
        checks: RAN,
      });
      expect(text()).toContain('send-test-banner-issues');
      expect(actions()).toEqual(['send-test-banner-see-checks']);
      expect(
        app.$el.querySelector('.qc-notice .lucide-triangle-alert')
      ).not.toBeNull();
    });

    it('says one point in the singular', async () => {
      app = await mountBanner({
        status: 'done',
        ready: false,
        issueCount: 1,
        checks: RAN,
      });
      expect(text()).toContain('send-test-banner-issues-one');
    });

    it('says why it is red: the points that block, not by colour only', async () => {
      const cases = [
        [1, 1, 'send-test-banner-one-blocking'],
        [3, 1, 'send-test-banner-blocking-one'],
        [3, 2, 'send-test-banner-blocking'],
      ];
      for (const [issueCount, blockingCount, key] of cases) {
        app = await mountBanner({
          status: 'done',
          ready: false,
          issueCount,
          blockingCount,
          checks: RAN,
        });
        expect(app.$el.querySelector('.qc-notice--error')).not.toBeNull();
        expect(text()).toContain(key);
        expect(text()).not.toMatch(new RegExp(key + '-'));
        app.$destroy();
      }
      app = null;
    });

    it('reads as the boards say it, in French', async () => {
      app = await mountBanner(
        { status: 'done', ready: false, issueCount: 5, checks: RAN },
        fr
      );
      expect(text()).toContain(
        "L'email n'est pas encore prêt (5 points à corriger). Vous pouvez quand même envoyer un test."
      );
      app.$destroy();
      app = await mountBanner(
        {
          status: 'stale',
          ready: false,
          issueCount: 5,
          blockingCount: 2,
          checks: RAN,
        },
        fr
      );
      expect(text()).toContain(
        "L'email n'est pas encore prêt (5 points à corriger, dont 2 bloquants). Vous pouvez quand même envoyer un test. Ces résultats datent d'avant vos dernières modifications."
      );
      app.$destroy();
      app = await mountBanner(
        { status: 'done', ready: false, checks: NOT_RUN },
        fr
      );
      expect(text()).toContain(
        "2 contrôles n'ont pas pu s'exécuter. Vous pouvez quand même envoyer un test."
      );
    });

    it('has every one of its texts in French and in English', () => {
      const keys = [
        'send-test-banner-issues-one',
        'send-test-banner-issues',
        'send-test-banner-one-blocking',
        'send-test-banner-blocking-one',
        'send-test-banner-blocking',
        'send-test-banner-not-run-one',
        'send-test-banner-not-run',
        'send-test-banner-stale',
        'send-test-banner-rerun',
        'send-test-banner-see-checks',
        'send-test-banner-see-results',
        'quality-ready-text-one',
        'quality-ready-text',
        'quality-ready-infos-one',
        'quality-ready-infos',
      ];
      for (const strings of [fr, en]) {
        for (const key of keys) {
          expect(strings[key]).toEqual(expect.any(String));
          expect(strings[key]).not.toContain('(s)');
        }
      }
    });

    it('is red only when something blocks the export (decision 6)', async () => {
      app = await mountBanner({
        status: 'done',
        ready: false,
        issueCount: 2,
        checks: RAN,
      });
      expect(app.$el.querySelector('.qc-notice--error')).toBeNull();
    });

    it('says how many checks could not run, and offers to run them again', async () => {
      app = await mountBanner({
        status: 'done',
        ready: false,
        issueCount: 0,
        checks: NOT_RUN,
      });
      expect(text()).toContain('send-test-banner-not-run');
      expect(text()).not.toContain('send-test-banner-not-run-one');
      expect(actions()).toEqual([
        'send-test-banner-rerun',
        'send-test-banner-see-results',
      ]);
      app.$destroy();
      app = await mountBanner({
        status: 'done',
        ready: false,
        issueCount: 0,
        checks: [PASSED, { status: 'error' }],
      });
      expect(text()).toContain('send-test-banner-not-run-one');
    });

    it("says the checks are running while the server's are awaited, never that one could not run", async () => {
      app = await mountBanner({
        status: 'done',
        ready: false,
        issueCount: 0,
        remoteStatus: 'running',
        checks: RAN,
      });
      expect(text()).toContain('Checking links and images…');
      expect(text()).not.toContain('not-run');
      expect(app.$el.querySelector('.qc-notice .qc-spinner')).not.toBeNull();
    });

    it('keeps what the last run said once the email changed, and says it is stale', async () => {
      app = await mountBanner({
        status: 'stale',
        ready: false,
        issueCount: 2,
        blockingCount: 1,
        checks: RAN,
      });
      expect(app.$el.querySelector('.qc-notice--error')).not.toBeNull();
      expect(text()).toContain('send-test-banner-blocking-one');
      expect(text()).toContain('send-test-banner-stale');
      expect(actions()).toEqual([
        'send-test-banner-rerun',
        'send-test-banner-see-checks',
      ]);
    });

    it('says only that the results are stale when the last run found the email ready', async () => {
      app = await mountBanner({ status: 'stale', ready: true, checks: RAN });
      expect(text()).toContain('send-test-banner-stale');
      expect(text()).not.toContain('send-test-banner-issues');
      expect(actions()).toEqual([
        'send-test-banner-rerun',
        'send-test-banner-see-checks',
      ]);
    });

    it('offers to run the checks when they never ran', async () => {
      app = await mountBanner({ status: 'idle' });
      expect(text()).toContain(
        'The quality checks have not run on this version yet'
      );
      expect(actions()).toEqual(['Run quality checks']);
    });

    it('is gone once the email is ready, infos left or not', async () => {
      // errorCount, the old prop, no longer decides.
      app = await mountBanner({
        status: 'done',
        ready: true,
        issueCount: 0,
        errorCount: 3,
        checks: RAN,
      });
      expect(app.$el.querySelector('.qc-notice')).toBeNull();
    });

    it('says nothing when every check is turned off', async () => {
      for (const status of ['done', 'stale']) {
        app = await mountBanner({ status, ready: false, checks: [] });
        expect(app.$el.querySelector('.qc-notice')).toBeNull();
        app.$destroy();
      }
      app = null;
    });
  });
});
