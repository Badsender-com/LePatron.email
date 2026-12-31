/**
 * @jest-environment jsdom
 */

'use strict';

// The panel rail (ADR 0020): the buttons of the right panels leave the top bar
// for a rail on the right edge, below it.

const fs = require('fs');
const path = require('path');
const ko = require('knockout');
const {
  createRailBadge,
  createCommentsBadge,
} = require('../../../packages/editor/src/js/ext/quality/rail-badge.js');

const SRC = path.join(__dirname, '../../../packages/editor/src');
const main = fs.readFileSync(path.join(SRC, 'tmpl/main.tmpl.html'), 'utf8');
const badge = fs.readFileSync(
  path.join(SRC, 'tmpl-badsender/panel-rail-badge.tmpl.html'),
  'utf8'
);

function parse(html) {
  const root = document.createElement('div');
  root.innerHTML = html;
  return root;
}

// The editor's t(): the key in brackets, followed by its parameters.
const t = (key, params = {}) =>
  `[${[key, ...Object.values(params)].join(' ')}]`;

// The rail as Knockout draws it, over the observables it reads.
function render() {
  const nav = main.slice(
    main.indexOf('<nav class="panel-rail"'),
    main.indexOf('</nav>') + '</nav>'.length
  );
  document.body.innerHTML = `${nav}
    <script type="text/html" id="panel-rail-badge">${badge}</script>`;
  const quality = {
    status: ko.observable('idle'),
    blockingCount: ko.observable(0),
    issueCount: ko.observable(0),
    ready: ko.observable(false),
    ranCount: ko.observable(3),
    checks: ko.observable([{}, {}, {}]),
    remoteStatus: ko.observable('idle'),
  };
  quality.railBadge = createRailBadge(ko, quality, t);
  const unresolved = ko.observable(0);
  const vm = {
    t,
    quality,
    unresolved,
    commentsRailBadge: createCommentsBadge(ko, unresolved, t),
    showComments: ko.observable(false),
    showQuality: ko.observable(false),
    showAi: ko.observable(false),
    canUseTextGeneration: ko.observable(true),
  };
  ko.applyBindings(vm, document.querySelector('nav'));
  return vm;
}

const button = (id) => document.getElementById(id);
// What a screen reader reads of a button: its text not hidden from it.
const spoken = (element) =>
  Array.from(element.querySelectorAll('.panel-rail__sr'))
    .map((sr) => sr.textContent)
    .join(' ');
const drawn = (element) => {
  const shown = element.querySelector('.panel-rail__badge > [aria-hidden]');
  return shown && (shown.textContent || shown.className);
};

afterEach(() => {
  ko.cleanNode(document.body);
  document.body.innerHTML = '';
});

describe('the panel rail', () => {
  const page = parse(main);

  it.each(['toolcomments', 'toolquality', 'toolai'])(
    'has the one button that controls %s: the focus goes back to it on close',
    (id) => {
      const controls = page.querySelectorAll(`[aria-controls="${id}"]`);
      expect(controls).toHaveLength(1);
      expect(controls[0].tagName).toBe('BUTTON');
      expect(controls[0].closest('nav.panel-rail')).not.toBeNull();
    }
  );

  it('sits outside the canvas, whose click unselects the block', () => {
    const rail = page.querySelector('nav.panel-rail');
    expect(rail.closest('#main-edit-area')).toBeNull();
    expect(rail.closest('#toolbar')).toBeNull();
  });

  it('comes after the top bar and the panels: the keyboard reaches it after the top bar', () => {
    const rail = main.indexOf('class="panel-rail"');
    expect(main.indexOf('id="toolbar"')).toBeLessThan(rail);
    expect(main.indexOf('id="main-toolbox"')).toBeLessThan(rail);
  });

  it.each([
    ['comments-toggle', 'comments-title'],
    ['quality-toggle', 'Test email'],
    ['ai-toggle', 'ai-panel-title'],
  ])('names the panel of %s, read and as a tooltip', (id, key) => {
    render();
    expect(spoken(button(id))).toBe(`[${key}]`);
    expect(button(id).getAttribute('title')).toBe(`[${key}]`);
  });

  it('has a quiet tooltip: a screen reader hears the badge once', () => {
    const nav = parse(main).querySelector('nav.panel-rail');
    expect(nav.getAttribute('data-bind')).toContain(
      'tooltips: { quiet: true }'
    );
  });
});

describe('the badges of the panel rail', () => {
  it('counts the unresolved comments, said in words, 99+ past 99', () => {
    const vm = render();
    vm.unresolved(1);
    expect(spoken(button('comments-toggle'))).toBe(
      '[comments-title] [panel-rail-unresolved-one 1]'
    );
    expect(button('comments-toggle').getAttribute('title')).toBe(
      '[comments-title] · [panel-rail-unresolved-one 1]'
    );
    vm.unresolved(150);
    expect(drawn(button('comments-toggle'))).toBe('99+');
    expect(spoken(button('comments-toggle'))).toBe(
      '[comments-title] [panel-rail-unresolved 150]'
    );
  });

  it("draws all that is left of « Tester l'email » in red once something blocks", () => {
    const vm = render();
    vm.quality.blockingCount(2);
    vm.quality.issueCount(5);
    vm.quality.status('done');
    const quality = button('quality-toggle');
    expect(
      quality.querySelector('.panel-rail__badge--blocking')
    ).not.toBeNull();
    expect(drawn(quality)).toBe('5');
    expect(spoken(quality)).toBe('[Test email] [panel-rail-blocking 5 2]');
  });

  it('after an edit, keeps the red and draws the re-run arrow for the number', () => {
    const vm = render();
    vm.quality.blockingCount(1);
    vm.quality.issueCount(3);
    vm.quality.status('stale');
    const quality = button('quality-toggle');
    expect(
      quality.querySelector('.panel-rail__badge--blocking')
    ).not.toBeNull();
    expect(drawn(quality)).toContain('lucide-rotate-ccw');
    expect(spoken(quality)).toBe(
      '[Test email] [panel-rail-blocking-one 3 1] · [panel-rail-stale]'
    );
    expect(quality.getAttribute('title')).toBe(
      '[Test email] · [panel-rail-blocking-one 3 1] · [panel-rail-stale]'
    );
  });

  it('after an edit, a ready email takes the neutral look', () => {
    const vm = render();
    vm.quality.ready(true);
    vm.quality.status('stale');
    const quality = button('quality-toggle');
    expect(quality.querySelector('.panel-rail__badge--stale')).not.toBeNull();
    expect(drawn(quality)).toContain('lucide-rotate-ccw');
  });

  it('draws no badge before a run', () => {
    render();
    expect(document.querySelector('.panel-rail__badge')).toBeNull();
  });
});
