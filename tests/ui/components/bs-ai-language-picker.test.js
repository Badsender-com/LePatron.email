/**
 * @jest-environment jsdom
 */
'use strict';

// The languages an expertise applies to are picked, several at once, from the
// whole ISO 639-1 list, searched by code or by name, accents or not.

const Vue = require('vue');
const { mountSfc, componentOf } = require('../../helpers/mount-sfc.js');
const mixinInputId = require('../../../packages/ui/helpers/mixins/mixin-input-id.js');
const searchOptions = require('../../../packages/ui/helpers/search-options.js');
const isoLanguages = require('../../../packages/ui/helpers/iso-languages.js');

Vue.component('VAutocomplete', {
  props: {
    value: { type: [String, Array], default: null },
    items: { type: Array, default: () => [] },
    filter: { type: Function, default: null },
    multiple: { type: Boolean, default: false },
    searchInput: { type: String, default: null },
  },
  methods: {
    search(typed) {
      return this.items
        .filter((item) => this.filter(item, typed))
        .map((item) => item.value);
    },
  },
  render(h) {
    return h('div', { class: 'v-autocomplete' });
  },
});

const BsAutocomplete = componentOf(
  'packages/ui/components/form/bs-autocomplete.vue',
  {
    '~/helpers/mixins/mixin-input-id.js': mixinInputId,
    '~/helpers/search-options.js': searchOptions,
  }
);

function mountPicker(value) {
  const vm = mountSfc(
    'packages/ui/components/ai-skill/bs-ai-language-picker.vue',
    {
      props: { value, label: 'Languages' },
      mocks: { $i18n: { locale: 'fr' } },
      imports: {
        '~/components/form/bs-autocomplete.vue': BsAutocomplete,
        '~/helpers/iso-languages.js': isoLanguages,
      },
    }
  );
  const inputs = [];
  vm.$on('input', (picked) => inputs.push(picked));
  let field = null;
  const walk = (node) => {
    if (node.$options.name === 'VAutocomplete') field = node;
    node.$children.forEach(walk);
  };
  walk(vm);
  return { vm, field, inputs };
}

describe('AI language picker', () => {
  it('picks several languages among the whole list', () => {
    const { field } = mountPicker(['fr']);
    expect(field.multiple).toBe(true);
    expect(field.items).toHaveLength(184);
    expect(field.value).toEqual(['fr']);
  });

  it('finds a language by its code or its name, accents or not', () => {
    const { field } = mountPicker([]);
    expect(field.search('de')).toContain('de');
    // The name from the running Node's ICU, never written out.
    const name = new Intl.DisplayNames(['fr'], { type: 'language' }).of('fr');
    const bare = name.normalize('NFD').replace(/[\u0300-\u036f]/g, '');
    expect(field.search(name.toUpperCase())).toContain('fr');
    expect(field.search(bare)).toContain('fr');
  });

  it('puts the language whose code is typed first', async () => {
    const { vm, field } = mountPicker([]);
    field.$emit('update:search-input', 'BE');
    await vm.$nextTick();
    expect(field.search('BE')[0]).toBe('be');
  });

  it('hands the picked languages on and forgets what was typed', async () => {
    const { vm, field, inputs } = mountPicker([]);
    field.$emit('update:search-input', 'fran');
    await vm.$nextTick();
    expect(field.searchInput).toBe('fran');
    field.$emit('input', ['fr']);
    await vm.$nextTick();
    expect(inputs).toEqual([['fr']]);
    expect(field.searchInput).toBe('');
  });
});
