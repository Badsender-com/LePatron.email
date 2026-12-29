'use strict';

const ko = require('knockout');

// A composed image, with the tools of every other image of the email: upload,
// gallery, image editor, drop. They are Mosaico's own template (img-wysiwyg),
// which works on an observable of the image's source.

/**
 * The source to store, from what the tools give: an address, or a file of the
 * gallery, which may hold its name alone. The generator takes neither a bare
 * name nor a `data:` address, and an email needs a whole one.
 *
 * @param {string|{url: string, name: string}|null} given
 * @param {string} imagesUrl where the images of the gallery are served from
 * @returns {string|null} null when it is no source
 */
function sourceOf(given, imagesUrl) {
  const value =
    given && typeof given === 'object' ? given.url || given.name : given;
  if (!value) return given ? null : '';
  if (/^data:/i.test(value)) return null;
  return value.includes('/') ? value : `${imagesUrl}${value}`;
}

/**
 * As canvasRichText (canvas-rich-text.js), and:
 *
 * @param {Object} options.context the binding context of the block
 * @param {string} options.item what `vm.selectedItem` holds once it is clicked
 * @param {string} options.imagesUrl
 */
function canvasImage({ node, value, write, context, item, imagesUrl }) {
  const source = ko.observable(value);
  const host = document.createElement('div');
  host.className = 'lp-canvas-image';
  node.parentNode.replaceChild(host, node);

  ko.applyBindingsToNode(
    host,
    {
      wysiwygImg: {
        _editTemplate: 'img-wysiwyg',
        _template: 'composed-image',
        _src: ko.pureComputed({
          read: source,
          write(given) {
            const next = sourceOf(given, imagesUrl);
            if (next !== null) write(next);
          },
        }),
        _item: item,
        _data: context.$data,
        // The generator's own image, down to its style.
        _style: node.getAttribute('style'),
        _stylebind: { maxWidth: `${node.getAttribute('width')}px` },
        _width: undefined,
        _height: undefined,
        _align: undefined,
        _size: '',
        _method: undefined,
        _placeholdersrc: undefined,
      },
    },
    context
  );

  return { host, focus() {}, set: source, dispose() {} };
}

module.exports = { canvasImage, sourceOf };
