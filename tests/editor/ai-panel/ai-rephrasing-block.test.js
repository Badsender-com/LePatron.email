/**
 * @jest-environment jsdom
 */
'use strict';

/**
 * The rephrasing of a block as the user sees it (epic #1926, ADR 0043): its
 * texts before and after, each to take or to leave. Seam: the steps component
 * over a real session.
 */

const { BLOCK_TARGET, FIELDS } = require('../helpers/corrections-session');
const { mountSteps, version } = require('../helpers/rephrasing-steps');

const ID = BLOCK_TARGET.blockId;
const TITLE = FIELDS[ID][0].html;
const TEXT = FIELDS[ID][1].html;
const BOTH = {
  titleText: 'Demain, les soldes',
  longText: 'Faites-vous plaisir : {bold}-30 %{/bold}',
};
const NEW_TEXT = '<p>Faites-vous plaisir : <strong>-30 %</strong></p>';

let view;
const shown = async (answer = version(BOTH), options) => {
  view = mountSteps(BLOCK_TARGET, options);
  view.api.generate.mockResolvedValue({ versions: [answer], dropped: 0 });
  await view.pick('input[value="warmer"]');
  await view.press('generate');
};
const html = (path) => view.editor.html[`${ID}:${path}`];

afterEach(() => view.unmount());

describe('rephrasing a block: reading', () => {
  it('shows each text before and after, all ticked', async () => {
    await shown();
    expect(view.all('.ai-panel__original')[1].textContent).toContain(
      'Profitez de -30 % sur la colection'
    );
    expect(
      view.all('input[type="checkbox"]').map((box) => box.checked)
    ).toEqual([true, true]);
    expect(view.footer()).toContain('replace');
  });

  it('names the texts it keeps, and why', async () => {
    await shown(
      version(
        { titleText: BOTH.titleText },
        { leftOut: [{ path: 'longText', rule: 'link' }] }
      )
    );
    const kept = view.one('.ai-panel__kept').textContent;
    expect(kept).toContain('Profitez de -30 %');
    expect(kept).toContain('ai-rephrase-rule-link');
  });

  it('says a style would be lost only while its text is ticked', async () => {
    await shown(version(BOTH), {
      change: (editor) => {
        editor.html[`${ID}:titleText`] =
          '<p>Les <em>soldes</em> commencent demain</p>';
      },
    });
    expect(view.text()).toContain('ai-rephrase-loses-style');
    await view.pick('input[value="titleText"]');
    expect(view.text()).not.toContain('ai-rephrase-loses-style');
  });
});

describe('rephrasing a block: replacing', () => {
  it('writes the ticked texts alone, undone in one step', async () => {
    await shown();
    await view.pick('input[value="titleText"]');
    await view.press('replace');
    expect(html('titleText')).toBe(TITLE);
    expect(html('longText')).toBe(NEW_TEXT);
    view.editor.undo();
    expect(html('longText')).toBe(TEXT);
  });

  it('writes nothing once every text is unticked', async () => {
    await shown();
    await view.pick('input[value="titleText"]');
    await view.pick('input[value="longText"]');
    expect(view.footer()).toEqual(['more', 'replace (off)']);
  });

  it('writes no text at all when one of them changed since', async () => {
    await shown();
    view.editor.edit(ID, 'longText', '<p>À la main</p>');
    await view.press('replace');
    expect(html('titleText')).toBe(TITLE);
    expect(view.text()).toContain('ai-rephrase-stale');
  });
});
