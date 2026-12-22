'use strict';
/* global global: false */
/* global XMLHttpRequest: false */

var url = require('url');
var console = require('console');
var ko = require('knockout');
var $ = require('jquery');

var templateLoader = require('./template-loader.js');

require('./ko-bindings.js');
var performanceAwareCaller = require('./timed-call.js').timedCall;

var addUndoStackExtensionMaker = require('./undomanager/undomain.js');
var colorPlugin = require('./ext/color.js');
var utilPlugin = require('./ext/util.js');
var inlinerPlugin = require('./ext/inliner.js');

var localStorageLoader = require('./ext/localstorage.js');
const espPlugin = require('./vue/espPlugin');
const { imageSourcesFor } = require('./ext/editor-image-sources.js');
const customizedBlockPlugin = require('./vue/customizedBlockPlugin');
const personalizedBlocksPlugin = require('./vue/personalizedBlocksPlugin.js');
const trackingParamsPlugin = require('./vue/trackingParamsPlugin');
const emailMetadataPlugin = require('./vue/emailMetadataPlugin');
const qualityDrawerPlugin = require('./vue/qualityDrawerPlugin');
// registers the `vueGalleryPanel` Knockout binding of the gallery panes
require('./vue/galleryPlugin');
const aiPanelPlugin = require('./vue/aiPanelPlugin');
const commentsPanelPlugin = require('./vue/commentsPanelPlugin');

if (typeof ko == 'undefined') throw 'Cannot find knockout.js library!';
if (typeof $ == 'undefined') throw 'Cannot find jquery library!';

if (process.env.MOSAICO) {
  function _canonicalize(url) {
    var div = global.document.createElement('div');
    div.innerHTML = '<a></a>';
    div.firstChild.href = url; // Ensures that the href is properly escaped
    div.innerHTML = div.innerHTML; // Run the current innerHTML back through the parser
    return div.firstChild.href;
  }

  function _appendUrlParameters(baseUrl, parameters) {
    var paramSeparator = baseUrl.indexOf('?') == -1 ? '?' : '&';
    var res = baseUrl;
    for (var param in parameters)
      if (parameters.hasOwnProperty(param)) {
        res +=
          paramSeparator + param + '=' + encodeURIComponent(parameters[param]);
        paramSeparator = '&';
      }
    return res;
  }

  var applyBindingOptions = function (options, ko) {
    console.clear();
    console.log({options});

    ko.bindingHandlers.wysiwygSrc.convertedUrl = function (
      src,
      method,
      width,
      height
    ) {
      var queryParamSeparator;
      var imgProcessorBackend = options.imgProcessorBackend
        ? options.imgProcessorBackend
        : './upload';
      var backEndMatch = imgProcessorBackend.match(/^(https?:\/\/[^\/]*\/).*$/);
      var srcMatch = src.match(/^(https?:\/\/[^\/]*\/).*$/);
      if (
        backEndMatch === null ||
        (srcMatch !== null && backEndMatch[1] == srcMatch[1])
      ) {
        queryParamSeparator =
          imgProcessorBackend.indexOf('?') == -1 ? '?' : '&';
        return _appendUrlParameters(imgProcessorBackend, {
          src: src,
          method: method,
          params: width + ',' + height,
        });
      } else {
        console.log(
          'Cannot apply backend image resizing to non-local resources ',
          src,
          method,
          width,
          height,
          backEndMatch,
          srcMatch
        );
        var params = { method: method, width: width };
        if (height !== null) params['height'] = height;
        return _appendUrlParameters(src, params);
      }
    };

    ko.bindingHandlers.wysiwygSrc.placeholderUrl = function (
      width,
      height,
      text
    ) {
      var imgProcessorBackend = options.imgProcessorBackend
        ? options.imgProcessorBackend
        : './upload';
      return _appendUrlParameters(imgProcessorBackend, {
        method: 'placeholder',
        params: width + ',' + height,
      });
    };

    // pushes custom tinymce configurations from options to the binding
    if (options && options.tinymceConfig)
      ko.bindingHandlers.wysiwyg.standardOptions = options.tinymceConfig;
    if (options && options.tinymceConfigFull)
      ko.bindingHandlers.wysiwyg.fullOptions = options.tinymceConfigFull;
  };
}

