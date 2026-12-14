/**
 * @jest-environment jsdom
 */

'use strict';

// The menu of « Exporter » as the editor shows it: its template bound by
// Knockout, under the top bar's compiled stylesheet. Closed, its entries are
// hidden, out of Tab and of screen readers; a way out chosen closes it and
// gives the focus back to the button; Escape closes it.

const fs = require('fs');
const path = require('path');
const ko = require('knockout');
const postcss = require('postcss');

const less = require(require.resolve('less', {
  paths: [path.dirname(require.resolve('gulp-less'))],
}));

const {
  createExportMenu,
} = require('../../../packages/editor/src/js/ext/topbar/export-menu.js');

const SRC = path.join(__dirname, '../../../packages/editor/src');
const TEMPLATE = fs.readFileSync(
  path.join(SRC, 'tmpl-badsender/download-buttons.html'),
  'utf8'
);

// Mosaico's jQuery UI button, reduced to its label.
ko.bindingHandlers.button = {
  update(element, valueAccessor) {
    element.textContent = ko.unwrap(valueAccessor().label);
  },
};

let css;

beforeAll(async () => {
  ({ css } = await less.render(
    [
      '@import "style_variables.less";',
      // style_mosaico.less's, for the top bar's media query
      '@screen-lg-max: 1460px;',
      '@import "badsender-topbar.less";',
    ].join('\n'),
    { paths: [path.join(SRC, 'css')] }
  ));
});

function setUp() {
  const style = document.createElement('style');
  style.textContent = css;
  document.head.appendChild(style);
  document.body.innerHTML = `<div id="toolbar">${TEMPLATE}</div>
    <button id="outside" type="button">Elsewhere</button>`;
  const vm = {
    t: (key) => key,
    download: { enabled: ko.observable(true), execute: jest.fn() },
    downloadCdn: true,
    downloadFtp: false,
    hasAdobeProfile: true,
    cdnButtonLabel: 'CDN',
    ftpButtonLabel: 'FTP',
    profiles: ko.observableArray([{ name: 'Adobe', type: 'ADOBE' }]),
    setSelectedProfile: jest.fn(),
    quality: { gating: ko.observable(null) },
    exportMenu: createExportMenu(ko),
  };
  ko.applyBindings(vm, document.getElementById('toolbar'));
  const trigger = document.querySelector('.download-form__btn-menu');
  const entries = () => [
    ...document.querySelectorAll('.download-form__menu a'),
  ];
  return { vm, trigger, entries };
}

const visibility = (element) => window.getComputedStyle(element).visibility;

afterEach(() => {
  ko.cleanNode(document.body);
  document.body.innerHTML = '';
  document.head.innerHTML = '';
});

describe('the export menu, bound', () => {
  it('hides its entries while closed, and shows them once its button opens it', () => {
    const { trigger, entries } = setUp();
    expect(entries()).toHaveLength(3);
    entries().forEach((entry) => expect(visibility(entry)).toBe('hidden'));
    expect(trigger.getAttribute('aria-expanded')).toBe('false');

    trigger.click();

    expect(trigger.getAttribute('aria-expanded')).toBe('true');
    entries().forEach((entry) => expect(visibility(entry)).toBe('visible'));
  });

  it('opens on its button only, never on hover', () => {
    // The selectors that style the menu itself under a hover, wherever it is.
    const onHover = [];
    postcss.parse(css).walkRules((rule) =>
      rule.selectors.forEach((selector) => {
        const upToMenu = selector.match(/^.*\.download-form__menu(?![\w-])\S*/);
        if (upToMenu && upToMenu[0].includes(':hover')) onHover.push(selector);
      })
    );
    expect(onHover).toEqual([]);
  });

  it('gives the focus back to its button once a way out is chosen', () => {
    const { vm, trigger, entries } = setUp();
    trigger.click();
    const [zip, cdn] = entries();
    cdn.focus();

    cdn.click();

    expect(vm.download.execute).toHaveBeenCalledWith({
      forCdn: true,
      forFtp: false,
    });
    expect(vm.exportMenu.open()).toBe(false);
    expect(document.activeElement).toBe(trigger);
    expect(visibility(zip)).toBe('hidden');
  });

  it('gives the focus back to its button once a profile is chosen', () => {
    const { vm, trigger, entries } = setUp();
    trigger.click();
    const profile = entries()[2];
    profile.focus();

    profile.click();

    expect(vm.setSelectedProfile).toHaveBeenCalled();
    expect(document.activeElement).toBe(trigger);
  });

  it('closes on Escape, the focus back on its button', () => {
    const { trigger, entries } = setUp();
    trigger.click();
    entries()[0].focus();

    entries()[0].dispatchEvent(
      new KeyboardEvent('keydown', { key: 'Escape', bubbles: true })
    );

    expect(trigger.getAttribute('aria-expanded')).toBe('false');
    expect(document.activeElement).toBe(trigger);
  });

  // The menu closes on a profile chosen: the wait shows on the button.
  it('spins on its button while the quality gate checks a profile', () => {
    const { vm, trigger } = setUp();
    const icon = trigger.querySelector('.lucide');
    expect(trigger.getAttribute('aria-busy')).toBe('false');
    expect(icon.classList.contains('lucide-chevron-down')).toBe(true);

    vm.quality.gating(vm.profiles()[0]);

    expect(trigger.getAttribute('aria-busy')).toBe('true');
    expect(icon.classList.contains('lucide-spin')).toBe(true);
    expect(icon.classList.contains('lucide-chevron-down')).toBe(false);

    vm.quality.gating(null);

    expect(trigger.getAttribute('aria-busy')).toBe('false');
    expect(icon.classList.contains('lucide-chevron-down')).toBe(true);
  });
});
