'use strict';

var ko = require('knockout');
var $ = require('jquery');
var kojqui = require('knockout-jqueryui');
var console = require('console');

var { quietTooltip } = require('./tooltip-quiet.js');

// The options of one binding over the shared defaults, which it never changes.
// `quiet: true`: the elements already say what their tooltip shows, a screen
// reader should not hear it again (tooltip-quiet.js).
var extendValueAccessor = function (valueAccessor, obj) {
  return function () {
    var value = ko.utils.extend({}, valueAccessor() || {});
    var quiet = value.quiet;
    delete value.quiet;
    var result = ko.utils.extend(ko.utils.extend({}, obj), value);
    if (quiet) {
      result.open = function (event, ui) {
        var widget = $(event.target).data('ui-tooltip');
        quietTooltip(
          event.target,
          ui.tooltip.attr('id'),
          widget && widget.liveRegion && widget.liveRegion[0]
        );
      };
    }
    return result;
  };
};

var options = {
  show: {
    delay: 500,
  },
  track: true,
  items: '[title][title!=""][title!=" "]',
};

ko.bindingHandlers.tooltips = {
  init: function (element, valueAccessor, allBindingsAccessor, data, context) {
    if (
      typeof $.fn.tooltip !== 'undefined' &&
      typeof ko.bindingHandlers.tooltip !== 'undefined'
    ) {
      // position: { my: "left+15 top+15", at: "center+30 center+30" }
      // NOTE title with "" and " " is needed to avoid default tooltips in native file upload controls
      return ko.bindingHandlers.tooltip.init(
        element,
        extendValueAccessor(valueAccessor, options),
        allBindingsAccessor,
        data,
        context
      );
    }
  },
  update: function (
    element,
    valueAccessor,
    allBindingsAccessor,
    data,
    context
  ) {
    if (
      typeof $.fn.tooltip !== 'undefined' &&
      typeof ko.bindingHandlers.tooltip !== 'undefined'
    ) {
      return ko.bindingHandlers.tooltip.update(
        element,
        extendValueAccessor(valueAccessor, options),
        allBindingsAccessor,
        data,
        context
      );
    }
  },
};