var start = function (
  options,
  templateFile,
  templateMetadata,
  jsorjson,
  customExtensions
) {
  templateLoader.fixPageEvents();

  var fileUploadMessagesExtension = function (vm) {
    var fileuploadConfig = {
      messages: {
        unknownError: vm.t('Unknown error'),
        uploadedBytes: vm.t('Uploaded bytes exceed file size'),
        maxNumberOfFiles: vm.t('Maximum number of files exceeded'),
        acceptFileTypes: vm.t('File type not allowed'),
        maxFileSize: vm.t('File is too large'),
        minFileSize: vm.t('File is too small'),
        post_max_size: vm.t(
          'The uploaded file exceeds the post_max_size directive in php.ini'
        ),
        max_file_size: vm.t('File is too big'),
        min_file_size: vm.t('File is too small'),
        accept_file_types: vm.t('Filetype not allowed'),
        max_number_of_files: vm.t('Maximum number of files exceeded'),
        max_width: vm.t('Image exceeds maximum width'),
        min_width: vm.t('Image requires a minimum width'),
        max_height: vm.t('Image exceeds maximum height'),
        min_height: vm.t('Image requires a minimum height'),
        abort: vm.t('File upload aborted'),
        image_resize: vm.t('Failed to resize image'),
        generic: vm.t('Unexpected upload error'),
        heavy_image: vm.t('upload-heavy-image'),
        rotate_left: vm.t('rotate-left'),
        rotate_right: vm.t('rotate-right'),
        vertical_mirror: vm.t('vertical-mirror'),
        horizontal_mirror: vm.t('horizontal-mirror'),
        reset_editor: vm.t('reset-editor'),
        input_width: vm.t('input-width'),
        input_height: vm.t('input-height'),
        editor_title: vm.t('editor-title'),
        editor_file_name: vm.t('editor-file-name'),
        editor_ratio_free: vm.t('editor-ratio-free'),
        editor_zoomin: vm.t('editor-zoomin'),
        editor_zoomout: vm.t('editor-zoomout'),
        editor_close: vm.t('editor-close'),
        editor_undo: vm.t('editor-undo'),
        editor_redo: vm.t('editor-redo'),
        editor_tools: vm.t('editor-tools'),
        editor_tool_transform: vm.t('editor-tool-transform'),
        editor_tool_text: vm.t('editor-tool-text'),
        editor_open_on_upload: vm.t('editor-open-on-upload'),
        editor_send_as_is: vm.t('editor-send-as-is'),
        editor_text_fit: vm.t('editor-text-fit'),
        editor_text_valign: vm.t('editor-text-valign'),
        editor_text_valign_top: vm.t('editor-text-valign-top'),
        editor_text_valign_middle: vm.t('editor-text-valign-middle'),
        editor_text_valign_bottom: vm.t('editor-text-valign-bottom'),
        editor_canvas: vm.t('editor-canvas'),
        editor_keys_hint: vm.t('editor-keys-hint'),
        editor_tool_adjust: vm.t('editor-tool-adjust'),
        editor_adjust_grayscale: vm.t('editor-adjust-grayscale'),
        editor_adjust_brightness: vm.t('editor-adjust-brightness'),
        editor_adjust_contrast: vm.t('editor-adjust-contrast'),
        editor_adjust_reset: vm.t('editor-adjust-reset'),
        editor_shadow_target: vm.t('editor-shadow-target'),
        editor_tool_shadow: vm.t('editor-tool-shadow'),
        editor_shadow_add: vm.t('editor-shadow-add'),
        editor_shadow_remove: vm.t('editor-shadow-remove'),
        editor_shadow_color: vm.t('editor-shadow-color'),
        editor_shadow_offsetX: vm.t('editor-shadow-offsetX'),
        editor_shadow_offsetY: vm.t('editor-shadow-offsetY'),
        editor_shadow_blur: vm.t('editor-shadow-blur'),
        editor_shadow_blur_short: vm.t('editor-shadow-blur-short'),
        editor_tool_background: vm.t('editor-tool-background'),
        editor_background_none: vm.t('editor-background-none'),
        editor_background_hint: vm.t('editor-background-hint'),
        editor_saved_as_png: vm.t('editor-saved-as-png'),
        editor_angle_base: vm.t('editor-angle-base'),
        editor_angle_layer: vm.t('editor-angle-layer'),
        editor_angle_reset: vm.t('editor-angle-reset'),
        editor_tool_corners: vm.t('editor-tool-corners'),
        editor_corners_base: vm.t('editor-corners-base'),
        editor_corners_radius: vm.t('editor-corners-radius'),
        editor_corners_link: vm.t('editor-corners-link'),
        editor_corner_topLeft: vm.t('editor-corner-topLeft'),
        editor_corner_topRight: vm.t('editor-corner-topRight'),
        editor_corner_bottomRight: vm.t('editor-corner-bottomRight'),
        editor_corner_bottomLeft: vm.t('editor-corner-bottomLeft'),
        editor_tool_shape: vm.t('editor-tool-shape'),
        editor_shape_rectangle: vm.t('editor-shape-rectangle'),
        editor_shape_ellipse: vm.t('editor-shape-ellipse'),
        editor_star_points: vm.t('editor-star-points'),
        editor_shape_arrow: vm.t('editor-shape-arrow'),
        editor_shape_star: vm.t('editor-shape-star'),
        editor_shape_color: vm.t('editor-shape-color'),
        editor_shape_hint: vm.t('editor-shape-hint'),
        editor_tool_image: vm.t('editor-tool-image'),
        editor_image_from_file: vm.t('editor-image-from-file'),
        editor_image_from_gallery: vm.t('editor-image-from-gallery'),
        editor_image_no_gallery: vm.t('editor-image-no-gallery'),
        editor_image_invalid: vm.t('editor-image-invalid'),
        editor_image_layer: vm.t('editor-image-layer'),
        editor_gallery_title: vm.t('editor-gallery-title'),
        editor_gallery_mailing: vm.t('editor-gallery-mailing'),
        editor_gallery_template: vm.t('editor-gallery-template'),
        editor_gallery_loading: vm.t('editor-gallery-loading'),
        editor_gallery_empty: vm.t('editor-gallery-empty'),
        editor_gallery_failed: vm.t('editor-gallery-failed'),
        editor_gallery_read_failed: vm.t('editor-gallery-read-failed'),
        editor_layers: vm.t('editor-layers'),
        editor_layer_hide: vm.t('editor-layer-hide'),
        editor_layer_show: vm.t('editor-layer-show'),
        editor_layer_forward: vm.t('editor-layer-forward'),
        editor_layer_backward: vm.t('editor-layer-backward'),
        editor_layer_remove: vm.t('editor-layer-remove'),
        editor_more_options: vm.t('editor-more-options'),
        editor_stroke: vm.t('editor-stroke'),
        editor_stroke_color: vm.t('editor-stroke-color'),
        editor_stroke_width: vm.t('editor-stroke-width'),
        editor_text_line_height: vm.t('editor-text-line-height'),
        editor_text_letter_spacing: vm.t('editor-text-letter-spacing'),
        editor_text_underline: vm.t('editor-text-underline'),
        editor_text_words_hint: vm.t('editor-text-words-hint'),
        editor_align_image: vm.t('editor-align-image'),
        editor_align_selection: vm.t('editor-align-selection'),
        editor_align_left: vm.t('editor-align-left'),
        editor_align_center: vm.t('editor-align-center'),
        editor_align_right: vm.t('editor-align-right'),
        editor_align_top: vm.t('editor-align-top'),
        editor_align_middle: vm.t('editor-align-middle'),
        editor_align_bottom: vm.t('editor-align-bottom'),
        editor_distribute_horizontal: vm.t('editor-distribute-horizontal'),
        editor_distribute_vertical: vm.t('editor-distribute-vertical'),
        editor_layer_lock: vm.t('editor-layer-lock'),
        editor_layer_unlock: vm.t('editor-layer-unlock'),
        editor_layer_name: vm.t('editor-layer-name'),
        editor_layer_opacity: vm.t('editor-layer-opacity'),
        editor_layer_duplicate: vm.t('editor-layer-duplicate'),
        editor_text_default: vm.t('editor-text-default'),
        editor_text_empty: vm.t('editor-text-empty'),
        editor_text_add: vm.t('editor-text-add'),
        editor_text_words: vm.t('editor-text-words'),
        editor_text_font: vm.t('editor-text-font'),
        editor_font_group_sans: vm.t('editor-font-group-sans'),
        editor_font_group_serif: vm.t('editor-font-group-serif'),
        editor_font_group_handwriting: vm.t('editor-font-group-handwriting'),
        editor_font_group_display: vm.t('editor-font-group-display'),
        editor_text_size: vm.t('editor-text-size'),
        editor_text_color: vm.t('editor-text-color'),
        editor_text_bold: vm.t('editor-text-bold'),
        editor_text_italic: vm.t('editor-text-italic'),
        editor_text_align: vm.t('editor-text-align'),
        editor_text_align_left: vm.t('editor-text-align-left'),
        editor_text_align_center: vm.t('editor-text-align-center'),
        editor_text_align_right: vm.t('editor-text-align-right'),
        editor_text_hint: vm.t('editor-text-hint'),
        editor_tool_resize: vm.t('editor-tool-resize'),
        editor_tool_crop: vm.t('editor-tool-crop'),
        editor_crop_ratio: vm.t('editor-crop-ratio'),
        editor_crop_custom_ratio: vm.t('editor-crop-custom-ratio'),
        editor_crop_portrait: vm.t('editor-crop-portrait'),
        editor_crop_portrait_unavailable: vm.t(
          'editor-crop-portrait-unavailable'
        ),
        editor_crop_apply: vm.t('editor-crop-apply'),
        editor_crop_cancel: vm.t('editor-crop-cancel'),
        editor_keep_ratio: vm.t('editor-keep-ratio'),
        editor_resize_enlarging: vm.t('editor-resize-enlarging'),
        editor_resize_capped: vm.t('editor-resize-capped'),
        editor_discard_title: vm.t('editor-discard-title'),
        editor_discard: vm.t('editor-discard'),
        editor_keep: vm.t('editor-keep'),
        editor_background_color: vm.t('editor-background-color'),
        cancel: vm.t('cancel'),
        upload: vm.t('upload'),
      },
    };
    // fileUpload options.
    if (options && options.fileuploadConfig)
      fileuploadConfig = $.extend(
        true,
        fileuploadConfig,
        options.fileuploadConfig
      );

    // where the image editor takes other pictures from, besides the computer
    fileuploadConfig.imageSources = imageSourcesFor(vm);
    fileuploadConfig.onwarning = function (message, title) {
      vm.notifier.warning(message, title);
    };

    ko.bindingHandlers['fileupload'].extendOptions = fileuploadConfig;
  };

  var simpleTranslationPlugin = function (vm) {
    if (options && options.strings) {
      vm.t = function (key, objParam) {
        var res = options.strings[key];
        if (typeof res == 'undefined') {
          console.warn(
            'Missing translation string for',
            key,
            ': using default string'
          );
          res = key;
        }
        return vm.tt(res, objParam);
      };
    }
  };

  // simpleTranslationPlugin must be before the undoStack to translate undo/redo labels
  var extensions = [
    simpleTranslationPlugin,
    addUndoStackExtensionMaker(performanceAwareCaller),
    colorPlugin,
    utilPlugin,
    inlinerPlugin,
    espPlugin,
    customizedBlockPlugin,
    personalizedBlocksPlugin,
    trackingParamsPlugin,
    emailMetadataPlugin,
    qualityDrawerPlugin,
    aiPanelPlugin,
    commentsPanelPlugin,
  ];
  if (typeof customExtensions !== 'undefined')
    for (var k = 0; k < customExtensions.length; k++)
      extensions.push(customExtensions[k]);
  extensions.push(fileUploadMessagesExtension);

  var galleryUrl = options.fileuploadConfig
    ? options.fileuploadConfig.url
    : '/upload/';
  applyBindingOptions(options, ko);

  // TODO what about appending to another element?
  $("<!-- ko template: 'main' --><!-- /ko -->").appendTo(global.document.body);

  // templateFile may override the template path in templateMetadata
  if (
    typeof templateFile == 'undefined' &&
    typeof templateMetadata != 'undefined'
  ) {
    templateFile = templateMetadata.template;
  }
  // TODO canonicalize templateFile to absolute or relative depending on "relativeUrlsException" plugin

  templateLoader.load(
    performanceAwareCaller,
    templateFile,
    templateMetadata,
    jsorjson,
    extensions,
    galleryUrl
  );
};

