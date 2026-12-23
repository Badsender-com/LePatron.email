/**
 * @jest-environment jsdom
 */
'use strict';

const fs = require('fs');
const path = require('path');
const ko = require('knockout');

const {
  railBadgeOf,
} = require('../../../packages/editor/src/js/ext/quality/rail-badge.js');

const template = fs.readFileSync(
  path.join(
    __dirname,
    '../../../packages/editor/src/tmpl-badsender/panel-rail-badge.tmpl.html'
  ),
  'utf8'
);

// What the badge draws, its hidden words apart.
function draw(state) {
  const badge = railBadgeOf({
    status: 'done',
    blockingCount: 0,
    issueCount: 0,
    ready: false,
    ranCount: 3,
    total: 3,
    ...state,
  });
  const el = document.createElement('div');
  el.innerHTML = template;
  ko.applyBindingsToDescendants(
    { ...badge, shown: String(badge.count), text: '' },
    el
  );
  return el.querySelector('[aria-hidden="true"]');
}

describe('the template of a rail badge', () => {
  it.each([
    ['blocking', { blockingCount: 1, issueCount: 2 }, '2'],
    ['left to fix', { issueCount: 4 }, '4'],
  ])('writes the count of what is %s', (_, state, count) => {
    expect(draw(state).textContent).toBe(count);
  });

  it('draws the re-run arrow in place of a stale count', () => {
    const icon = draw({ status: 'stale', issueCount: 4 });
    expect(icon.classList.contains('lucide-rotate-ccw')).toBe(true);
  });
});
