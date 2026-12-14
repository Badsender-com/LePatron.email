/**
 * @jest-environment jsdom
 */

'use strict';

// « Ajouter », a link made a button by jQuery UI's button widget: Space adds
// the block once. The widget already clicks on the key's release, so no
// binding of ours may click as well (it did, and the block came twice).

const fs = require('fs');
const path = require('path');
const $ = require('jquery');
const ko = require('knockout');

global.jQuery = $;
global.$ = $;
require('jquery-ui-package/jquery-ui.js');
// The `button` binding, as the editor has it.
ko.bindingHandlers.button = {
  init(element) {
    $(element).button();
    ko.utils.domNodeDisposal.addDisposeCallback(element, () =>
      $(element).button('destroy')
    );
  },
  update(element, valueAccessor) {
    const options = ko.unwrap(valueAccessor());
    $(element).button('option', 'label', ko.unwrap(options.label));
  },
};

const toolbox = fs.readFileSync(
  path.join(
    __dirname,
    '../../packages/editor/src/tmpl-badsender/toolbox.tmpl.html'
  ),
  'utf8'
);

// The bindings of the two « Ajouter » links, as the template writes them.
const addBindings = toolbox
  .split('\n')
  .filter((line) => line.includes('button: { label'))
  .map((line) => /data-bind="([^"]*)"/.exec(line)[1]);

function press(element, key, keyCode) {
  ['keydown', 'keyup'].forEach((type) =>
    element.dispatchEvent(
      new window.KeyboardEvent(type, { key, keyCode, bubbles: true })
    )
  );
}

describe('the « Ajouter » links of the block cards', () => {
  it('are both in the template', () => {
    expect(addBindings).toHaveLength(2);
  });

  it.each([0, 1])('add the block once on Space (link %i)', (index) => {
    const addBlock = jest.fn();
    const vm = {
      addBlock,
      t: (key) => key,
      blockActionLabel: (key, name) => `${key} ${name}`,
      blockDisplayName: () => 'Cover',
      savedBlockName: () => 'Cover',
    };
    document.body.innerHTML = `<a href="javascript:void(0)" role="button" data-bind="${addBindings[
      index
    ].replace(/&quot;/g, '"')}">Add</a>`;
    ko.cleanNode(document.body);
    ko.applyBindings(vm, document.querySelector('a'));
    const link = document.querySelector('a');

    press(link, ' ', 32);

    expect(addBlock).toHaveBeenCalledTimes(1);
  });
});