if (process.env.MOSAICO) {
  var initFromLocalStorage = function (options, hash_key, customExtensions) {
    try {
      var lsData = localStorageLoader(hash_key, options.emailProcessorBackend);
      var extensions =
        typeof customExtensions !== 'undefined' ? customExtensions : [];
      extensions.push(lsData.extension);
      var template = _canonicalize(lsData.metadata.template);
      start(options, template, lsData.metadata, lsData.model, extensions);
    } catch (e) {
      console.error('TODO not found ', hash_key, e);
    }
  };

  var init = function (options, customExtensions) {
    var hash = global.location.hash
      ? global.location.href.split('#')[1]
      : undefined;

    // Loading from configured template or configured metadata
    if (options && (options.template || options.data)) {
      if (options.data) {
        var data =
          typeof data == 'string' ? JSON.parse(options.data) : options.data;
        start(
          options,
          undefined,
          data.metadata,
          data.content,
          customExtensions
        );
      } else {
        start(
          options,
          options.template,
          undefined,
          undefined,
          customExtensions
        );
      }
      // Loading from LocalStorage (if url hash has a 7chars key)
    } else if (hash && hash.length == 7) {
      initFromLocalStorage(options, hash, customExtensions);
      // Loading from template url as hash (if hash is not a valid localstorage key)
    } else if (hash) {
      start(
        options,
        _canonicalize(hash),
        undefined,
        undefined,
        customExtensions
      );
    } else {
      return false;
    }
    return true;
  };
}

