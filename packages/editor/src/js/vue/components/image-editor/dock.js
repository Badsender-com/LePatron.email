'use strict';

const template = require('./dock.template.js');

// The tools, in the order of the dock, in three groups that a thin line sets
// apart: what is done to the image, what is put on it, and how it looks
const TOOLS = [
  { id: 'crop', icon: 'crop', group: 1 },
  { id: 'resize', icon: 'scaling', group: 1 },
  { id: 'transform', icon: 'refresh-cw', group: 1 },
  { id: 'text', icon: 'type', group: 2 },
  { id: 'image', icon: 'image', group: 2 },
  { id: 'shape', icon: 'square', group: 2 },
  { id: 'corners', icon: 'corner-radius', group: 3 },
  { id: 'shadow', icon: 'shadow', group: 3 },
  { id: 'adjust', icon: 'sliders-horizontal', group: 3 },
  { id: 'background', icon: 'paintbrush', group: 3 },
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
  methods: {
    // whether a line sets this tool apart from the one before it
    startsGroup(index) {
      return index > 0 && TOOLS[index].group !== TOOLS[index - 1].group;
    },
  },
};
