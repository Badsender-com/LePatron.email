'use strict';

const { brandColors } = require('../../../image-editor/brand');

// A shape starts this size, in shares of the image, in the middle of it
const SHARE_OF_IMAGE = { width: 0.4, height: 0.25 };
const ARROW_SHARE_OF_HEIGHT = 0.15;
const ADDERS = {
  rectangle: 'addRectangle',
  ellipse: 'addEllipse',
  arrow: 'addArrow',
  star: 'addStar',
};
// when the company has no brand colour to give
const FIRST_COLOR = '#3b82f6';

// What the editor does with the shape tool: the methods of the component, kept
// apart so that it stays readable. They run on it: `this` is the editor, with
// its session and its `sync`.
module.exports = {
  addShape(type) {
    const { width, height } = this.size;
    let shapeWidth = Math.max(Math.round(width * SHARE_OF_IMAGE.width), 1);
    let shapeHeight = Math.max(
      Math.round(
        // an arrow is not as high as a rectangle
        height * (type === 'arrow' ? ARROW_SHARE_OF_HEIGHT : SHARE_OF_IMAGE.height)
      ),
      1
    );
    // a star starts as high as it is wide, which is how it is meant to look
    if (type === 'star') {
      shapeWidth = Math.max(Math.round(Math.min(width * 0.3, height * 0.5)), 1);
      shapeHeight = shapeWidth;
    }
    const add = ADDERS[type] || 'addRectangle';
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

  // How many points the star has; `id` is the star the number was meant for
  setStarPoints(count, id = this.selectedId) {
    if (this.layers.some((layer) => layer.id === id)) {
      this.session.setStarPoints(id, count);
      this.sync();
    }
  },
};
