'use strict';

// The components the editor is made of, besides the layers panel's own: the dock
// of tools, and the options of each tool. Registered together, so that the editor
// lists what it uses in one place.
module.exports = {
  ShapeOptions: require('./shape-options'),
  StrokeOptions: require('./stroke-options'),
  ImageOptions: require('./image-options'),
  TransformOptions: require('./transform-options'),
  CropOptions: require('./crop-options'),
  CornersOptions: require('./corners-options'),
  BackgroundOptions: require('./background-options'),
  ShadowOptions: require('./shadow-options'),
  AdjustOptions: require('./adjust-options'),
  AngleControl: require('./angle-control'),
  GalleryPicker: require('./gallery-picker'),
  ToolDock: require('./dock'),
  LayersPanel: require('./layers-panel'),
  TextOptions: require('./text-options'),
};
