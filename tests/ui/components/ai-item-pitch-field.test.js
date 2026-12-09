/**
 * @jest-environment jsdom
 */
'use strict';

// The pitch of a skill or an expertise in the back office (ADR 0031,
// #1745): named for what it is, told apart from the description, and held
// to 280 characters as it is typed.

const { mountSfc } = require('../../helpers/mount-sfc.js');
const { wordsOf } = require('../../helpers/ui-words.js');
const fr = require('~/helpers/locales/fr.js').default;
const en = require('~/helpers/locales/en.js').default;

const FILE = 'packages/ui/components/ai-skill/bs-ai-item-pitch-field.vue';
// The textarea as the form gives it its settings: label, hint and bounds.
const TEXTAREA = {
  name: 'BsTextarea',
  inheritAttrs: false,
  props: ['value', 'label', 'hint'],
  render(h) {
    return h(
      'div',
      {
        class: 'textarea',
        attrs: {
          'data-label': this.label,
          'data-hint': this.hint,
          'data-counter': this.$attrs.counter,
          'data-maxlength': this.$attrs.maxlength,
        },
      },
      [
        h('textarea', {
          domProps: { value: this.value },
          on: { input: (event) => this.$emit('input', event.target.value) },
        }),
      ]
    );
  },
};

const mount = (value, locale = fr) =>
  mountSfc(FILE, {
    props: { value },
    mocks: wordsOf(locale),
    imports: {
      '~/components/form/bs-textarea.vue': TEXTAREA,
      '../../../shared/ai-skill/constants.js': require('../../../packages/shared/ai-skill/constants.js'),
    },
  });
const field = (vm) => vm.$el.closest('.textarea') || vm.$el;

describe('the pitch of an item in the back office', () => {
  it.each([
    ['fr', fr, 'Accroche', /description/i],
    ['en', en, 'Pitch', /description/i],
  ])(
    'is named, and told from the description, in %s',
    (_l, locale, label, hint) => {
      const el = field(mount('', locale));

      expect(el.dataset.label).toBe(label);
      expect(el.dataset.hint).toMatch(hint);
    }
  );

  it('counts up to 280 characters, and takes no more', () => {
    const el = field(mount(''));

    expect(el.dataset.counter).toBe('280');
    expect(el.dataset.maxlength).toBe('280');
  });

  it('says what is typed', () => {
    const vm = mount('');
    const textarea = vm.$el.querySelector('textarea');
    const typed = [];
    vm.$on('input', (value) => typed.push(value));

    textarea.value = 'Write subject lines that are read on a phone.';
    textarea.dispatchEvent(new Event('input'));

    expect(typed).toEqual(['Write subject lines that are read on a phone.']);
  });
});
