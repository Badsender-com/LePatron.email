/**
 * @jest-environment jsdom
 */

'use strict';

// What the composition panel shows to whoever may edit the email but not
// compose (ADR 0040): the content of the block, and nothing that lays it out.

jest.mock(
  'knockoutjs-reactor',
  () => {
    require('ko-reactor/dist/ko-reactor.min.js');
    return {};
  },
  { virtual: true }
);

const CONTENT = 1;
const STYLES = 2;
const STRUCTURE = 3;

// Turned on by #1915 (whoever may edit an email edits the content of its
// composed blocks)
describe.skip('the panel, without block.compose', () => {
  let helpers;

  beforeAll(() => {
    // Required here: the panel does not exist until #1911 ships it.
    helpers = require('./composition-helpers.js');
  });

  afterEach(() => helpers.closePanels());

  const open = async () => {
    const { composition, button, openPanel } = helpers;
    const opened = openPanel(composition([[button('b', 'Voir')]]), {
      may: false,
    });
    opened.vm.selectedTool(CONTENT);
    await opened.panel.$nextTick();
    return opened;
  };

  it('changes the link of a button', async () => {
    const { panel, block } = await open();
    const link = panel.$el.querySelector('.bb-settings__field--href input');
    link.value = 'https://example.com/a';
    link.dispatchEvent(new window.Event('input'));
    await panel.$nextTick();
    expect(block.builderHtml()).toContain('href="https://example.com/a"');
  });

  it.each([
    ['« Styles »', STYLES],
    ['« Structure »', STRUCTURE],
  ])('shows nothing of %s', async (_name, tool) => {
    const { vm, panel } = await open();
    vm.selectedTool(tool);
    await panel.$nextTick();
    expect(vm.showsStructure()).toBe(false);
    expect(panel.$el.querySelector('.lp-comp__palette')).toBeNull();
    expect(
      panel.$el.querySelector('.bb-settings__field--backgroundColor')
    ).toBeNull();
  });
});
