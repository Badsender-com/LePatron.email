/**
 * @jest-environment jsdom
 */

'use strict';

// Selecting a block in the canvas leaves the « Images » tab of the left bar;
// a click on the canvas's background, which selects no block, keeps it.

const ko = require('knockout');

global.ko = ko;
global.$ = global.jQuery = require('jquery');

const initializeEditor = require('../../packages/editor/src/js/viewmodel.js');

function editorOnTheGallery() {
  const content = ko.observable({
    mainBlocks: ko.observable({ blocks: ko.observableArray([]) }),
  });
  const viewModel = initializeEditor(content, [], (path) => path, '');
  viewModel.showGallery(true);
  return viewModel;
}

describe('the gallery and the selection of a block', () => {
  it('stays open when the background is clicked, a block selected or not', () => {
    const viewModel = editorOnTheGallery();
    viewModel.selectBlock(null);
    expect(viewModel.showGallery()).toBe(true);

    viewModel.selectedBlock({ id: ko.observable('a') });
    viewModel.showGallery(true);
    viewModel.selectBlock(null);
    expect(viewModel.selectedBlock()).toBe(null);
    expect(viewModel.showGallery()).toBe(true);
  });

  it('closes when a block is selected', () => {
    const viewModel = editorOnTheGallery();
    viewModel.selectBlock({ id: ko.observable('a') });
    expect(viewModel.showGallery()).toBe(false);
  });
});
