'use strict';

const {
  BLOCK_ID,
} = require('../../packages/editor/src/js/ext/block-element-ids');

describe('the id of a block in the canvas', () => {
  it.each([
    ['ko_textBlock_1', 'textBlock'],
    ['ko_cover_v2Block_1', 'cover_v2Block'],
    ['ko_review_staggeredBlock_12', 'review_staggeredBlock'],
  ])('gives the type of %s', (id, type) => {
    expect(BLOCK_ID.exec(id)[1]).toBe(type);
  });

  it.each([
    'ko_textBlock_1_titleText',
    'ko_cover_v2Block_1_globaltextText',
    'ko_textBlock_1_items_2',
    'ko_textBlock',
  ])('does not take %s for a block', (id) => {
    expect(BLOCK_ID.test(id)).toBe(false);
  });
});
