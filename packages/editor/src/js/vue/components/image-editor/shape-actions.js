'use strict';

const { brandColors } = require('../../../image-editor/brand');

// A shape starts this size, in shares of the image, in the middle of it
const SHARE_OF_IMAGE = { width: 0.4, height: 0.25 };
// when the company has no brand colour to give
const FIRST_COLOR = '#3b82f6';

// What the editor does with the shape tool: the methods of the component, kept
// apart so that it stays readable. They run on it: `this` is the editor, with
// its session and its `sync`.
module.exports = {
  addShape(type) {
    const { width, height } = this.size;
    const shapeWidth = Math.max(Math.round(width * SHARE_OF_IMAGE.width), 1);
    const shapeHeight = Math.max(Math.round(height * SHARE_OF_IMAGE.height), 1);
    const add = type === 'ellipse' ? 'addEllipse' : 'addRectangle';
    this.selectedId = this.session[add]({
      x: Math.round((width - shapeWidth) / 2),
      y: Math.round((height - shapeHeight) / 2),
      width: shapeWidth,
      height: shapeHeight,
      // the accent colour of the company, which is what a brand shows first
      color: brandColors().accent || FIRST_COLOR,
    });
    this.sync();
  },

  // `id` is the shape the colour was meant for, as for a text
  setShapeStyle({ color }, id = this.selectedId) {
    if (this.layers.some((layer) => layer.id === id)) {
      this.session.setShapeColor(id, color);
      this.sync();
    }
  },
};
