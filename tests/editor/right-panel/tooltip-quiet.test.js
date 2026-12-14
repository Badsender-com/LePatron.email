/**
 * @jest-environment jsdom
 */

'use strict';

// A quiet tooltip (bindings/tooltip-quiet.js): the panel rail's buttons
// already say what their tooltip shows, a screen reader hears it once.

const {
  quietTooltip,
} = require('../../../packages/editor/src/js/bindings/tooltip-quiet.js');

function mount() {
  document.body.innerHTML = `
    <nav id="rail">
      <button id="button" aria-describedby="hint ui-id-7">Commentaires</button>
      <button id="other">Actions IA</button>
    </nav>
    <div id="live" role="log"><div>Earlier</div><div>Commentaires · 3</div></div>`;
  return {
    rail: document.getElementById('rail'),
    button: document.getElementById('button'),
    live: document.getElementById('live'),
  };
}

describe('a quiet tooltip', () => {
  it('no longer describes its button, other descriptions kept', () => {
    const { rail, button } = mount();
    quietTooltip(rail, 'ui-id-7', null);
    expect(button.getAttribute('aria-describedby')).toBe('hint');
  });

  it('drops the attribute when the tooltip was the only description', () => {
    const { rail, button } = mount();
    button.setAttribute('aria-describedby', 'ui-id-7');
    quietTooltip(rail, 'ui-id-7', null);
    expect(button.hasAttribute('aria-describedby')).toBe(false);
  });

  it('takes back what it wrote to the live region, and only that', () => {
    const { rail, live } = mount();
    quietTooltip(rail, 'ui-id-7', live);
    expect(live.textContent).toBe('Earlier');
  });

  it('leaves an element it does not describe alone', () => {
    const { rail } = mount();
    quietTooltip(rail, 'ui-id-9', null);
    expect(
      document.getElementById('button').getAttribute('aria-describedby')
    ).toBe('hint ui-id-7');
  });
});
