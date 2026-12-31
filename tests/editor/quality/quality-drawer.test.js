/**
 * @jest-environment jsdom
 */

'use strict';

// The "Send a test" tab loads the saved lists of addresses when it is shown.
jest.mock('axios', () => ({
  get: jest.fn(() => Promise.resolve({ data: { items: [] } })),
  post: jest.fn(() => Promise.resolve({})),
}));

const ko = require('knockout');
const Vue = require('vue/dist/vue.common');
const {
  QualityDrawer,
} = require('../../../packages/editor/src/js/vue/components/quality-drawer/quality-drawer.js');
const {
  installQualityReview,
} = require('../../../packages/editor/src/js/ext/quality/quality-review.js');
const { fakeViewModel } = require('./fake-view-model');
const { userOfRole } = require('../helpers/current-user');
const { userCan } = require('../../../packages/editor/src/js/ext/user-can.js');
const { ROLES } = require('../../../packages/shared/access/roles.js');
const en = require('../../../public/lang/badsender-en.js');
const fr = require('../../../public/lang/badsender-fr.js');

Vue.config.productionTip = false;
Vue.config.devtools = false;

const linkFinding = {
  ruleId: 'unfilled-links',
  category: 'content',
  titleKey: 'Links',
  severity: 'error',
  messageKey: 'Link not filled in: __label__',
  params: { label: '<img src="x" onerror="window.pwned = 1">' },
  blockId: 'b1',
  blockLabel: 'Hero',
  fingerprint: 'unfilled-links|b1|-|x',
};
const sizeCheck = {
  ruleId: 'html-size',
  category: 'technical',
  titleKey: 'Email weight',
  status: 'passed',
  passKey: 'Weighs __size__ KB',
  passParams: { size: 40 },
};

const apps = [];
let changeContent = () => {};

const regularUser = () => userOfRole(ROLES.REGULAR_USER)();

// `user` as the editor loads it: null until known, then with the capabilities
// of its role (ext/user-can.js). `ignored`, the fingerprints the email already
// ignores. `strings`, a language of public/lang, translates the drawer as the
// editor does; `qualitySettings`, the mailing's resolved quality settings.
// `defer`, how the run is put off (at once by default); `beforeMount`, a
// last change to the view model before the drawer shows it.
async function mountDrawer(
  result,
  {
    ignoreUrl = '/api/m1/ignores',
    user = regularUser(),
    ignored = [],
    strings,
    qualitySettings,
    defer = (fn) => fn(),
    beforeMount = () => {},
  } = {}
) {
  const vm = fakeViewModel({ blocks: [{ id: 'b1', type: 'heroBlock' }] });
  if (strings) {
    const fill = vm.t;
    vm.t = (key, params) => fill(strings[key] || key, params);
  }
  if (qualitySettings) vm.metadata.qualitySettings = qualitySettings;
  vm.currentUser = ko.observable(user);
  vm.userCan = (capability) => userCan(vm, capability);
  vm.selectBlock = jest.fn();
  vm.notifier = { warning: jest.fn(), error: jest.fn() };
  vm.metadata.url = { qualityIgnores: ignoreUrl };
  vm.metadata.qualityIgnores = ignored;
  installQualityReview(vm, ko, {
    run: () => result,
    defer,
    persist: (_url, change) =>
      Promise.resolve(change.ignored ? [change.fingerprint] : []),
    watchContent: (_vm, _ko, onChange) => {
      changeContent = onChange;
      return () => {};
    },
  });
  document.body.innerHTML =
    '<div id="root"></div><button id="quality-toggle"></button>' +
    '<div class="editable" data-block-id="b1"></div>';
  beforeMount(vm);
  const app = new Vue({
    render: (h) => h(QualityDrawer, { props: { vm } }),
  }).$mount('#root');
  apps.push(app);
  await Vue.nextTick();
  return { vm, app, el: app.$el };
}

const buttonNamed = (el, text) =>
  Array.from(el.querySelectorAll('.qc-row__actions button')).find(
    (b) => b.textContent.trim() === text
  );

beforeAll(() => {
  Element.prototype.scrollIntoView = jest.fn();
});

afterEach(() => {
  apps.splice(0).forEach((app) => app.$destroy());
  delete window.pwned;
  jest.useRealTimers();
});

