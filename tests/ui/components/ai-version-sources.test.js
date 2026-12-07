/**
 * @jest-environment jsdom
 */
'use strict';

// The sources of a version, shown read only in the back office (ADR 0031,
// #1744): each a link, with its author and date, and a mark for a
// reference. Nothing is shown for a version without sources.

const { mountSfc } = require('../../helpers/mount-sfc.js');
const { wordsOf } = require('../../helpers/ui-words.js');
const fr = require('~/helpers/locales/fr.js').default;
const en = require('~/helpers/locales/en.js').default;

const FILE = 'packages/ui/components/ai-skill/bs-ai-version-sources.vue';
const STUDY = {
  url: 'https://example.test/mobile-subject-lines',
  title: 'Subject lines on mobile',
  author: 'An email research lab',
  date: '2026-06-01',
  isReference: true,
};
const TOOL = { url: 'https://example.test/preview-tool', isReference: false };

const mount = (sources, locale = fr) =>
  mountSfc(FILE, { props: { sources }, mocks: wordsOf(locale) });
const text = (el) => el.textContent.replace(/\s+/g, ' ').trim();

describe('the sources of a version in the back office', () => {
  it('lists each source as a link that opens apart, with its author and date', () => {
    const vm = mount([STUDY, TOOL]);
    const links = [...vm.$el.querySelectorAll('a')];

    expect(links.map((a) => a.getAttribute('href'))).toEqual([
      STUDY.url,
      TOOL.url,
    ]);
    expect(links.map(text)).toEqual([STUDY.title, TOOL.url]);
    expect(links[0].getAttribute('target')).toBe('_blank');
    expect(links[0].getAttribute('rel')).toBe('noopener noreferrer');
    expect(text(vm.$el)).toContain('An email research lab, 2026-06-01');
  });

  it.each([
    ['fr', fr, 'Référence'],
    ['en', en, 'Reference'],
  ])('marks a reference, in %s', (_l, locale, word) => {
    const vm = mount([STUDY, TOOL], locale);

    const chips = [...vm.$el.querySelectorAll('v-chip')];
    expect(chips.map(text)).toEqual([word]);
  });

  it('shows as text, never a link, a source whose address is no web link', () => {
    const vm = mount([{ url: 'mailto:someone@example.test', title: 'Mail' }]);

    expect(vm.$el.querySelector('a')).toBeNull();
    expect(text(vm.$el)).toContain('Mail');
  });

  it('offers nothing to edit', () => {
    const vm = mount([STUDY]);

    expect(vm.$el.querySelector('input, textarea, button')).toBeNull();
  });

  it('shows nothing for a version without sources', () => {
    const vm = mount([]);

    expect(vm.$el.nodeType).not.toBe(1);
  });
});
