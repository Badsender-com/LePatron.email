/**
 * @jest-environment jsdom
 */
'use strict';

// The code of a value with a role is picked from ~184 languages and ~250
// countries: what the admin types finds the option by its name or its code,
// whatever its case and accents. A locale is a language and an optional
// country: no country without a language, and clearing the language clears
// the locale.

const Vue = require('vue');
const { mountSfc, componentOf } = require('../../helpers/mount-sfc.js');
const mixinInputId = require('../../../packages/ui/helpers/mixins/mixin-input-id.js');
const searchOptions = require('../../../packages/ui/helpers/search-options.js');
const taxonomyRoles = require('../../../packages/ui/helpers/taxonomy-roles.js');

// Vuetify's autocomplete as far as the field goes: the options it is given,
// the filter it applies to what is typed, and whether it can be used.
Vue.component('VAutocomplete', {
  props: {
    value: { type: [String, Array], default: null },
    items: { type: Array, default: () => [] },
    filter: { type: Function, default: null },
    disabled: { type: Boolean, default: false },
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

function mountField(props) {
  const vm = mountSfc('packages/ui/components/group/taxonomy-code-field.vue', {
    props,
    mocks: { $t: (key) => key, $i18n: { locale: 'fr' } },
    imports: {
      '~/components/form/bs-autocomplete.vue': BsAutocomplete,
      '~/helpers/taxonomy-roles.js': taxonomyRoles,
    },
  });
  const inputs = [];
  vm.$on('input', (value) => inputs.push(value));
  const fields = [];
  const walk = (node) => {
    if (node.$options.name === 'VAutocomplete') fields.push(node);
    node.$children.forEach(walk);
  };
  walk(vm);
  return { vm, fields, inputs };
}

describe('taxonomy code field', () => {
  it('finds a country by its code, whatever its case', () => {
    const { fields } = mountField({ role: 'country', value: null });
    expect(fields).toHaveLength(1);
    expect(fields[0].search('BE')).toContain('BE');
    expect(fields[0].search('be')).toContain('BE');
  });

  it('puts the country whose code is typed first', async () => {
    const { vm, fields } = mountField({ role: 'country', value: null });
    const [field] = fields;
    field.$emit('update:search-input', 'BE');
    await vm.$nextTick();
    expect(field.search('BE')[0]).toBe('BE');
    expect(field.items[0].value).toBe('BE');
  });

  it('finds a country by its name, without its accents', () => {
    const [field] = mountField({ role: 'country', value: null }).fields;
    expect(field.search('belg')).toEqual(['BE']);
    expect(field.search('etats-unis')).toContain('US');
    expect(field.search('ÉTATS-UNIS')).toContain('US');
    expect(field.search('bielorussie')).toEqual(['BY']);
  });

  it('finds a language by its code or its name', () => {
    const [field] = mountField({ role: 'language', value: null }).fields;
    expect(field.search('fr')).toContain('fr');
    expect(field.search('neerland')).toEqual(['nl']);
    expect(field.search('Néerlandais')).toEqual(['nl']);
  });

  it('offers every option before anything is typed', () => {
    const [field] = mountField({ role: 'language', value: null }).fields;
    expect(field.search('')).toHaveLength(field.items.length);
  });

  it('keeps the country closed until a language is picked', () => {
    const empty = mountField({ role: 'locale', value: null }).fields;
    expect(empty).toHaveLength(2);
    expect(empty[1].disabled).toBe(true);
    const picked = mountField({ role: 'locale', value: 'fr' }).fields;
    expect(picked[1].disabled).toBe(false);
  });

  it('composes the locale from the language and the country', () => {
    const { fields, inputs } = mountField({ role: 'locale', value: 'fr' });
    fields[1].$emit('input', 'BE');
    expect(inputs).toEqual(['fr-BE']);
  });

  it('clears the whole locale when the language is cleared', () => {
    const { fields, inputs } = mountField({ role: 'locale', value: 'fr-BE' });
    expect(fields[0].value).toBe('fr');
    expect(fields[1].value).toBe('BE');
    fields[0].$emit('input', null);
    expect(inputs).toEqual([null]);
  });
});