describe('QualityDrawer', () => {
  it('offers to run the checks before the first run', async () => {
    const { el } = await mountDrawer({ findings: [], checks: [] });
    expect(el.querySelector('.qc-drawer__empty')).not.toBeNull();
  });

  it('groups results by severity, errors first, passed checks last', async () => {
    const { vm, el } = await mountDrawer({
      findings: [linkFinding],
      checks: [
        { ...sizeCheck },
        { ruleId: 'unfilled-links', status: 'failed' },
      ],
    });
    vm.quality.run();
    await Vue.nextTick();

    const groups = Array.from(el.querySelectorAll('.qc-group__label')).map(
      (node) => node.textContent
    );
    expect(groups).toEqual(['quality-group-errors', 'quality-group-passed']);
    expect(el.querySelector('.qc-row__block').textContent).toContain('Hero');
  });

  it('starts the line of a finding with its block when it has no title', async () => {
    const { vm, el } = await mountDrawer({
      findings: [{ ...linkFinding, titleKey: '' }],
      checks: [],
    });
    vm.quality.run();
    await Vue.nextTick();
    const line = el.querySelector('.qc-row__line').textContent.trim();
    expect(line).toBe('Hero');
    expect(el.querySelector('.qc-row__sep')).toBeNull();
  });

  it('folds the passed checks and the infos, and unfolds them on demand', async () => {
    const { vm, el } = await mountDrawer({
      findings: [linkFinding],
      checks: [{ ...sizeCheck }],
    });
    vm.quality.run();
    await Vue.nextTick();

    const toggles = el.querySelectorAll('.qc-group__toggle');
    expect(toggles[0].getAttribute('aria-expanded')).toBe('true');
    expect(toggles[1].getAttribute('aria-expanded')).toBe('false');
    expect(el.textContent).not.toContain('Weighs 40 KB');

    toggles[1].click();
    await Vue.nextTick();
    expect(toggles[1].getAttribute('aria-expanded')).toBe('true');
    expect(el.textContent).toContain('Weighs 40 KB');

    // A re-run keeps the groups as the user left them.
    vm.quality.run();
    await Vue.nextTick();
    expect(el.textContent).toContain('Weighs 40 KB');
  });

  it('wires each group button to the region it folds, named with its count', async () => {
    const { vm, el } = await mountDrawer({
      findings: [linkFinding],
      checks: [],
    });
    vm.quality.run();
    await Vue.nextTick();

    const toggle = el.querySelector('.qc-group--error .qc-group__toggle');
    const region = el.querySelector('#' + toggle.getAttribute('aria-controls'));
    expect(region.getAttribute('role')).toBe('region');
    expect(region.getAttribute('aria-labelledby')).toBe(toggle.id);
    expect(region.querySelector('.qc-row')).not.toBeNull();
    expect(
      el
        .querySelector('.qc-group--error .qc-group__count')
        .getAttribute('aria-hidden')
    ).toBe('true');
    expect(toggle.querySelector('.qc-sr-only').textContent).toBe('1 errors');
  });

  it("prints the email's own content as text, never as markup", async () => {
    const { vm, el } = await mountDrawer({
      findings: [linkFinding],
      checks: [],
    });
    vm.quality.run();
    await Vue.nextTick();

    const desc = el.querySelector('.qc-row__desc');
    expect(desc.textContent).toContain('<img src="x"');
    expect(desc.querySelector('img')).toBeNull();
    expect(window.pwned).toBeUndefined();
  });

  it('shows a check that could not run at once, and does not call the email clean', async () => {
    const { vm, el } = await mountDrawer({
      findings: [],
      checks: [
        { ...sizeCheck },
        { ruleId: 'x', titleKey: 'Images', status: 'error' },
      ],
    });
    vm.quality.run();
    await Vue.nextTick();

    expect(el.querySelector('.qc-status--ready')).toBeNull();
    expect(el.querySelector('.qc-status--incomplete').textContent).toContain(
      'quality-not-run-title'
    );
    expect(el.querySelector('.qc-group--not-run')).not.toBeNull();
    expect(el.textContent).toContain('This check could not run');
    expect(el.querySelector('[aria-live]').textContent).toBe(
      'quality-not-run-title'
    );
  });

  it('lists a cancelled server check as such', async () => {
    const { vm, el } = await mountDrawer({
      findings: [],
      checks: [
        { ruleId: 'broken-links', titleKey: 'Links', status: 'cancelled' },
      ],
    });
    vm.quality.run();
    await Vue.nextTick();
    expect(el.textContent).toContain('This check was cancelled');
  });

  it('expands a row and takes the user to its block, highlighted', async () => {
    jest.useFakeTimers();
    const { vm, el } = await mountDrawer({
      findings: [linkFinding],
      checks: [],
    });
    vm.quality.run();
    await Vue.nextTick();

    const head = el.querySelector('.qc-row__head');
    expect(head.hasAttribute('aria-controls')).toBe(false);
    head.click();
    await Vue.nextTick();
    expect(head.getAttribute('aria-expanded')).toBe('true');
    expect(
      document.getElementById(head.getAttribute('aria-controls'))
    ).not.toBeNull();

    buttonNamed(el, 'Go to block').click();
    expect(vm.selectBlock).toHaveBeenCalledWith(
      expect.objectContaining({ id: 'b1' }),
      true
    );
    jest.advanceTimersByTime(100);
    const block = document.querySelector('[data-block-id="b1"]');
    expect(Element.prototype.scrollIntoView).toHaveBeenCalled();
    expect(block.classList.contains('qc-highlight--error')).toBe(true);
  });

  it('unfolds the row a blocking modal leads to, in its folded group, with the focus', async () => {
    const info = {
      ...linkFinding,
      ruleId: 'headings',
      severity: 'info',
      blocking: true,
      fingerprint: 'headings|b1|-|y',
    };
    const { vm, el } = await mountDrawer({
      findings: [linkFinding, info],
      checks: [],
    });
    vm.quality.run();
    await Vue.nextTick();
    Element.prototype.scrollIntoView.mockClear();

    vm.quality.reveal(info);
    await Vue.nextTick();
    await Vue.nextTick();

    expect(vm.showQuality()).toBe(true);
    const expanded = el.querySelectorAll('.qc-row--expanded');
    expect(expanded).toHaveLength(1);
    expect(expanded[0].closest('.qc-group--info')).not.toBeNull();
    expect(expanded[0].contains(document.activeElement)).toBe(true);
    expect(Element.prototype.scrollIntoView).toHaveBeenCalled();
  });

  it('warns when the block is in the model but not on the canvas', async () => {
    jest.useFakeTimers();
    const { vm, el } = await mountDrawer({
      findings: [linkFinding],
      checks: [],
    });
    vm.quality.run();
    await Vue.nextTick();
    document.querySelector('[data-block-id="b1"]').remove();

    el.querySelector('.qc-row__head').click();
    await Vue.nextTick();
    buttonNamed(el, 'Go to block').click();
    jest.advanceTimersByTime(100);
    expect(vm.notifier.warning).toHaveBeenCalledWith(
      'The block could not be shown'
    );
  });

  it('says a clean email is ready, counting its checks at an absolute time', async () => {
    const { vm, el } = await mountDrawer({
      findings: [],
      checks: [{ ...sizeCheck }, { ...sizeCheck, ruleId: 'links' }],
    });
    vm.quality.run();
    await Vue.nextTick();

    expect(
      el.querySelector('.qc-status--ready .qc-status__title').textContent
    ).toBe('quality-ready-title');
    expect(el.querySelector('.qc-status__text').textContent).toMatch(
      /quality-ready-text/
    );
    expect(el.querySelector('[aria-live]').textContent).toBe(
      'quality-ready-title'
    );
  });

  it('says an email with infos only is ready, the infos left to read (ADR 0020)', async () => {
    const { vm, el } = await mountDrawer({
      findings: [{ ...linkFinding, severity: 'info' }],
      checks: [{ ...sizeCheck }],
    });
    vm.quality.run();
    await Vue.nextTick();

    expect(
      el.querySelector('.qc-status--ready .qc-status__title').textContent
    ).toBe('quality-ready-title');
    expect(el.querySelector('.qc-status__text').textContent).toMatch(
      /quality-ready-infos/
    );
    expect(el.textContent).toContain('quality-group-infos');
    // Said as the card says it, not as « 1 infos ».
    expect(el.querySelector('[aria-live]').textContent).toBe(
      'quality-ready-title. quality-ready-infos-one'
    );
  });

  // A result from before an edit keeps what it said (ADR 0020, block 3).
  it('keeps the card of an earlier version, neutral, never ready', async () => {
    const { vm, el } = await mountDrawer({
      findings: [],
      checks: [{ ...sizeCheck }],
    });
    vm.quality.run();
    await Vue.nextTick();
    changeContent();
    await Vue.nextTick();

    expect(el.querySelector('.qc-stale')).not.toBeNull();
    const card = el.querySelector('.qc-status:not(.qc-stale)');
    // Under the banner.
    expect(
      el.querySelector('.qc-stale').compareDocumentPosition(card) &
        Node.DOCUMENT_POSITION_FOLLOWING
    ).toBeTruthy();
    expect(card.className).toContain('qc-status--stale');
    expect(card.querySelector('.qc-status__title').textContent).toBe(
      'quality-stale-ready-title'
    );
    expect(card.textContent).not.toContain('quality-ready-title');
    expect(el.querySelector('[aria-live]').textContent).toBe(
      'quality-stale-ready-title. The results date from before your last changes'
    );
  });

  it('keeps the red card of an earlier version that blocked, under the banner', async () => {
    const { vm, el } = await mountDrawer({
      findings: [{ ...linkFinding, blocking: true }],
      checks: [{ ...sizeCheck }],
    });
    vm.quality.run();
    await Vue.nextTick();
    changeContent();
    await Vue.nextTick();

    expect(el.querySelector('.qc-stale')).not.toBeNull();
    const card = el.querySelector('.qc-status--blocking');
    expect(card.textContent).toContain('quality-not-ready-one');
    expect(card.textContent).toContain('quality-blocking-suffix-one');
    expect(el.querySelector('[aria-live]').textContent).toBe(
      'quality-not-ready-onequality-blocking-suffix-one. The results date from before your last changes'
    );
  });

  it('says what is left to fix, in red only when something blocks the export (board q2)', async () => {
    const { vm, el } = await mountDrawer({
      findings: [{ ...linkFinding, blocking: true }],
      checks: [{ ...sizeCheck }],
    });
    vm.quality.run();
    await Vue.nextTick();
    const card = el.querySelector('.qc-status--blocking');
    expect(card.textContent).toContain('quality-not-ready-one');
    expect(card.textContent).toContain('quality-blocking-suffix-one');
    expect(card.textContent).toContain('quality-blocking-text-one');
  });

  it('says what blocks in the singular or the plural, as many as block', async () => {
    const second = {
      ...linkFinding,
      blockId: 'b2',
      fingerprint: 'unfilled-links|b2|-|x',
      blocking: true,
    };
    const textOf = async (findings) => {
      const { vm, el } = await mountDrawer(
        { findings, checks: [{ ...sizeCheck }] },
        { strings: fr }
      );
      vm.quality.run();
      await Vue.nextTick();
      return el
        .querySelector('.qc-status--blocking .qc-status__text')
        .textContent.trim();
    };
    expect(await textOf([{ ...linkFinding, blocking: true }])).toBe(
      "Tant que le bloquant reste, l'email ne peut être ni téléchargé ni envoyé à l'ESP."
    );
    expect(await textOf([{ ...linkFinding, blocking: true }, second])).toBe(
      "Tant que les bloquants restent, l'email ne peut être ni téléchargé ni envoyé à l'ESP."
    );
  });

  it('sends the test from the foot of the panel, on the send tab (board q4)', async () => {
    const { vm, el } = await mountDrawer({ findings: [], checks: [] });
    vm.quality.tab('send');
    await Vue.nextTick();
    await Vue.nextTick();
    const send = el.querySelector(
      '.right-panel-shell__footer button[type="submit"]'
    );
    expect(send.getAttribute('form')).toBe('qc-send-form');
    expect(send.textContent).toContain('quality-send-test');
    // Nothing to send to yet.
    expect(send.disabled).toBe(true);
  });

  it('runs the checks from the foot of the panel (board q1)', async () => {
    const { vm, el } = await mountDrawer({ findings: [], checks: [] });
    const run = el.querySelector('.right-panel-shell__footer .qc-button--cta');
    expect(run.textContent).toContain('quality-run');
    expect(el.querySelector('.qc-drawer__empty').textContent).toContain(
      'quality-ready-to-run'
    );
    run.click();
    await Vue.nextTick();
    expect(vm.quality.status()).not.toBe('idle');
  });

  it('says « 1 contrôle prêt à être lancé » in the singular', async () => {
    const { el } = await mountDrawer(
      { findings: [], checks: [] },
      { strings: fr, beforeMount: (vm) => (vm.quality.ruleCount = 1) }
    );
    expect(el.querySelector('.qc-drawer__empty-title').textContent.trim()).toBe(
      '1 contrôle prêt à être lancé'
    );
  });

  // A run put off until `flush`, as the editor puts it off to the next tick.
  const deferred = () => {
    const queue = [];
    return {
      defer: (fn) => queue.push(fn),
      flush: () => queue.splice(0).forEach((fn) => fn()),
    };
  };
  const footButton = (el) =>
    el.querySelector('.right-panel-shell__footer button');

  it('offers to stop the checks while they run, in its own button', async () => {
    const run = deferred();
    const { vm, el } = await mountDrawer(
      { findings: [], checks: [{ ...sizeCheck }] },
      { strings: fr, defer: run.defer }
    );
    const start = footButton(el);
    start.click();
    await Vue.nextTick();

    const stop = footButton(el);
    expect(stop).not.toBe(start);
    expect(stop.textContent.trim()).toBe('Arrêter le contrôle');
    expect(en['quality-run-stop']).toBe('Stop the checks');
    stop.click();
    await Vue.nextTick();
    expect(vm.quality.status()).toBe('idle');
  });

  it('does not stop the run on the second click of a double click', async () => {
    const run = deferred();
    const { vm, el } = await mountDrawer(
      { findings: [], checks: [{ ...sizeCheck }] },
      { defer: run.defer }
    );
    footButton(el).dispatchEvent(
      new MouseEvent('click', { bubbles: true, detail: 1 })
    );
    await Vue.nextTick();
    // The second click lands on what took the first one's place.
    footButton(el).dispatchEvent(
      new MouseEvent('click', { bubbles: true, detail: 2 })
    );
    await Vue.nextTick();
    expect(vm.quality.status()).toBe('running');
  });

  it('keeps the focus on the foot while the checks run, then gives it to the card', async () => {
    const run = deferred();
    const { vm, el } = await mountDrawer(
      { findings: [linkFinding], checks: [{ ...sizeCheck }] },
      { defer: run.defer }
    );
    vm.quality.open('checks');
    await Vue.nextTick();
    footButton(el).focus();
    footButton(el).click();
    await Vue.nextTick();
    await Vue.nextTick();
    expect(document.activeElement).toBe(footButton(el));
    expect(document.activeElement.textContent).toContain('quality-run-stop');

    run.flush();
    await Vue.nextTick();
    await Vue.nextTick();
    expect(document.activeElement).toBe(el.querySelector('.qc-status'));
  });

  it('gives the focus back to « Lancer le contrôle » once stopped', async () => {
    const run = deferred();
    const { vm, el } = await mountDrawer(
      { findings: [], checks: [{ ...sizeCheck }] },
      { defer: run.defer }
    );
    vm.quality.open('checks');
    await Vue.nextTick();
    footButton(el).click();
    await Vue.nextTick();
    await Vue.nextTick();
    footButton(el).click();
    await Vue.nextTick();
    await Vue.nextTick();
    expect(document.activeElement).toBe(footButton(el));
    expect(document.activeElement.textContent).toContain('quality-run');
  });

  it('has no checks foot on the send tab', async () => {
    const { vm, el } = await mountDrawer({ findings: [], checks: [] });
    vm.quality.tab('send');
    await Vue.nextTick();
    const foot = el.querySelector('.right-panel-shell__footer');
    expect(foot.textContent).not.toContain('quality-run');
    expect(foot.querySelectorAll('button')).toHaveLength(1);
    expect(foot.querySelector('button').getAttribute('type')).toBe('submit');
  });

  it('announces where the email stands, as the card says it', async () => {
    const { vm, el } = await mountDrawer({
      findings: [linkFinding],
      checks: [{ ...sizeCheck }],
    });
    vm.quality.run();
    await Vue.nextTick();
    expect(el.querySelector('[aria-live]').textContent).toBe(
      'quality-not-ready-one'
    );
  });

  it('says when the results predate the last changes, and offers to re-run', async () => {
    const { vm, el } = await mountDrawer({
      findings: [linkFinding],
      checks: [],
    });
    vm.quality.run();
    await Vue.nextTick();
    expect(el.querySelector('.qc-stale')).toBeNull();

    changeContent();
    await Vue.nextTick();
    const banner = el.querySelector('.qc-stale');
    expect(banner.textContent).toContain(
      'The results date from before your last changes'
    );
    // The results stay readable meanwhile.
    expect(el.querySelector('.qc-row')).not.toBeNull();

    // « Relancer », the main action of the panel's foot.
    el.querySelector('.right-panel-shell__footer .qc-button--cta').click();
    await Vue.nextTick();
    expect(el.querySelector('.qc-stale')).toBeNull();
  });

  it('takes the user from the results to the "Send a test" tab, with the focus', async () => {
    const { vm, el } = await mountDrawer({
      findings: [linkFinding],
      checks: [],
    });
    vm.quality.run();
    await Vue.nextTick();

    // The main action, at the right, runs the checks again.
    const [send, rerun] = el.querySelectorAll(
      '.right-panel-shell__footer .qc-button'
    );
    expect(rerun.classList.contains('qc-button--cta')).toBe(true);
    expect(rerun.textContent).toContain('Re-run');
    send.click();
    await Vue.nextTick();
    await Vue.nextTick();

    expect(vm.quality.tab()).toBe('send');
    const sendTab = el.querySelector('#qc-tab-send');
    expect(sendTab.getAttribute('aria-selected')).toBe('true');
    expect(document.activeElement).toBe(sendTab);
    expect(el.querySelector('#qc-tabpanel-send').style.display).toBe('');
    expect(el.querySelector('#qc-tabpanel-checks').style.display).toBe('none');

    el.querySelector('.qc-notice .qc-link-button').click();
    await Vue.nextTick();
    await Vue.nextTick();
    expect(document.activeElement).toBe(el.querySelector('#qc-tab-checks'));
  });

  it('runs the checks again from the "Send a test" tab without leaving it', async () => {
    const { vm, el } = await mountDrawer({
      findings: [linkFinding],
      checks: [{ ...sizeCheck }],
    });
    vm.quality.run();
    changeContent();
    vm.quality.tab('send');
    await Vue.nextTick();
    const run = jest.spyOn(vm.quality, 'run');

    const [rerun] = el.querySelectorAll('#qc-tabpanel-send .qc-status button');
    rerun.click();
    await Vue.nextTick();

    expect(run).toHaveBeenCalledTimes(1);
    expect(vm.quality.tab()).toBe('send');
    expect(el.querySelector('#qc-tabpanel-send').style.display).toBe('');
  });

  it("shows only the spinner while the server's checks run, neither zeros nor a verdict", async () => {
    const { vm, el } = await mountDrawer({
      findings: [],
      checks: [{ ...sizeCheck }],
    });
    vm.quality.run();
    vm.quality.remoteStatus('running');
    await Vue.nextTick();

    expect(el.querySelector('#qc-tabpanel-checks .qc-status')).toBeNull();
    expect(el.querySelector('.qc-remote .qc-spinner')).not.toBeNull();
    expect(el.querySelector('[aria-live]').textContent).toBe(
      'Checking links and images…'
    );
    expect(
      el.querySelector('#qc-tabpanel-send .qc-status').textContent
    ).toContain('Checking links and images…');
  });

  it('counts nothing and calls nothing ready when every check is turned off', async () => {
    const { vm, el } = await mountDrawer({ findings: [], checks: [] });
    vm.quality.run();
    await Vue.nextTick();

    expect(vm.quality.ready()).toBe(false);
    // No verdict (ADR 0020): no card, nothing announced.
    expect(el.querySelector('.qc-status')).toBeNull();
    expect(el.querySelector('[aria-live]').textContent).toBe('');
    expect(el.querySelector('#qc-tabpanel-send .qc-notice')).toBeNull();
  });

  it('says one check and one info in the singular on the ready card', async () => {
    const { vm, el } = await mountDrawer(
      {
        findings: [{ ...linkFinding, severity: 'info' }],
        checks: [{ ...sizeCheck }],
      },
      { strings: fr }
    );
    vm.quality.run();
    await Vue.nextTick();

    const text = el.querySelector('.qc-status__text').textContent;
    expect(text).toContain('1 contrôle exécuté à');
    expect(text).toContain('1 info à consulter si vous le souhaitez.');
    expect(text).not.toContain('(s)');
  });

  it('moves between tabs with the arrow keys, looping, focus following', async () => {
    const { vm, el } = await mountDrawer({ findings: [], checks: [] });
    const arrow = (key) =>
      el
        .querySelector('.qc-tabs')
        .dispatchEvent(new KeyboardEvent('keydown', { key, bubbles: true }));
    arrow('ArrowRight');
    await Vue.nextTick();
    expect(vm.quality.tab()).toBe('send');
    expect(document.activeElement).toBe(el.querySelector('#qc-tab-send'));
    arrow('ArrowRight');
    await Vue.nextTick();
    expect(vm.quality.tab()).toBe('checks');
    arrow('ArrowLeft');
    await Vue.nextTick();
    expect(vm.quality.tab()).toBe('send');
    expect(document.activeElement).toBe(el.querySelector('#qc-tab-send'));
  });

  it('moves to the first and the last tab with Home and End', async () => {
    const { vm, el } = await mountDrawer({ findings: [], checks: [] });
    const press = (key) =>
      el
        .querySelector('.qc-tabs')
        .dispatchEvent(new KeyboardEvent('keydown', { key, bubbles: true }));
    press('End');
    await Vue.nextTick();
    expect(vm.quality.tab()).toBe('send');
    expect(document.activeElement).toBe(el.querySelector('#qc-tab-send'));
    press('End');
    await Vue.nextTick();
    expect(vm.quality.tab()).toBe('send');
    press('Home');
    await Vue.nextTick();
    expect(vm.quality.tab()).toBe('checks');
    expect(document.activeElement).toBe(el.querySelector('#qc-tab-checks'));
  });

  it('shows the infos of a ready email, opened already when the drawer mounts', async () => {
    const { vm } = await mountDrawer({
      findings: [{ ...linkFinding, severity: 'info' }],
      checks: [{ ...sizeCheck }],
    });
    vm.quality.run();
    expect(vm.quality.ready()).toBe(true);
    // A second drawer, mounted once the email is ready.
    document.body.insertAdjacentHTML('beforeend', '<div id="again"></div>');
    const app = new Vue({
      render: (h) => h(QualityDrawer, { props: { vm } }),
    }).$mount('#again');
    apps.push(app);
    await Vue.nextTick();
    expect(app.$el.querySelector('.qc-group--info .qc-row')).not.toBeNull();
  });

  it('leaves the infos folded once the user folded them, the email ready again', async () => {
    const info = { ...linkFinding, severity: 'info' };
    const warning = { ...linkFinding, severity: 'warning' };
    const result = { findings: [info], checks: [{ ...sizeCheck }] };
    const { vm, el } = await mountDrawer(result);
    vm.quality.run();
    await Vue.nextTick();
    expect(el.querySelector('.qc-group--info .qc-row')).not.toBeNull();

    el.querySelector('.qc-group--info .qc-group__toggle').click();
    await Vue.nextTick();
    expect(el.querySelector('.qc-group--info .qc-row')).toBeNull();

    result.findings = [warning];
    vm.quality.run();
    await Vue.nextTick();
    result.findings = [info];
    vm.quality.run();
    await Vue.nextTick();
    expect(vm.quality.ready()).toBe(true);
    expect(el.querySelector('.qc-group--info .qc-row')).toBeNull();
  });

  it('ignores a finding, keeps it apart, and undoes it', async () => {
    const { vm, el } = await mountDrawer({
      findings: [linkFinding],
      checks: [],
    });
    vm.quality.run();
    await Vue.nextTick();

    el.querySelector('.qc-row__head').click();
    await Vue.nextTick();
    buttonNamed(el, 'quality-action-ignore').click();
    await Vue.nextTick();

    expect(vm.quality.ignored()).toEqual([linkFinding.fingerprint]);
    expect(
      el.querySelector('.qc-group--ignored .qc-group__count').textContent
    ).toBe('1');
    expect(el.querySelector('.qc-undo')).not.toBeNull();

    el.querySelector('.qc-undo .qc-link-button').click();
    await Vue.nextTick();
    expect(vm.quality.ignored()).toEqual([]);
    expect(el.querySelector('.qc-group--ignored')).toBeNull();
    expect(el.querySelector('.qc-undo')).toBeNull();
  });

  // Ignoring hides a finding for everyone who works on the email: the authors
  // decide it, not the writer nor the reviewer (docs/plans/rbac-refonte.md,
  // row 25). The same right stops ignoring.
  const MAY_IGNORE = {
    [ROLES.SUPER_ADMIN]: true,
    [ROLES.GROUP_ADMIN_TECH]: true,
    [ROLES.GROUP_ADMIN]: true,
    [ROLES.REGULAR_USER]: true,
    [ROLES.WRITER]: false,
    [ROLES.REVIEWER]: false,
  };
  const ignoredFinding = {
    ...linkFinding,
    blockId: 'b2',
    fingerprint: 'unfilled-links|b2|-|x',
  };

  it('settles Ignore for every role', () => {
    expect(Object.keys(MAY_IGNORE).sort()).toEqual(Object.values(ROLES).sort());
  });

  it.each(Object.values(ROLES))(
    'offers Ignore and Stop ignoring to a %s only if they may ignore',
    async (role) => {
      const { vm, el } = await mountDrawer(
        { findings: [linkFinding, ignoredFinding], checks: [] },
        { user: userOfRole(role)(), ignored: [ignoredFinding.fingerprint] }
      );
      vm.quality.run();
      await Vue.nextTick();
      const locked = !MAY_IGNORE[role];

      el.querySelector('.qc-row__head').click();
      await Vue.nextTick();
      const ignore = buttonNamed(el, 'quality-action-ignore');
      expect(ignore.disabled).toBe(locked);
      // An icon button: its title names it, or says why it is locked.
      expect(ignore.getAttribute('title')).toBe(
        locked ? 'quality-ignore-locked' : 'quality-action-ignore'
      );

      el.querySelector('.qc-group--ignored .qc-group__toggle').click();
      await Vue.nextTick();
      el.querySelector('.qc-group--ignored .qc-row__head').click();
      await Vue.nextTick();
      const stop = buttonNamed(el, 'Stop ignoring');
      expect(stop.disabled).toBe(locked);
      expect(stop.getAttribute('title')).toBe(
        locked ? 'quality-ignore-locked' : 'Stop ignoring'
      );
    }
  );

  it.each([ROLES.WRITER, ROLES.REVIEWER])(
    'stores nothing when a %s clicks the greyed-out buttons',
    async (role) => {
      const { vm, el } = await mountDrawer(
        { findings: [linkFinding, ignoredFinding], checks: [] },
        { user: userOfRole(role)(), ignored: [ignoredFinding.fingerprint] }
      );
      vm.quality.run();
      await Vue.nextTick();

      el.querySelector('.qc-row__head').click();
      await Vue.nextTick();
      buttonNamed(el, 'quality-action-ignore').click();
      el.querySelector('.qc-group--ignored .qc-group__toggle').click();
      await Vue.nextTick();
      el.querySelector('.qc-group--ignored .qc-row__head').click();
      await Vue.nextTick();
      buttonNamed(el, 'Stop ignoring').click();
      await Vue.nextTick();

      expect(vm.quality.ignored()).toEqual([ignoredFinding.fingerprint]);
    }
  );

  it('greys out Ignore where the email may only be read', async () => {
    const { vm, el } = await mountDrawer({
      findings: [linkFinding],
      checks: [],
    });
    vm.canWriteMailing = false;
    vm.currentUser(regularUser());
    vm.quality.run();
    await Vue.nextTick();
    el.querySelector('.qc-row__head').click();
    await Vue.nextTick();

    expect(buttonNamed(el, 'quality-action-ignore').disabled).toBe(true);
  });

  it('keeps Ignore locked until the user is known', async () => {
    const { vm, el } = await mountDrawer(
      { findings: [linkFinding], checks: [] },
      { user: null }
    );
    vm.quality.run();
    await Vue.nextTick();
    el.querySelector('.qc-row__head').click();
    await Vue.nextTick();
    expect(buttonNamed(el, 'quality-action-ignore').disabled).toBe(true);

    vm.currentUser(regularUser());
    await Vue.nextTick();
    const ignore = buttonNamed(el, 'quality-action-ignore');
    expect(ignore.disabled).toBe(false);
    expect(ignore.getAttribute('title')).toBe('quality-action-ignore');
  });

  it('drops the undo bar once the finding is released by hand', async () => {
    const { vm, el } = await mountDrawer({
      findings: [linkFinding],
      checks: [],
    });
    vm.quality.run();
    await Vue.nextTick();
    el.querySelector('.qc-row__head').click();
    await Vue.nextTick();
    buttonNamed(el, 'quality-action-ignore').click();
    await Vue.nextTick();

    el.querySelector('.qc-group--ignored .qc-group__toggle').click();
    await Vue.nextTick();
    // The row keeps its id across groups, so it is still the expanded one.
    expect(
      el
        .querySelector('.qc-group--ignored .qc-row__head')
        .getAttribute('aria-expanded')
    ).toBe('true');
    buttonNamed(el, 'Stop ignoring').click();
    await Vue.nextTick();

    expect(vm.quality.ignored()).toEqual([]);
    expect(el.querySelector('.qc-undo')).toBeNull();
  });

  describe('the focus around Ignore and Undo', () => {
    const secondFinding = {
      ...linkFinding,
      titleKey: 'Second',
      blockId: 'b2',
      fingerprint: 'unfilled-links|b2|-|x',
    };
    const headTitled = (el, title) =>
      Array.from(el.querySelectorAll('.qc-row__head')).find(
        (head) =>
          head.querySelector('.qc-row__title').firstChild.textContent === title
      );

    async function ignoreRow(el, title) {
      headTitled(el, title).click();
      await Vue.nextTick();
      buttonNamed(el, 'quality-action-ignore').focus();
      buttonNamed(el, 'quality-action-ignore').click();
      await Vue.nextTick();
      await Vue.nextTick();
    }

    it('goes to the next row once a row is ignored', async () => {
      const { vm, el } = await mountDrawer({
        findings: [linkFinding, secondFinding],
        checks: [],
      });
      vm.quality.run();
      await Vue.nextTick();
      await ignoreRow(el, 'Links');
      expect(document.activeElement).toBe(headTitled(el, 'Second'));
    });

    it('goes to the row before when the last one is ignored', async () => {
      const { vm, el } = await mountDrawer({
        findings: [linkFinding, secondFinding],
        checks: [],
      });
      vm.quality.run();
      await Vue.nextTick();
      await ignoreRow(el, 'Second');
      expect(document.activeElement).toBe(headTitled(el, 'Links'));
    });

    it('goes to the ignored group when no row is left', async () => {
      const { vm, el } = await mountDrawer({
        findings: [linkFinding],
        checks: [],
      });
      vm.quality.run();
      await Vue.nextTick();
      await ignoreRow(el, 'Links');
      expect(document.activeElement).toBe(
        el.querySelector('.qc-group--ignored .qc-group__toggle')
      );
    });

    it('says what was ignored in a status region already there', async () => {
      const { vm, el } = await mountDrawer({
        findings: [linkFinding],
        checks: [],
      });
      vm.quality.run();
      await Vue.nextTick();
      const region = el.querySelector('.qc-undo-region');
      expect(region.getAttribute('role')).toBe('status');
      expect(region.textContent.trim()).toBe('');

      await ignoreRow(el, 'Links');
      expect(el.querySelector('.qc-undo-region')).toBe(region);
      expect(region.textContent).toContain('Ignored: Links');
    });

    it('gives the focus back to the restored row after Undo', async () => {
      const { vm, el } = await mountDrawer({
        findings: [linkFinding, secondFinding],
        checks: [],
      });
      vm.quality.run();
      await Vue.nextTick();
      await ignoreRow(el, 'Links');
      // Folded meanwhile: the row is shown again for the focus.
      el.querySelector('.qc-group--error .qc-group__toggle').click();
      await Vue.nextTick();

      el.querySelector('.qc-undo .qc-link-button').click();
      await Vue.nextTick();
      await Vue.nextTick();
      expect(document.activeElement).toBe(headTitled(el, 'Links'));
    });

    it('moves the focus off Undo when the notice goes', async () => {
      jest.useFakeTimers();
      const { vm, el } = await mountDrawer({
        findings: [linkFinding],
        checks: [],
      });
      vm.quality.run();
      await Vue.nextTick();
      await ignoreRow(el, 'Links');
      el.querySelector('.qc-undo .qc-link-button').focus();

      jest.advanceTimersByTime(8000);
      await Vue.nextTick();
      await Vue.nextTick();
      expect(el.querySelector('.qc-undo')).toBeNull();
      expect(document.activeElement).toBe(
        el.querySelector('.qc-group--ignored .qc-group__toggle')
      );
    });
  });

  it('hides "Ignore" when the choice could not be stored', async () => {
    const { vm, el } = await mountDrawer(
      { findings: [linkFinding], checks: [] },
      { ignoreUrl: null }
    );
    vm.quality.run();
    await Vue.nextTick();
    el.querySelector('.qc-row__head').click();
    await Vue.nextTick();
    expect(buttonNamed(el, 'quality-action-ignore')).toBeUndefined();
    expect(buttonNamed(el, 'Go to block')).not.toBeUndefined();
  });

  it('turns a finding into a comment draft', async () => {
    const { vm, el } = await mountDrawer({
      findings: [linkFinding],
      checks: [],
    });
    vm.createCommentFromQc = jest.fn();
    vm.quality.run();
    await Vue.nextTick();

    el.querySelector('.qc-row__head').click();
    await Vue.nextTick();
    buttonNamed(el, 'Add comment').click();

    expect(vm.createCommentFromQc).toHaveBeenCalledWith(
      expect.objectContaining({
        blockId: 'b1',
        severity: 'blocking',
        category: 'content',
      })
    );
  });

  it('comments on the whole email when the block was deleted since', async () => {
    const { vm, el } = await mountDrawer({
      findings: [{ ...linkFinding, blockId: 'gone' }],
      checks: [],
    });
    vm.createCommentFromQc = jest.fn();
    vm.quality.run();
    await Vue.nextTick();

    el.querySelector('.qc-row__head').click();
    await Vue.nextTick();
    buttonNamed(el, 'Add comment').click();

    expect(vm.notifier.warning).toHaveBeenCalledWith('comments-block-deleted');
    expect(vm.createCommentFromQc).toHaveBeenCalledWith(
      expect.objectContaining({ blockId: null })
    );
  });

  it('tells apart the server refusing too many checks from a failure', async () => {
    const { vm, el } = await mountDrawer({
      findings: [],
      checks: [{ ...sizeCheck }, { ruleId: 'links', status: 'error' }],
    });
    vm.quality.run();
    vm.quality.remoteError('too-frequent');
    vm.quality.remoteStatus('error');
    await Vue.nextTick();
    // Said once, in the card: the email could not be judged whole.
    expect(el.querySelector('.qc-status').textContent).toContain(
      'Too many checks in a short time'
    );
  });

  it('says how many checks the company or the template turned off', async () => {
    const off = { state: 'off', thresholds: {} };
    const qualitySettings = {
      checks: { headings: off, 'emoji-placement': off },
    };
    const textIn = async (strings) => {
      const { el } = await mountDrawer(
        { findings: [], checks: [] },
        { strings, qualitySettings }
      );
      return el.querySelector('.qc-turned-off').textContent.trim();
    };

    expect(await textIn(fr)).toBe(
      '2 contrôle(s) désactivé(s) par votre entreprise ou ce template'
    );
    expect(await textIn(en)).toBe(
      '2 checks turned off by your company or this template'
    );
  });

  // Found in the browser test of the quality settings (13/10): a blocking
  // finding offered "Stop ignoring", as if it had been ignored.
  it('offers neither ignoring nor stop ignoring on a blocking finding', async () => {
    const { vm, el } = await mountDrawer({
      findings: [{ ...linkFinding, blocking: true }],
      checks: [],
    });
    vm.quality.run();
    await Vue.nextTick();

    el.querySelector('.qc-row__head').click();
    await Vue.nextTick();
    const actions = Array.from(
      el.querySelectorAll('.qc-row__actions button')
    ).map((b) => b.textContent.trim());
    expect(actions).not.toContain('quality-action-ignore');
    expect(actions).not.toContain('Stop ignoring');
  });

  // Escape and focus are the right panel's, for every panel alike: see
  // tests/editor/ai-panel/right-panel-binding.test.js.

  it('lets go of its subscriptions when destroyed', async () => {
    const { vm, app } = await mountDrawer({ findings: [], checks: [] });
    const drawer = app.$children[0];
    vm.quality.status('done');
    expect(drawer.status).toBe('done');
    app.$destroy();
    apps.splice(0);
    const before = drawer.status;
    vm.quality.status('running');
    expect(drawer.status).toBe(before);
    expect(vm.quality.status.getSubscriptionsCount()).toBe(0);
  });

  it('closes through the right panel, from the close button of its shell', async () => {
    const { vm, el } = await mountDrawer({ findings: [], checks: [] });
    vm.rightPanel.hide = jest.fn();
    el.querySelector('.right-panel-shell__close').click();
    expect(vm.rightPanel.hide).toHaveBeenCalledTimes(1);
  });

  it('names its tabs after its title, which has its own words', async () => {
    const { el } = await mountDrawer(
      { findings: [], checks: [] },
      { strings: fr }
    );
    const tabs = el.querySelector('.qc-tabs');
    expect(tabs.getAttribute('aria-labelledby')).toBe('qc-drawer-title');
    const title = document.getElementById('qc-drawer-title');
    expect(title.textContent.trim()).toBe(fr['quality-panel-title']);
    expect(en['quality-panel-title']).toBeTruthy();
  });

  it('shows the state of the review from its first render', () => {
    const vm = fakeViewModel();
    vm.currentUser = ko.observable(null);
    vm.userCan = () => false;
    installQualityReview(vm, ko, {
      run: () => ({ findings: [], checks: [] }),
      defer: (fn) => fn(),
      watchContent: () => () => {},
    });
    vm.quality.tab('send');
    // Created, not mounted: what it holds is already the view model's.
    const drawer = new (Vue.extend(QualityDrawer))({ propsData: { vm } });
    expect(drawer.tab).toBe('send');
    drawer.$destroy();
  });
});

