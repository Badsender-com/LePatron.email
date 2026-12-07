'use strict';

// The values table of a dimension with a role shows each value's normalised
// code, so the admin sees which values still lack one (ADR-0023).

const { loadVueComponent } = require('../load-vue-component.js');

const component = loadVueComponent('components/group/taxonomy-table.vue');
const { headers, codeClass } = component.computed;

const columnsFor = ({ role = null, isEmailType = false } = {}) =>
  headers
    .call({
      role,
      isEmailType,
      $vuetify: { breakpoint: { lgAndUp: true } },
      $t: (key) => key,
    })
    .map((header) => header.value);

describe('taxonomy table: the code column', () => {
  it('is shown when the dimension has a role, after the identifier', () => {
    const columns = columnsFor({ role: 'language' });

    expect(columns).toContain('code');
    expect(columns.indexOf('code')).toBe(columns.indexOf('canonicalType') + 1);
  });

  it('is not shown on a dimension without a role', () => {
    expect(columnsFor()).not.toContain('code');
    expect(columnsFor({ isEmailType: true })).not.toContain('code');
  });

  it('defaults to no role', () => {
    expect(component.props.role.default).toBe(null);
  });
});

describe('taxonomy table: the code case', () => {
  it('shows a language or a country code in capitals', () => {
    expect(codeClass.call({ role: 'language' })).toContain('text-uppercase');
    expect(codeClass.call({ role: 'country' })).toContain('text-uppercase');
  });

  it('shows a locale code as stored, fr-BE', () => {
    expect(codeClass.call({ role: 'locale' })).not.toContain('text-uppercase');
  });
});
