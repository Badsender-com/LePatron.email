'use strict';

const template = require('./dock.template.js');

// The tools, in the order of the dock: what is done to the image, then what is
// put on it
const TOOLS = [
  { id: 'crop', icon: 'crop' },
  { id: 'resize', icon: 'scaling' },
  { id: 'transform', icon: 'refresh-cw' },
  { id: 'text', icon: 'type' },
  { id: 'image', icon: 'image' },
  { id: 'shape', icon: 'square' },
  { id: 'corners', icon: 'corner-radius' },
  { id: 'shadow', icon: 'shadow' },
  { id: 'adjust', icon: 'sliders-horizontal' },
  { id: 'background', icon: 'paintbrush' },
];

/**
 * The dock of tools of the image editor (ADR 0033). It shows which one is
 * open and tells which one the user chose, through `choose`.
 */
module.exports = {
  template,
  props: {
    // the tool that is open, or null
    tool: { type: String, default: null },
    messages: { type: Object, required: true },
  },
  data: () => ({ tools: TOOLS }),
};