if (process.env.BADSENDER) {
  //////
  // BADSENDER SPECIFIC
  //////

  // don't replace mosaico code for better merging

  // Keep an empty function for not breaking start function
  // Even if applyBindingOptions can be surcharged,
  // it's better to remove this not necessary piece of code
  var applyBindingOptions = $.noop;

  // FLOW:
  // => init
  // => start
  // in ./template-loader.js
  // => templateLoader: Ajax datas
  // => templateCompiler:
  //    -> Initialize viewmodel (./viewmodel.js)
  //    -> Add server datas
  //    -> apply plugins (server-storage, setEditorIcon + mosaico defined)

  var badsenderExt = require('./ext/badsender-extensions');
  var badsenderEventsHub = require('./badsender-events-hub');

  var init = function (opts, customExtensions) {
    console.info('BADSENDER – init');
    console.log(opts);
    var hasDatas = opts && opts.metadata && opts.data;
    // editor.jade script need a return value
    if (!hasDatas) return false;

    badsenderExt.extendViewModel(opts, customExtensions);
    badsenderExt.extendKnockout(opts);

    start(opts, void 0, opts.metadata, opts.data, customExtensions);

    // we need to DOM to be ready for that
    badsenderEventsHub.initEventHub();

    return true;
  };
}

module.exports = {
  isCompatible: templateLoader.isCompatible,
  init: init,
  start: start,
};
