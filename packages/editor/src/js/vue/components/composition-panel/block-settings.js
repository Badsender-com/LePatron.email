'use strict';

const {
  DEFAULT_BLOCK,
} = require('../../../../../../shared/block-builder/generate.js');

// The settings of the block itself, under « Styles »: its background and its
// top and bottom spacing. The state has always held them and the generator
// written them; nothing set them until now.
//
// A Vue 2 mixin. The component is expected to provide `state` and
// `nameGesture` (model-sync.js).

const SPACINGS = [
  { key: 'paddingTop', labelKey: 'composition-block-padding-top' },
  { key: 'paddingBottom', labelKey: 'composition-block-padding-bottom' },
];
const MAX_BLOCK_SPACING = 120;

const BlockSettingsMixin = {
  data: () => ({ spacings: SPACINGS, maxBlockSpacing: MAX_BLOCK_SPACING }),

  computed: {
    blockSettings() {
      return { ...DEFAULT_BLOCK, ...this.state.block };
    },
    hasBlockBackground() {
      return this.blockSettings.backgroundColor !== DEFAULT_BLOCK.backgroundColor;
    },
  },

  methods: {
    setBlock(key, value) {
      this.nameGesture(`block:${key}`);
      this.$set(this.state, 'block', { ...this.state.block, [key]: value });
    },
    // Put back to what the block holds when refused, like a row's spacing.
    onBlockSpacing(event, key) {
      const value = Number.parseInt(event.target.value, 10);
      if (value >= 0 && value <= MAX_BLOCK_SPACING) this.setBlock(key, value);
      else event.target.value = this.blockSettings[key];
    },
    clearBlockBackground() {
      this.setBlock('backgroundColor', DEFAULT_BLOCK.backgroundColor);
    },
  },
};

module.exports = { BlockSettingsMixin };