describe('the quality drawer plugin', () => {
  it('lets go of the view model when the editor disposes of it', () => {
    const plugin = require('../../../packages/editor/src/js/vue/qualityDrawerPlugin.js');
    const vm = fakeViewModel();
    vm.currentUser = ko.observable(null);
    vm.userCan = () => false;
    vm.metadata.url = {};
    plugin.viewModel(vm, ko);
    // As toolbox.tmpl.html holds it.
    document.body.innerHTML =
      '<div id="quality-drawer"><quality-drawer-plugin /></div>';
    plugin.init(vm);
    expect(vm.quality.status.getSubscriptionsCount()).toBe(1);
    plugin.dispose();
    expect(vm.quality.status.getSubscriptionsCount()).toBe(0);
  });
});

describe('the card of the checks panel', () => {
  const {
    statusCardOf,
  } = require('../../../packages/editor/src/js/vue/components/quality-drawer/quality-verdict.js');
  const {
    railBadgeOf,
  } = require('../../../packages/editor/src/js/ext/quality/rail-badge.js');
  const t = (key) => key;
  const base = { ready: false, issueCount: 0, blockingCount: 0, total: 3 };

  it('has no verdict with every check turned off, as the rail badge', () => {
    expect(statusCardOf({ ...base, total: 0 }, t)).toBeNull();
    expect(
      railBadgeOf({ ...base, status: 'done', ranCount: 0, total: 0 })
    ).toBeNull();
  });

  it("waits for the server's checks when nothing was found yet, as the rail badge", () => {
    expect(statusCardOf({ ...base, remoteStatus: 'running' }, t)).toBeNull();
    expect(
      railBadgeOf({
        ...base,
        status: 'done',
        ranCount: 3,
        remoteStatus: 'running',
      }).kind
    ).toBe('running');
    // What was found already is said meanwhile, by both.
    const found = { ...base, issueCount: 2, remoteStatus: 'running' };
    expect(statusCardOf(found, t).kind).toBe('todo');
    expect(railBadgeOf({ ...found, status: 'done', ranCount: 3 }).kind).toBe(
      'warning'
    );
  });

  it('keeps the colour of an earlier version, a ready one in the neutral look', () => {
    expect(
      statusCardOf({ ...base, issueCount: 1, blockingCount: 1, stale: true }, t)
        .kind
    ).toBe('blocking');
    const ready = statusCardOf({ ...base, ready: true, stale: true }, t);
    expect(ready.kind).toBe('stale');
    expect(ready.title).not.toBe('quality-ready-title');
  });
});
