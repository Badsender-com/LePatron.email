/**
 * @jest-environment jsdom
 */

'use strict';

// The content tab lists a property only while the template uses it
// (`ifSubs`, counted on the subscriptions of the property). A deep watch of
// the whole content (the quality review's) subscribes to every property too:
// the binding takes those away from a property it counts itself, and only
// from that one (a global style is counted on its computed, which the watch
// does not subscribe to: taking them away there hid its options).

const ko = require('knockout');
require('../../packages/editor/src/js/bindings/if-subs.js');

const offset = ko.bindingHandlers.ifSubs.foreignSubscriptions;

// What the deep watch does to a property: two subscriptions it never reads.
const watchedBy = (property) => {
  const subscriptions = [
    property.subscribe(() => {}),
    property.subscribe(() => {}),
  ];
  offset(offset() + 2);
  return () => {
    subscriptions.forEach((subscription) => subscription.dispose());
    offset(offset() - 2);
  };
};

// A property as a template line gives it: one use of it in the markup, then
// the ifSubs that decides whether the content tab shows it.
function render(property, extra) {
  document.body.innerHTML = `<div><!-- ko ifSubs: { data: property, threshold: 1, gutter: 1${extra} } --><span class="field" data-bind="text: property"></span><!-- /ko --></div>`;
  ko.applyBindings({ property }, document.body);
  return document.querySelectorAll('.field').length;
}

afterEach(() => {
  ko.cleanNode(document.body);
  offset(0);
});

describe('ifSubs, with a deep watch of the content', () => {
  it('hides a property the template does not use, as without the watch', () => {
    const property = ko.observable('x');
    const stop = watchedBy(property);
    // Nothing of the template reads it: the watch's two subscriptions only.
    document.body.innerHTML =
      '<div><!-- ko ifSubs: { data: property, threshold: 1, gutter: 1, ownSubscriptions: true } --><span class="field"></span><!-- /ko --></div>';
    ko.applyBindings({ property }, document.body);
    expect(document.querySelectorAll('.field')).toHaveLength(0);
    stop();
  });

  it('shows a property the template uses', () => {
    const property = ko.observable('x');
    // The preview of the template reads it.
    const usage = property.subscribe(() => {});
    const stop = watchedBy(property);
    expect(render(property, ', ownSubscriptions: true')).toBe(1);
    stop();
    usage.dispose();
  });

  it('does not take the watch away from a global style, which it never counted', () => {
    const style = ko.observable('x');
    // One real use of it; the watch is on others, so the offset is up.
    const usage = style.subscribe(() => {});
    offset(2);
    expect(render(style, '')).toBe(1);
    usage.dispose();
  });
});
