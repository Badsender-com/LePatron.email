/**
 * @jest-environment jsdom
 */

'use strict';

// The bridge from Knockout to Vue that the right panels share (ADR 0020).

const ko = require('knockout');
const Vue = require('vue/dist/vue.common');
const koMirror = require('../../../packages/editor/src/js/vue/mixins/ko-mirror.js');

Vue.config.productionTip = false;
Vue.config.devtools = false;

const mounted = [];

function mount(setup, extra = {}) {
  const el = document.createElement('div');
  document.body.appendChild(el);
  const vm = new Vue({
    mixins: [koMirror],
    data: () => ({ value: null }),
    created() {
      setup(this);
    },
    template: '<p>{{ value }}</p>',
    ...extra,
  }).$mount(el);
  mounted.push(vm);
  return vm;
}

afterEach(() => {
  mounted.splice(0).forEach((vm) => {
    if (!vm._isDestroyed) vm.$destroy();
  });
  document.body.innerHTML = '';
});

describe('mirror', () => {
  it('reads the observable at once, then on each change', async () => {
    const source = ko.observable('a');
    const vm = mount((c) => c.mirror(source, (v) => (c.value = v)));
    expect(vm.value).toBe('a');
    source('b');
    await vm.$nextTick();
    expect(vm.$el.textContent).toBe('b');
  });

  it('calls onChange on notifications only, even for the same object', () => {
    const state = { step: 1 };
    const source = ko.observable(state);
    const onChange = jest.fn();
    const vm = mount((c) => c.mirror(source, (v) => (c.value = v), onChange));
    expect(onChange).not.toHaveBeenCalled();
    source(state);
    expect(onChange).toHaveBeenCalledTimes(1);
    expect(onChange).toHaveBeenCalledWith(state);
    vm.$destroy();
  });

  it('stops listening when the component is destroyed', () => {
    const source = ko.observable(1);
    const vm = mount((c) => c.mirror(source, (v) => (c.value = v)));
    expect(source.getSubscriptionsCount()).toBe(1);
    vm.$destroy();
    expect(source.getSubscriptionsCount()).toBe(0);
    source(2);
    expect(vm.value).toBe(1);
  });

  it('ignores a call after the component went', () => {
    const source = ko.observable(1);
    const vm = mount(() => {});
    vm.$destroy();
    vm.mirror(source, (v) => (vm.value = v));
    expect(source.getSubscriptionsCount()).toBe(0);
  });

  it('ignores a call while the component is being destroyed', () => {
    const source = ko.observable(1);
    // The component's own hook runs after the mixin's, which already let go.
    mount(() => {}, {
      beforeDestroy() {
        this.mirror(source, (v) => (this.value = v));
      },
    }).$destroy();
    expect(source.getSubscriptionsCount()).toBe(0);
  });

  it('reads a plain value once', () => {
    const vm = mount((c) =>
      c.mirror(
        () => 'fixed',
        (v) => (c.value = v)
      )
    );
    expect(vm.value).toBe('fixed');
  });

  it('refuses a missing observable, naming what is missing', () => {
    const vm = mount(() => {});
    expect(() =>
      vm.mirror(undefined, () => {}, null, { name: 'session' })
    ).toThrow(/session/);
  });

  it('ignores a missing observable said to be optional', () => {
    const assign = jest.fn();
    mount((c) => c.mirror(undefined, assign, null, { optional: true }));
    expect(assign).not.toHaveBeenCalled();
  });
});
