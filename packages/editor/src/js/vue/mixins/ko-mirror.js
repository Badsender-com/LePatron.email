'use strict';

/**
 * The bridge from Knockout to Vue (ADR 0020). Vue cannot observe a Knockout
 * observable: `mirror` reads it at once, then on each of its notifications,
 * and the subscriptions end with the component.
 *
 * Knockout notifies on every write of an object, even the same one, where a
 * Vue `watch` only sees a new reference: a side effect of a change goes in
 * `onChange`, which is called on notifications only, never on the first read.
 */
module.exports = {
  beforeDestroy() {
    // Vue sets `_isBeingDestroyed` only after this hook: a component's own
    // beforeDestroy, run after the mixin's, would otherwise still subscribe.
    this.$_koMirror_closed = true;
    (this.$_koMirror_subscriptions || []).forEach((subscription) =>
      subscription.dispose()
    );
    this.$_koMirror_subscriptions = [];
  },
  methods: {
    /**
     * @param {Function} observable - a Knockout observable, or a plain getter
     *   read once
     * @param {Function} assign - receives the value, at once and on change
     * @param {Function} [onChange] - receives the value on change only
     * @param {Object} [options]
     * @param {boolean} [options.optional] - a missing observable is skipped;
     *   otherwise it is an error, a renamed key of a controller being silent
     * @param {string} [options.name] - what the error names
     */
    mirror(observable, assign, onChange, { optional = false, name } = {}) {
      // A late callback, while or after the component goes: a subscription
      // made now would never be disposed.
      if (
        this.$_koMirror_closed ||
        this._isBeingDestroyed ||
        this._isDestroyed
      ) {
        return;
      }
      if (!observable) {
        if (optional) return;
        throw new Error(
          `ko-mirror: nothing to mirror${name ? ` for "${name}"` : ''}`
        );
      }
      assign(observable());
      if (typeof observable.subscribe !== 'function') return;
      if (!this.$_koMirror_subscriptions) this.$_koMirror_subscriptions = [];
      this.$_koMirror_subscriptions.push(
        observable.subscribe((value) => {
          assign(value);
          if (onChange) onChange(value);
        })
      );
    },
  },
};
