/**
 * @jest-environment jsdom
 */
'use strict';

// Epic #1717 — ADR 0033. The editor's entry-point contract, second seam: what
// the upload widget hands to `OpenEditor` and what it gets back. The canvas
// module is replaced by a stub, since Jest runs in jsdom without a canvas
// implementation: how the image looks (shadows, corners, fonts) is checked in
// the running app, not here.
//
// Written before the new editor exists, hence skipped; each block names the
// ticket that turns it on. The module is required inside `beforeAll`.

const mockCanvas = {
  setZoom: jest.fn(),
  render: jest.fn(),
  measured: jest.fn(() => ({})),
  registerImage: jest.fn(),
  setResizeMode: jest.fn(),
  setTiltMode: jest.fn(),
  destroy: jest.fn(),
  toBlob: jest.fn(),
  editText: jest.fn(),
};

// A picture of the computer is read through an <img>, which jsdom never loads
jest.mock('../../../packages/editor/src/js/ext/editor-image-sources', () => ({
  imageSourcesFor: jest.fn(),
  loadImage: jest.fn(),
}));
const {
  loadImage,
} = require('../../../packages/editor/src/js/ext/editor-image-sources');

// `virtual`: the module does not exist until #1719 ships it
jest.mock(
  '../../../packages/editor/src/js/image-editor/canvas',
  () => ({ createCanvas: jest.fn(() => mockCanvas) }),
  { virtual: true }
);

const ENTRY = '../../../packages/editor/src/js/bindings/image-editor';

const MESSAGES = {
  editor_title: 'Retoucher l’image',
  upload: 'Enregistrer',
  cancel: 'Annuler',
  editor_zoomin: 'Zoom avant',
  editor_zoomout: 'Zoom arrière',
  editor_close: 'Fermer',
  editor_undo: 'Annuler la dernière action',
  editor_redo: 'Rétablir',
  editor_tools: 'Outils',
  editor_tool_transform: 'Transformer',
  editor_tool_text: 'Text',
  editor_open_on_upload: 'Open the editor on every image upload',
  editor_send_as_is: 'Upload without editing',
  editor_text_fit: 'Fit the box to the text',
  editor_text_valign: 'Vertical alignment',
  editor_text_valign_top: 'Top',
  editor_text_valign_middle: 'Middle',
  editor_text_valign_bottom: 'Bottom',
  editor_background_color: 'Background colour',
  editor_canvas: 'Image being edited',
  editor_keys_hint:
    'Arrow keys: move the layer or the crop selection, Shift for 10 px, Alt to resize. Delete: remove the layer. Ctrl+Z: undo.',
  editor_tool_adjust: 'Adjust',
  editor_adjust_grayscale: 'Black and white',
  editor_adjust_brightness: 'Brightness',
  editor_adjust_contrast: 'Contrast',
  editor_adjust_reset: 'Reset the adjustments',
  editor_shadow_target: 'Shadow of…',
  editor_tool_shadow: 'Shadow',
  editor_shadow_add: 'Add a shadow',
  editor_shadow_remove: 'Remove the shadow',
  editor_shadow_color: 'Shadow colour',
  editor_shadow_offsetX: 'Horizontal offset (px)',
  editor_shadow_offsetY: 'Vertical offset (px)',
  editor_shadow_blur: 'Blur (px)',
  editor_shadow_blur_short: 'Blur',
  editor_tool_background: 'Background',
  editor_background_none: 'No background',
  editor_background_hint:
    'Fills what is transparent: rounded corners, empty corners, a PNG image.',
  editor_saved_as_png: 'Saved as PNG to keep the transparency',
  editor_angle_base: 'Rotation of the image',
  editor_angle_layer: 'Rotation of the layer',
  editor_angle_reset: 'Reset to 0°',
  editor_tool_corners: 'Corners',
  editor_corners_base: 'Base image',
  editor_corners_radius: 'Radius (px)',
  editor_corners_link: 'Same radius for the four corners',
  editor_corner_topLeft: 'Top left corner',
  editor_corner_topRight: 'Top right corner',
  editor_corner_bottomRight: 'Bottom right corner',
  editor_corner_bottomLeft: 'Bottom left corner',
  editor_tool_shape: 'Shape',
  editor_file_name: 'File name',
  editor_shape_rectangle: 'Rectangle',
  editor_shape_ellipse: 'Ellipse',
  editor_star_points: 'Points',
  editor_shape_arrow: 'Arrow',
  editor_shape_star: 'Star',
  editor_shape_color: 'Shape colour',
  editor_shape_hint:
    'Add a rectangle or an ellipse, or click a shape on the image.',
  editor_tool_image: 'Image',
  editor_image_from_file: 'From your computer',
  editor_image_from_gallery: 'From the gallery',
  editor_image_no_gallery: 'The gallery is not available to your account',
  editor_image_invalid: 'This file is not a usable image (JPG, PNG or WebP).',
  editor_image_layer: 'Image',
  editor_gallery_title: 'Pick an image from the gallery',
  editor_gallery_mailing: 'Email gallery',
  editor_gallery_template: 'Template gallery',
  editor_gallery_loading: 'Loading the gallery…',
  editor_gallery_empty: 'No image in this gallery.',
  editor_gallery_failed: 'The gallery could not be loaded.',
  editor_gallery_read_failed: 'This image could not be read.',
  editor_layers: 'Layers',
  editor_layer_hide: 'Hide the layer',
  editor_layer_show: 'Show the layer',
  editor_layer_forward: 'Bring forward',
  editor_layer_backward: 'Send backward',
  editor_layer_remove: 'Delete the layer',
  editor_more_options: 'More options',
  editor_stroke: 'Outline',
  editor_stroke_color: 'Outline colour',
  editor_stroke_width: 'Outline width (0: none)',
  editor_text_line_height: 'Line height',
  editor_text_letter_spacing: 'Letter spacing',
  editor_text_underline: 'Underline',
  editor_text_words_hint: 'Enter: new line. Click elsewhere to apply.',
  editor_align_image: 'Align the layer to the image',
  editor_align_selection: 'Align the layers to each other',
  editor_align_left: 'Align left',
  editor_align_center: 'Centre horizontally',
  editor_align_right: 'Align right',
  editor_align_top: 'Align top',
  editor_align_middle: 'Centre vertically',
  editor_align_bottom: 'Align bottom',
  editor_distribute_horizontal: 'Distribute horizontally (3 layers or more)',
  editor_distribute_vertical: 'Distribute vertically (3 layers or more)',
  editor_layer_lock: 'Lock the layer',
  editor_layer_unlock: 'Unlock the layer',
  editor_layer_name: 'Name',
  editor_layer_opacity: 'Opacity',
  editor_layer_duplicate: 'Duplicate',
  editor_text_default: 'Your text',
  editor_text_empty: '(empty text)',
  editor_text_add: 'Add a text',
  editor_text_words: 'Text',
  editor_text_font: 'Font',
  editor_font_group_sans: 'Sans serif',
  editor_font_group_serif: 'Serif',
  editor_font_group_handwriting: 'Handwriting',
  editor_font_group_display: 'Display',
  editor_text_size: 'Size',
  editor_text_color: 'Text colour',
  editor_text_bold: 'Bold',
  editor_text_italic: 'Italic',
  editor_text_align: 'Alignment',
  editor_text_align_left: 'Align left',
  editor_text_align_center: 'Align centre',
  editor_text_align_right: 'Align right',
  editor_text_hint: 'Add a text, or click a text on the image to edit it.',
  editor_tool_resize: 'Redimensionner',
  editor_tool_crop: 'Recadrer',
  editor_crop_ratio: 'Format',
  editor_crop_custom_ratio: 'Own ratio',
  editor_ratio_free: 'Libre',
  editor_crop_portrait: 'Portrait',
  editor_crop_portrait_unavailable: 'Pick a format first',
  editor_crop_apply: 'Appliquer',
  editor_crop_cancel: 'Annuler',
  input_width: 'Largeur',
  input_height: 'Hauteur',
  editor_keep_ratio: 'Conserver les proportions',
  editor_resize_enlarging:
    'Agrandir au-delà de la taille d’origine dégrade l’image',
  editor_resize_capped: 'Taille limitée à 4 000 px sur le plus grand côté',
  rotate_left: 'Pivoter à gauche',
  rotate_right: 'Pivoter à droite',
  horizontal_mirror: 'Miroir horizontal',
  vertical_mirror: 'Miroir vertical',
  reset_editor: 'Réinitialiser',
  editor_discard_title: 'Abandonner les modifications ?',
  editor_discard: 'Abandonner',
  editor_keep: 'Continuer à modifier',
};

const flush = () => new Promise((resolve) => setTimeout(resolve, 0));
const $ = (selector) => document.querySelector(selector);
const click = (selector) => $(selector).click();

// Vue renders on the next tick: what a click reveals is read after it
const press = async (selector) => {
  click(selector);
  await flush();
};
// what the canvas was last told to draw
const lastDrawn = () => mockCanvas.render.mock.calls.slice(-1)[0][0];
// a value typed in a field, and committed as the browser does on blur or Enter
const typeInto = async (selector, value) => {
  $(selector).value = value;
  $(selector).dispatchEvent(new Event('change', { bubbles: true }));
  await flush();
};
// a field the component follows as it is typed in, not when it is left
const typeLive = async (selector, value) => {
  $(selector).value = value;
  $(selector).dispatchEvent(new Event('input', { bubbles: true }));
  await flush();
};
const rotateRight = async () => {
  await press('[data-editor-tool="transform"]');
  await press('[data-editor-rotate-right]');
};

function pickedImage() {
  const image = document.createElement('img');
  image.src = 'data:image/jpeg;base64,AAAA';
  Object.defineProperty(image, 'naturalWidth', { value: 1200 });
  Object.defineProperty(image, 'naturalHeight', { value: 800 });
  return image;
}

function open(imageSources, { editingExisting = false } = {}) {
  const { OpenEditor } = require(ENTRY);
  const next = jest.fn();
  const abort = jest.fn();
  const data = { files: [{ name: 'photo (2).jpg', type: 'image/jpeg' }] };
  const file = { index: 0, name: 'photo (2).jpg', type: 'image/jpeg' };

  OpenEditor(
    next,
    abort,
    data,
    file,
    MESSAGES,
    null,
    pickedImage(),
    imageSources,
    { editingExisting }
  );
  return { next, abort, data };
}

// A test that leaves its editor open leaves the keyboard listener it put on the
// document too: emptying the body does not destroy the Vue instance. They are
// taken off after each test, or one test's Ctrl+Z would reach the editors of
// the tests before it.
let documentListeners = [];
let addListener;

beforeEach(() => {
  documentListeners = [];
  const add = document.addEventListener.bind(document);
  addListener = jest
    .spyOn(document, 'addEventListener')
    .mockImplementation((type, listener, options) => {
      documentListeners.push([type, listener, options]);
      return add(type, listener, options);
    });
  document.body.innerHTML = '';
  jest.clearAllMocks();
  mockCanvas.toBlob.mockResolvedValue(
    new Blob(['edited'], { type: 'image/jpeg' })
  );
});

afterEach(() => {
  addListener.mockRestore();
  documentListeners.forEach(([type, listener, options]) =>
    document.removeEventListener(type, listener, options)
  );
});

describe('image editor contract — save', () => {
  // Turned on by #1719 (open the new editor, zoom, save a numbered copy)
  it('replaces the file in the upload queue by the edited one, then continues', async () => {
    const { next, abort, data } = open();

    click('[data-editor-save]');
    await flush();

    const saved = data.files[0];
    expect(saved).toBeInstanceOf(File);
    expect(saved.name).toBe('photo (2).jpg');
    expect(saved.type).toBe('image/jpeg');
    expect(next).toHaveBeenCalledTimes(1);
    expect(abort).not.toHaveBeenCalled();
  });

  it('names the file after the image, as a field the user can change, and keeps the extension', async () => {
    const { data } = open();

    expect($('[data-editor-name]').value).toBe('photo (2)');
    expect($('[data-editor-extension]').textContent).toBe('.jpg');

    await typeLive('[data-editor-name]', 'bannière / été');
    click('[data-editor-save]');
    await flush();

    expect(data.files[0].name).toBe('bannière  été.jpg');
  });

  it('keeps the name the image had when the field is emptied', async () => {
    const { data } = open();

    await typeLive('[data-editor-name]', '   ');
    click('[data-editor-save]');
    await flush();

    expect(data.files[0].name).toBe('photo (2).jpg');
  });

  it('removes the editor from the page once it has saved', async () => {
    open();

    click('[data-editor-save]');
    await flush();

    expect($('[role="dialog"]')).toBeNull();
  });
});

describe('image editor contract — close', () => {
  // Turned on by #1719 (open the new editor, zoom, save a numbered copy)
  it('aborts at once, without asking anything, when nothing was changed', async () => {
    const { next, abort } = open();

    click('[data-editor-close]');
    await flush();

    expect(abort).toHaveBeenCalledTimes(1);
    expect(next).not.toHaveBeenCalled();
    expect($('[data-editor-discard]')).toBeNull();
  });

  it('leaves the file in the upload queue as it was received', async () => {
    const { data } = open();
    const received = data.files[0];

    click('[data-editor-close]');
    await flush();

    expect(data.files[0]).toBe(received);
  });
});

describe('image editor contract — close with changes', () => {
  // Turned on by #1720 (rotate and mirror, with undo and redo): until a tool
  // can change the image there is nothing to lose
  it('asks before closing once the image was changed', async () => {
    const { abort } = open();

    await rotateRight();
    await press('[data-editor-close]');

    expect($('[data-editor-discard]')).not.toBeNull();
    expect(abort).not.toHaveBeenCalled();
  });

  it('goes on editing when the user keeps the changes', async () => {
    const { abort } = open();

    await rotateRight();
    await press('[data-editor-close]');
    await press('[data-editor-keep]');

    expect($('[role="dialog"]')).not.toBeNull();
    expect($('[data-editor-discard]')).toBeNull();
    expect(abort).not.toHaveBeenCalled();
  });

  it('aborts when the user abandons the changes', async () => {
    const { abort, next } = open();

    await rotateRight();
    await press('[data-editor-close]');
    await press('[data-editor-discard]');

    expect(abort).toHaveBeenCalledTimes(1);
    expect(next).not.toHaveBeenCalled();
  });

  it('does not ask once every change is undone', async () => {
    const { abort } = open();

    await rotateRight();
    await press('[data-editor-undo]');
    await press('[data-editor-close]');

    expect(abort).toHaveBeenCalledTimes(1);
  });
});

describe('image editor contract — rotate, mirror and history', () => {
  // Turned on by #1720 (rotate and mirror, with undo and redo)
  it('draws the image as it was opened at first', () => {
    open();

    expect(lastDrawn()).toMatchObject({
      width: 1200,
      height: 800,
      rotation: 0,
      flipX: false,
      flipY: false,
    });
  });

  it('has nothing to undo or redo at first', () => {
    open();

    expect($('[data-editor-undo]').disabled).toBe(true);
    expect($('[data-editor-redo]').disabled).toBe(true);
    expect($('[data-editor-reset]').disabled).toBe(true);
  });

  it('turns the image to the right and to the left, and the canvas follows', async () => {
    open();
    await press('[data-editor-tool="transform"]');

    await press('[data-editor-rotate-right]');
    expect(lastDrawn()).toMatchObject({
      rotation: 90,
      width: 800,
      height: 1200,
    });

    await press('[data-editor-rotate-left]');
    await press('[data-editor-rotate-left]');
    expect(lastDrawn()).toMatchObject({
      rotation: 270,
      width: 800,
      height: 1200,
    });
  });

  it('mirrors the image horizontally and vertically', async () => {
    open();
    await press('[data-editor-tool="transform"]');

    await press('[data-editor-mirror-horizontal]');
    expect(lastDrawn()).toMatchObject({ flipX: true, flipY: false });

    await press('[data-editor-mirror-vertical]');
    expect(lastDrawn()).toMatchObject({ flipX: true, flipY: true });
  });

  it('undoes and redoes with the buttons', async () => {
    open();
    await rotateRight();
    expect($('[data-editor-undo]').disabled).toBe(false);

    await press('[data-editor-undo]');
    expect(lastDrawn()).toMatchObject({
      rotation: 0,
      width: 1200,
      height: 800,
    });
    expect($('[data-editor-undo]').disabled).toBe(true);
    expect($('[data-editor-redo]').disabled).toBe(false);

    await press('[data-editor-redo]');
    expect(lastDrawn()).toMatchObject({
      rotation: 90,
      width: 800,
      height: 1200,
    });
  });

  it('undoes with Ctrl+Z and redoes with Ctrl+Shift+Z', async () => {
    open();
    await rotateRight();

    document.dispatchEvent(
      new KeyboardEvent('keydown', { key: 'z', ctrlKey: true, bubbles: true })
    );
    await flush();
    expect(lastDrawn()).toMatchObject({ rotation: 0 });

    document.dispatchEvent(
      new KeyboardEvent('keydown', {
        key: 'Z',
        ctrlKey: true,
        shiftKey: true,
        bubbles: true,
      })
    );
    await flush();
    expect(lastDrawn()).toMatchObject({ rotation: 90 });
  });

  it('resets to the image as opened, and the reset can be undone', async () => {
    open();
    await rotateRight();

    await press('[data-editor-reset]');
    expect(lastDrawn()).toMatchObject({ rotation: 0, width: 1200 });

    await press('[data-editor-undo]');
    expect(lastDrawn()).toMatchObject({ rotation: 90, width: 800 });
  });

  it('saves the image as it is drawn: rotated, with the size it has now', async () => {
    const { data } = open();
    await rotateRight();

    await press('[data-editor-save]');

    expect(mockCanvas.toBlob).toHaveBeenCalledWith(
      expect.objectContaining({
        width: 800,
        height: 1200,
        rotation: 90,
        mimeType: 'image/jpeg',
      })
    );
    expect(data.files[0]).toBeInstanceOf(File);
  });

  it('stops listening to the keyboard once the editor is closed', async () => {
    open();
    await press('[data-editor-close]');
    mockCanvas.render.mockClear();

    document.dispatchEvent(
      new KeyboardEvent('keydown', { key: 'z', ctrlKey: true, bubbles: true })
    );
    await flush();

    expect(mockCanvas.render).not.toHaveBeenCalled();
  });
});

describe('image editor contract — text and layers', () => {
  // Turned on by #1724 (a text over the image, and the layers panel)
  const ADD = '[data-editor-text-add]';
  const WORDS = '[data-editor-text-words]';
  const names = () =>
    Array.from(
      document.querySelectorAll('[data-editor-layer-select]')
    ).map((row) => row.textContent.trim());
  const addText = async (words) => {
    await press(ADD);
    await typeInto(WORDS, words);
  };
  const openText = async () => {
    const opened = open();
    await press('[data-editor-tool="text"]');
    return opened;
  };

  it('offers to add a text, and shows no layers panel before there is one', async () => {
    await openText();

    expect($(ADD)).not.toBeNull();
    expect($('[data-editor-layers]')).toBeNull();
    expect($('[data-editor-text-hint]')).not.toBeNull();
  });

  it('adds a text as a layer, in the panel and on the canvas', async () => {
    await openText();

    await press(ADD);

    expect(names()).toEqual(['Your text']);
    expect(lastDrawn().layers).toHaveLength(1);
    expect(lastDrawn().layers[0]).toMatchObject({
      type: 'text',
      text: 'Your text',
    });
    expect($(WORDS).value).toBe('Your text');
  });

  it('adds a text in a box, half the width of the image, so that its alignment shows', async () => {
    await openText();

    await press(ADD);

    expect(lastDrawn().layers[0]).toMatchObject({
      width: 600,
      height: null,
      wrap: true,
      align: 'left',
    });
  });

  it('offers to take the room the words need, only while there is a box', async () => {
    await openText();
    await press(ADD);
    expect($('[data-editor-text-fit]')).not.toBeNull();

    await press('[data-editor-text-fit]');

    expect(lastDrawn().layers[0]).toMatchObject({ width: null, wrap: false });
    expect($('[data-editor-text-fit]')).toBeNull();
  });

  it('offers a vertical alignment only when the box has a height of its own', async () => {
    await openText();
    await press(ADD);
    expect($('[data-editor-text-valign]')).toBeNull();

    // the canvas gives the box a height, by the handle on its top or its bottom
    const {
      createCanvas,
    } = require('../../../packages/editor/src/js/image-editor/canvas');
    createCanvas.mock.calls
      .slice(-1)[0][0]
      .onLayerBox(lastDrawn().layers[0].id, {
        height: 200,
      });
    await flush();

    // one button for the three places: each click is the next one
    expect(
      $('[data-editor-text-valign]').getAttribute('data-editor-text-valign-is')
    ).toBe('top');
    await press('[data-editor-text-valign]');
    expect(lastDrawn().layers[0].verticalAlign).toBe('middle');
    await press('[data-editor-text-valign]');
    expect(lastDrawn().layers[0].verticalAlign).toBe('bottom');
    await press('[data-editor-text-valign]');
    expect(lastDrawn().layers[0].verticalAlign).toBe('top');
  });

  it('changes the words of the text', async () => {
    await openText();
    await press(ADD);

    await typeInto(WORDS, 'Soldes');

    expect(names()).toEqual(['Soldes']);
    expect(lastDrawn().layers[0].text).toBe('Soldes');
  });

  it('sets the size, the weight, the slant and the alignment', async () => {
    await openText();
    await press(ADD);

    await typeInto('[data-editor-text-size]', '72');
    await press('[data-editor-text-bold]');
    await press('[data-editor-text-italic]');
    await press('[data-editor-text-align="center"]');

    expect(lastDrawn().layers[0]).toMatchObject({
      fontSize: 72,
      bold: true,
      italic: true,
      align: 'center',
    });
    expect($('[data-editor-text-bold]').getAttribute('aria-pressed')).toBe(
      'true'
    );
  });

  it('offers the fonts by style, and sets the one chosen', async () => {
    await openText();
    await press(ADD);

    const groups = Array.from(
      document.querySelectorAll('[data-editor-text-font] optgroup')
    ).map((group) => group.label);
    expect(groups).toEqual(['Sans serif', 'Serif', 'Handwriting', 'Display']);
    expect($('[data-editor-text-font]').value).toBe('Arial');

    $('[data-editor-text-font]').value = 'Pacifico';
    $('[data-editor-text-font]').dispatchEvent(
      new Event('change', { bubbles: true })
    );
    await flush();

    expect(lastDrawn().layers[0].fontFamily).toBe('Pacifico');
  });

  it('puts the layer in front on top of the list, and reorders it', async () => {
    await openText();
    await addText('A');
    await addText('B');
    expect(names()).toEqual(['B', 'A']);

    // B is at the front already, so the one that can go forward is A
    await press('[data-editor-layer-forward]:not([disabled])');

    // back to front, what is drawn; front to back, what is listed
    expect(lastDrawn().layers.map((layer) => layer.text)).toEqual(['B', 'A']);
    expect(names()).toEqual(['A', 'B']);
  });

  it('hides a layer from the saved image and keeps it in the panel', async () => {
    await openText();
    await addText('A');

    await press('[data-editor-layer-visible]');

    expect(lastDrawn().layers[0].visible).toBe(false);
    expect(names()).toEqual(['A']);
    expect($('[data-editor-layer-visible]').getAttribute('aria-pressed')).toBe(
      'true'
    );
  });

  it('removes a layer, and the panel goes with the last one', async () => {
    await openText();
    await addText('A');

    await press('[data-editor-layer-remove]');

    expect(lastDrawn().layers).toEqual([]);
    expect($('[data-editor-layers]')).toBeNull();
  });

  it('names, locks, thins and copies the layer that is picked', async () => {
    await openText();
    await addText('A');

    await typeInto('[data-editor-layer-name]', 'Titre');
    expect(lastDrawn().layers[0].name).toBe('Titre');
    expect($('[data-editor-layer-select]').textContent).toContain('Titre');

    $('[data-editor-layer-opacity]').value = '40';
    $('[data-editor-layer-opacity]').dispatchEvent(
      new Event('change', { bubbles: true })
    );
    await flush();
    expect(lastDrawn().layers[0].opacity).toBe(0.4);

    await press('[data-editor-layer-locked]');
    expect(lastDrawn().layers[0].locked).toBe(true);
    expect($('[data-editor-layer-locked]').getAttribute('aria-pressed')).toBe(
      'true'
    );

    await press('[data-editor-layer-duplicate]');
    expect(lastDrawn().layers).toHaveLength(2);
    expect(lastDrawn().layers[1]).toMatchObject({
      name: 'Titre',
      locked: false,
    });
  });

  it('picks several layers with shift, lines them up, and spreads three evenly', async () => {
    await openText();
    await addText('A');
    await addText('B');
    await addText('C');
    const rows = () => document.querySelectorAll('[data-editor-layer-select]');
    const shiftClick = async (row) => {
      row.dispatchEvent(
        new MouseEvent('click', { bubbles: true, shiftKey: true })
      );
      await flush();
    };

    // the list shows the front first: C, B, A; C is picked after the last add
    await shiftClick(rows()[1]);
    await shiftClick(rows()[2]);
    expect(
      document.querySelectorAll('.image-editor__layer--selected')
    ).toHaveLength(3);
    expect(mockCanvas.render.mock.calls.slice(-1)[0][2]).toHaveLength(2);

    await press('[data-editor-align-edge="left"]');
    const xs = lastDrawn().layers.map((layer) => layer.x);
    expect(new Set(xs).size).toBe(1);

    expect($('[data-editor-distribute="horizontal"]').disabled).toBe(false);
  });

  it('takes a layer out of the picked ones with another shift click, and spreads none below three', async () => {
    await openText();
    await addText('A');
    await addText('B');
    const rows = () => document.querySelectorAll('[data-editor-layer-select]');

    rows()[1].dispatchEvent(
      new MouseEvent('click', { bubbles: true, shiftKey: true })
    );
    await flush();
    expect($('[data-editor-distribute="vertical"]').disabled).toBe(true);

    rows()[1].dispatchEvent(
      new MouseEvent('click', { bubbles: true, shiftKey: true })
    );
    await flush();
    expect(
      document.querySelectorAll('.image-editor__layer--selected')
    ).toHaveLength(1);
  });

  it('puts a layer alone at the middle of the image, from the same tools', async () => {
    await openText();
    await addText('A');

    await press('[data-editor-align-edge="center"]');
    await press('[data-editor-align-edge="middle"]');

    const layer = lastDrawn().layers[0];
    expect(layer.x + layer.width / 2).toBeCloseTo(600, 0);
  });

  it('edits the lines of a text in its bar, which has no outline', async () => {
    await openText();
    await addText('A');
    expect($('[data-editor-second-level]')).toBeNull();
    expect($('[data-editor-stroke]')).toBeNull();

    await typeInto('[data-editor-text-line-height]', '1.8');
    await typeInto('[data-editor-text-letter-spacing]', '3');
    await press('[data-editor-text-underline]');
    expect(lastDrawn().layers[0]).toMatchObject({
      lineHeight: 1.8,
      letterSpacing: 3,
      underline: true,
    });
  });

  it('keeps the lines of the words, which are typed in a field of several lines', async () => {
    await openText();
    await addText('A');

    expect($('[data-editor-text-words]').tagName).toBe('TEXTAREA');
    await typeInto('[data-editor-text-words]', 'Soldes\n-30 %');

    expect(lastDrawn().layers[0].text).toBe('Soldes\n-30 %');
  });

  it('types the words of a text on the canvas after a double click, and keeps what is typed', async () => {
    await openText();
    await addText('A');
    const {
      createCanvas,
    } = require('../../../packages/editor/src/js/image-editor/canvas');
    const id = lastDrawn().layers[0].id;

    createCanvas.mock.calls.slice(-1)[0][0].onEditText(id);
    await flush();

    expect(mockCanvas.editText).toHaveBeenCalledWith(id, expect.any(Function));
    const commit = mockCanvas.editText.mock.calls.slice(-1)[0][1];
    commit(id, 'Ligne 1\nLigne 2');
    await flush();

    expect(lastDrawn().layers[0].text).toBe('Ligne 1\nLigne 2');
  });

  it('drags a layer by its grip to another place of the list', async () => {
    await openText();
    await addText('A');
    await addText('B');
    await addText('C');
    const ids = lastDrawn().layers.map((layer) => layer.id);
    const rows = document.querySelectorAll('[data-editor-layer]');
    // the list shows the front first: C, B, A. C is dragged to the last row (A's)
    document.elementFromPoint = jest.fn(() => rows[2]);

    rows[0]
      .querySelector('[data-editor-layer-grip]')
      .dispatchEvent(
        new Event('pointerdown', { bubbles: true, cancelable: true })
      );
    document.dispatchEvent(
      new MouseEvent('pointermove', { clientX: 5, clientY: 5 })
    );
    document.dispatchEvent(new Event('pointerup'));
    await flush();

    expect(lastDrawn().layers.map((layer) => layer.id)).toEqual([
      ids[2],
      ids[0],
      ids[1],
    ]);
  });

  it('steps a number field by 10 with Shift and the arrows, within its limits', async () => {
    await openText();
    await addText('A');
    const size = $('[data-editor-text-size]');
    const key = (name) =>
      size.dispatchEvent(
        new KeyboardEvent('keydown', {
          key: name,
          shiftKey: true,
          bubbles: true,
          cancelable: true,
        })
      );

    size.value = '20';
    key('ArrowUp');
    await flush();
    expect(lastDrawn().layers[0].fontSize).toBe(30);

    key('ArrowDown');
    key('ArrowDown');
    await flush();
    expect(lastDrawn().layers[0].fontSize).toBe(10);
  });

  it('goes by 10 when the spinner of a number field is clicked with Shift', async () => {
    await openText();
    await addText('A');
    const size = $('[data-editor-text-size]');
    size.value = '20';

    // the pointer goes down on the field with Shift, the browser then steps by 1
    size.dispatchEvent(
      new MouseEvent('mousedown', { bubbles: true, shiftKey: true })
    );
    size.value = '21';
    size.dispatchEvent(new Event('input', { bubbles: true }));
    expect(size.value).toBe('30');

    size.value = '29';
    size.dispatchEvent(new Event('input', { bubbles: true }));
    expect(size.value).toBe('20');

    // Firefox calls the step of a spinner a replacement
    size.dispatchEvent(
      new MouseEvent('mousedown', { bubbles: true, shiftKey: true })
    );
    size.value = '21';
    size.dispatchEvent(
      new InputEvent('input', {
        bubbles: true,
        inputType: 'insertReplacementText',
      })
    );
    expect(size.value).toBe('30');

    // typing a digit is not a step
    size.dispatchEvent(
      new MouseEvent('mousedown', { bubbles: true, shiftKey: true })
    );
    size.value = '31';
    size.dispatchEvent(
      new InputEvent('input', { bubbles: true, inputType: 'insertText' })
    );
    expect(size.value).toBe('31');

    // without Shift it is one
    size.dispatchEvent(new MouseEvent('mousedown', { bubbles: true }));
    size.value = '21';
    size.dispatchEvent(new Event('input', { bubbles: true }));
    expect(size.value).toBe('21');
  });

  it('undoes what was done to a text, one step at a time', async () => {
    await openText();
    await addText('A');
    await press('[data-editor-text-bold]');

    await press('[data-editor-undo]');
    expect(lastDrawn().layers[0].bold).toBe(false);

    await press('[data-editor-undo]');
    expect(lastDrawn().layers[0].text).toBe('Your text');

    await press('[data-editor-undo]');
    expect(lastDrawn().layers).toEqual([]);
    expect($(WORDS)).toBeNull();
  });

  it('takes the selected layer away with the Delete key', async () => {
    await openText();
    await addText('A');

    document.dispatchEvent(
      new KeyboardEvent('keydown', { key: 'Delete', bubbles: true })
    );
    await flush();

    expect(lastDrawn().layers).toEqual([]);
  });

  it('opens the text tool when a layer is picked in the panel', async () => {
    await openText();
    await addText('A');
    await press('[data-editor-tool="text"]');
    expect($(ADD)).toBeNull();

    await press('[data-editor-layer-select]');

    expect($(WORDS).value).toBe('A');
  });

  it('is saved with its layers, and counts as a change', async () => {
    const { abort } = await openText();
    await addText('A');
    expect($('[data-editor-reset]').disabled).toBe(false);

    click('[data-editor-save]');
    await flush();

    expect(mockCanvas.toBlob).toHaveBeenCalledWith(
      expect.objectContaining({
        layers: [expect.objectContaining({ text: 'A' })],
      })
    );
    expect(abort).not.toHaveBeenCalled();
  });
});

describe('image editor contract — another picture over the image', () => {
  // Turned on by #1726 (an image from a file or from the gallery)
  const FROM_FILE = '[data-editor-image-from-file]';
  const FROM_GALLERY = '[data-editor-image-from-gallery]';
  const DIALOG = '[data-editor-gallery]';
  const picture = (width, height) => ({
    naturalWidth: width,
    naturalHeight: height,
  });
  const aGallery = (overrides = {}) => ({
    canPick: jest.fn(() => true),
    list: jest.fn(() =>
      Promise.resolve([
        {
          type: 'mailing',
          images: [
            { name: 'aaa.png', label: 'logo', thumbnailUrl: '/t/aaa.png' },
            { name: 'bbb.jpg', label: 'bbb.jpg', thumbnailUrl: '/t/bbb.jpg' },
          ],
        },
        { type: 'template', images: [] },
      ])
    ),
    read: jest.fn(() => Promise.resolve(picture(2400, 1200))),
    ...overrides,
  });
  const openImage = async (sources) => {
    const opened = open(sources);
    await press('[data-editor-tool="image"]');
    return opened;
  };
  const chooseFile = async (name = 'logo.png') => {
    const input = $('[data-editor-image-file]');
    const file = new File(['x'], name, { type: 'image/png' });
    Object.defineProperty(input, 'files', {
      value: [file],
      configurable: true,
    });
    input.dispatchEvent(new Event('change', { bubbles: true }));
    await flush();
    await flush();
  };
  const names = () =>
    Array.from(
      document.querySelectorAll('[data-editor-layer-select]')
    ).map((row) => row.textContent.trim());

  beforeEach(() => {
    loadImage.mockReset();
  });

  it('offers a file of the computer and the gallery', async () => {
    await openImage(aGallery());

    expect($(FROM_FILE)).not.toBeNull();
    expect($(FROM_GALLERY).disabled).toBe(false);
  });

  it('adds a picture from the computer as a layer, at its own size, in the middle', async () => {
    loadImage.mockResolvedValue(picture(400, 200));
    await openImage(aGallery());

    await chooseFile('logo.png');

    expect(lastDrawn().layers).toHaveLength(1);
    expect(lastDrawn().layers[0]).toMatchObject({
      type: 'image',
      label: 'logo.png',
      width: 400,
      height: 200,
      x: 400,
      y: 300,
    });
    expect(mockCanvas.registerImage).toHaveBeenCalledWith(
      lastDrawn().layers[0].source,
      expect.objectContaining({ naturalWidth: 400 })
    );
    expect(names()).toEqual(['logo.png']);
  });

  it('brings a picture larger than the image down to half of it, in proportion', async () => {
    loadImage.mockResolvedValue(picture(2400, 1200));
    await openImage(aGallery());

    await chooseFile();

    expect(lastDrawn().layers[0]).toMatchObject({ width: 600, height: 300 });
  });

  it('says so when the file is not a picture, and adds nothing', async () => {
    loadImage.mockRejectedValue(new Error('not an image'));
    await openImage(aGallery());

    await chooseFile('notes.txt');

    expect(lastDrawn().layers).toEqual([]);
    expect($('[data-editor-image-error]').textContent).toContain(
      'not a usable image'
    );
  });

  it('opens the gallery with what the user may pick, by gallery', async () => {
    await openImage(aGallery());

    await press(FROM_GALLERY);
    await flush();

    expect($(DIALOG)).not.toBeNull();
    const groups = Array.from(
      document.querySelectorAll('[data-editor-gallery-group]')
    ).map((group) => group.getAttribute('data-editor-gallery-group'));
    expect(groups).toEqual(['mailing', 'template']);
    expect(
      document.querySelectorAll('[data-editor-gallery-image]')
    ).toHaveLength(2);
    expect($('[data-editor-gallery-group="template"]').textContent).toContain(
      'No image in this gallery'
    );
  });

  it('adds the picture chosen in the gallery, read from where it is stored', async () => {
    const sources = aGallery();
    await openImage(sources);
    await press(FROM_GALLERY);
    await flush();

    await press('[data-editor-gallery-name="aaa.png"]');
    await flush();

    expect(sources.read).toHaveBeenCalledWith('aaa.png');
    expect($(DIALOG)).toBeNull();
    expect(lastDrawn().layers[0]).toMatchObject({
      type: 'image',
      source: 'gallery:aaa.png',
      label: 'logo',
    });
    expect(names()).toEqual(['logo']);
  });

  it('closes the gallery without adding anything, and leaves the editor open', async () => {
    const { abort } = await openImage(aGallery());
    await press(FROM_GALLERY);
    await flush();

    $(DIALOG).dispatchEvent(
      new KeyboardEvent('keydown', { key: 'Escape', bubbles: true })
    );
    await flush();

    expect($(DIALOG)).toBeNull();
    expect(abort).not.toHaveBeenCalled();
    expect(lastDrawn().layers).toEqual([]);
  });

  it('says so when the gallery does not load', async () => {
    await openImage(
      aGallery({ list: jest.fn(() => Promise.reject(new Error('down'))) })
    );
    jest.spyOn(console, 'error').mockImplementation(() => {});

    await press(FROM_GALLERY);
    await flush();

    expect($('[data-editor-gallery-failed]')).not.toBeNull();
    console.error.mockRestore();
  });

  it('says so when the picture chosen cannot be read', async () => {
    const sources = aGallery({
      read: jest.fn(() => Promise.reject(new Error('HTTP 403'))),
    });
    jest.spyOn(console, 'error').mockImplementation(() => {});
    await openImage(sources);
    await press(FROM_GALLERY);
    await flush();

    await press('[data-editor-gallery-name="aaa.png"]');
    await flush();

    expect(lastDrawn().layers).toEqual([]);
    expect($('[data-editor-image-error]').textContent).toContain(
      'could not be read'
    );
    console.error.mockRestore();
  });

  it('does not offer the gallery to a user who may not pick from it', async () => {
    await openImage(aGallery({ canPick: jest.fn(() => false) }));

    expect($(FROM_GALLERY).disabled).toBe(true);
    expect($(FROM_GALLERY).title).toContain('not available');
    expect($(FROM_FILE).disabled).toBe(false);
  });

  it('does not offer the gallery when the editor was given none', async () => {
    await openImage(undefined);

    expect($(FROM_GALLERY).disabled).toBe(true);
  });

  it('opens the image tool when a picture is picked in the panel', async () => {
    loadImage.mockResolvedValue(picture(400, 200));
    await openImage(aGallery());
    await chooseFile();
    await press('[data-editor-tool="text"]');
    expect($(FROM_FILE)).toBeNull();

    await press('[data-editor-layer-select]');

    expect($(FROM_FILE)).not.toBeNull();
  });

  it('shows a text tool without text options while a picture is selected', async () => {
    loadImage.mockResolvedValue(picture(400, 200));
    await openImage(aGallery());
    await chooseFile();

    await press('[data-editor-tool="text"]');

    expect($('[data-editor-text-add]')).not.toBeNull();
    expect($('[data-editor-text-words]')).toBeNull();
  });

  it('is saved with its pictures, which can be put in front of or behind a text', async () => {
    loadImage.mockResolvedValue(picture(400, 200));
    await openImage(aGallery());
    await chooseFile();
    await press('[data-editor-tool="text"]');
    await press('[data-editor-text-add]');
    expect(names()).toEqual(['Your text', 'logo.png']);

    // the picture is the second of the list: behind the text, and sent forward
    await press('[data-editor-layer-id="layer-1"] [data-editor-layer-forward]');
    expect(names()).toEqual(['logo.png', 'Your text']);

    click('[data-editor-save]');
    await flush();

    expect(mockCanvas.toBlob).toHaveBeenCalledWith(
      expect.objectContaining({
        layers: [
          expect.objectContaining({ type: 'text' }),
          expect.objectContaining({ type: 'image' }),
        ],
      })
    );
  });
});

describe('image editor contract — shapes', () => {
  // Turned on by #1727 (a rectangle or an ellipse)
  const RECTANGLE = '[data-editor-shape-add="rectangle"]';
  const ELLIPSE = '[data-editor-shape-add="ellipse"]';
  const names = () =>
    Array.from(
      document.querySelectorAll('[data-editor-layer-select]')
    ).map((row) => row.textContent.trim());
  const openShapes = async () => {
    const opened = open();
    await press('[data-editor-tool="shape"]');
    return opened;
  };

  it('offers a rectangle and an ellipse, and no colour before there is a shape', async () => {
    await openShapes();

    expect($(RECTANGLE)).not.toBeNull();
    expect($(ELLIPSE)).not.toBeNull();
    expect($('[data-editor-shape-color]')).toBeNull();
    expect($('[data-editor-shape-hint]')).not.toBeNull();
  });

  it('adds a rectangle as a layer with a colour, in the middle of the image', async () => {
    await openShapes();

    await press(RECTANGLE);

    expect(lastDrawn().layers).toHaveLength(1);
    expect(lastDrawn().layers[0]).toMatchObject({
      type: 'rectangle',
      width: 480,
      height: 200,
      x: 360,
      y: 300,
    });
    expect(lastDrawn().layers[0].color).toMatch(/^#[0-9a-f]{6}$/);
    expect(names()).toEqual(['Rectangle']);
    expect($('[data-editor-shape-color]')).not.toBeNull();
  });

  it('adds an ellipse as a layer', async () => {
    await openShapes();

    await press(ELLIPSE);

    expect(lastDrawn().layers[0]).toMatchObject({ type: 'ellipse' });
    expect(names()).toEqual(['Ellipse']);
  });

  it('can put a band behind a text, from the panel', async () => {
    await openShapes();
    await press('[data-editor-tool="text"]');
    await press('[data-editor-text-add]');
    await press('[data-editor-tool="shape"]');
    await press(RECTANGLE);
    expect(names()).toEqual(['Rectangle', 'Your text']);

    // the band is in front of the text: it goes backward, behind it
    await press('[data-editor-layer-backward]:not([disabled])');

    expect(names()).toEqual(['Your text', 'Rectangle']);
    expect(lastDrawn().layers.map((layer) => layer.type)).toEqual([
      'rectangle',
      'text',
    ]);
  });

  it('undoes adding a shape, and removes it from the panel', async () => {
    await openShapes();
    await press(RECTANGLE);

    await press('[data-editor-undo]');

    expect(lastDrawn().layers).toEqual([]);
    expect($('[data-editor-layers]')).toBeNull();
  });

  it('opens the shape tool when a shape is picked in the panel', async () => {
    await openShapes();
    await press(RECTANGLE);
    await press('[data-editor-tool="text"]');
    expect($(RECTANGLE)).toBeNull();

    await press('[data-editor-layer-select]');

    expect($(RECTANGLE)).not.toBeNull();
    expect($('[data-editor-shape-color]')).not.toBeNull();
  });

  it('is saved with its shapes', async () => {
    await openShapes();
    await press(ELLIPSE);

    click('[data-editor-save]');
    await flush();

    expect(mockCanvas.toBlob).toHaveBeenCalledWith(
      expect.objectContaining({
        layers: [expect.objectContaining({ type: 'ellipse' })],
      })
    );
  });
});

describe('image editor contract — corners', () => {
  // Turned on by #1728 (corners rounded to a value in pixels)
  const ALL = '[data-editor-corners-all]';
  const LINK = '[data-editor-corners-link]';
  const corner = (name) => `[data-editor-corner="${name}"]`;
  const same = (radius) => ({
    topLeft: radius,
    topRight: radius,
    bottomRight: radius,
    bottomLeft: radius,
  });
  const openCorners = async () => {
    const opened = open();
    await press('[data-editor-tool="corners"]');
    return opened;
  };

  it('starts with one field for the four corners, at nothing', async () => {
    await openCorners();

    expect($(ALL).value).toBe('0');
    expect($(corner('topLeft'))).toBeNull();
    expect($(LINK).getAttribute('aria-pressed')).toBe('true');
  });

  it('rounds the four corners of the base image with one value', async () => {
    await openCorners();

    await typeInto(ALL, '20');

    expect(lastDrawn().base.corners).toEqual(same(20));
  });

  it('caps the radius at half the shortest side, and shows the cap', async () => {
    await openCorners();

    await typeInto(ALL, '5000');

    expect(lastDrawn().base.corners).toEqual(same(400));
    expect($(ALL).value).toBe('400');
  });

  it('puts the field back when what was typed is not a radius', async () => {
    await openCorners();
    await typeInto(ALL, '20');

    await typeInto(ALL, 'big');

    expect($(ALL).value).toBe('20');
    expect(lastDrawn().base.corners).toEqual(same(20));
  });

  it('sets each corner apart once they are no longer linked', async () => {
    await openCorners();
    await typeInto(ALL, '20');

    await press(LINK);
    expect($(ALL)).toBeNull();
    expect($(corner('topLeft')).value).toBe('20');
    await typeInto(corner('bottomLeft'), '60');

    expect(lastDrawn().base.corners).toEqual({
      topLeft: 20,
      topRight: 20,
      bottomRight: 20,
      bottomLeft: 60,
    });
  });

  it('shows corners that are not the same apart from the start', async () => {
    await openCorners();
    await press(LINK);
    await typeInto(corner('topRight'), '30');
    await press('[data-editor-tool="text"]');

    await press('[data-editor-tool="corners"]');

    expect($(corner('topRight')).value).toBe('30');
    expect($(ALL)).toBeNull();
  });

  it('undoes a change of corners', async () => {
    await openCorners();
    await typeInto(ALL, '20');

    await press('[data-editor-undo]');

    expect(lastDrawn().base.corners).toEqual(same(0));
  });

  it('rounds a rectangle that is selected, and the base image on its own button', async () => {
    const { abort } = open();
    await press('[data-editor-tool="shape"]');
    await press('[data-editor-shape-add="rectangle"]');
    await press('[data-editor-tool="corners"]');
    expect($('[data-editor-corners-target="layer"]')).not.toBeNull();

    await typeInto(ALL, '15');
    expect(lastDrawn().layers[0].corners).toEqual(same(15));
    expect(lastDrawn().base.corners).toEqual(same(0));

    await press('[data-editor-corners-target="base"]');
    await typeInto(ALL, '25');

    expect(lastDrawn().base.corners).toEqual(same(25));
    expect(lastDrawn().layers[0].corners).toEqual(same(15));
    expect(abort).not.toHaveBeenCalled();
  });

  it('offers the base image alone when an ellipse or a text is selected', async () => {
    open();
    await press('[data-editor-tool="shape"]');
    await press('[data-editor-shape-add="ellipse"]');

    await press('[data-editor-tool="corners"]');

    expect($('[data-editor-corners-target]')).toBeNull();
    await typeInto(ALL, '10');
    expect(lastDrawn().base.corners).toEqual(same(10));
    expect(lastDrawn().layers[0].corners).toBeUndefined();
  });

  it('follows the layer that is picked in the panel while the tool stays open', async () => {
    open();
    await press('[data-editor-tool="shape"]');
    await press('[data-editor-shape-add="rectangle"]');
    await press('[data-editor-shape-add="rectangle"]');
    await press('[data-editor-tool="corners"]');

    await press('[data-editor-layer-select]');

    expect($(ALL)).not.toBeNull();
    expect($('[data-editor-corners-target="layer"]')).not.toBeNull();
  });

  it('is saved with its corners', async () => {
    await openCorners();
    await typeInto(ALL, '20');

    click('[data-editor-save]');
    await flush();

    expect(mockCanvas.toBlob).toHaveBeenCalledWith(
      expect.objectContaining({
        base: expect.objectContaining({ corners: same(20) }),
      })
    );
  });
});

describe('image editor contract — turning by hand', () => {
  // ADR 0033: any angle, for the base image from the transform tool, and for
  // every layer on its own
  const BASE_VALUE = '[data-editor-options] [data-editor-angle-value]';
  const BASE_RESET = '[data-editor-options] [data-editor-angle-reset]';
  const LAYER_VALUE = '.image-editor__layer-angle [data-editor-angle-value]';
  const LAYER_RESET = '.image-editor__layer-angle [data-editor-angle-reset]';
  it('offers the angle of the image with the transform tool, and only there', async () => {
    open();
    expect($(BASE_VALUE)).toBeNull();

    await press('[data-editor-tool="transform"]');

    expect($(BASE_VALUE).value).toBe('0');
    expect($(BASE_RESET).disabled).toBe(true);
  });

  it('turns the image to the angle typed, and grows the saved area', async () => {
    open();
    await press('[data-editor-tool="transform"]');

    await typeInto(BASE_VALUE, '30');

    expect(lastDrawn()).toMatchObject({ tilt: 30, width: 1439, height: 1293 });
    expect($(BASE_VALUE).value).toBe('30');
    expect($(BASE_RESET).disabled).toBe(false);
  });

  it('puts the field back when what was typed is not an angle', async () => {
    open();
    await press('[data-editor-tool="transform"]');
    await typeInto(BASE_VALUE, '30');

    await typeInto(BASE_VALUE, 'tilted');

    expect($(BASE_VALUE).value).toBe('30');
    expect(lastDrawn().tilt).toBe(30);
  });

  const tiltOptions = () => {
    const {
      createCanvas,
    } = require('../../../packages/editor/src/js/image-editor/canvas');
    return createCanvas.mock.calls.slice(-1)[0][0];
  };
  const lastTiltMode = () => mockCanvas.setTiltMode.mock.calls.slice(-1)[0][0];

  it('shows the handle that turns the image with the transform tool, and only there', async () => {
    open();
    expect(lastTiltMode()).toBe(false);

    await press('[data-editor-tool="transform"]');
    expect(lastTiltMode()).toBe(true);

    await press('[data-editor-tool="crop"]');
    expect(lastTiltMode()).toBe(false);
  });

  it('follows the handle as it is dragged, one angle after the other', async () => {
    open();
    await press('[data-editor-tool="transform"]');

    tiltOptions().onTilt(12);
    await flush();
    expect(lastDrawn()).toMatchObject({ tilt: 12 });
    tiltOptions().onTilt(30);
    await flush();

    expect(lastDrawn()).toMatchObject({ tilt: 30, width: 1439, height: 1293 });
    // the field says the angle as the handle goes
    expect($(BASE_VALUE).value).toBe('30');
  });

  it('makes the whole drag of the handle one step of the history', async () => {
    open();
    await press('[data-editor-tool="transform"]');

    tiltOptions().onTilt(5);
    tiltOptions().onTilt(12);
    tiltOptions().onTilt(20);
    tiltOptions().onTiltEnd(20);
    await flush();
    await press('[data-editor-undo]');

    expect(lastDrawn().tilt).toBe(0);
    expect($('[data-editor-undo]').disabled).toBe(true);
  });

  it('keeps an angle that is let go of at the one the handle ended on', async () => {
    open();
    await press('[data-editor-tool="transform"]');

    tiltOptions().onTilt(41.27);
    tiltOptions().onTiltEnd(41.27);
    await flush();

    expect(lastDrawn().tilt).toBe(41.3);
  });

  it('takes the angle off with the button, and undoes it', async () => {
    open();
    await press('[data-editor-tool="transform"]');
    await typeInto(BASE_VALUE, '30');

    await press(BASE_RESET);
    expect(lastDrawn()).toMatchObject({ tilt: 0, width: 1200, height: 800 });

    await press('[data-editor-undo]');
    expect(lastDrawn().tilt).toBe(30);
  });

  it('shows no angle for a layer until one is selected, then its own', async () => {
    open();
    await press('[data-editor-tool="text"]');
    expect($(LAYER_VALUE)).toBeNull();

    await press('[data-editor-text-add]');

    expect($(LAYER_VALUE).value).toBe('0');
    expect($(LAYER_RESET).disabled).toBe(true);
  });

  it('turns the selected layer to the angle typed, whatever the tool', async () => {
    open();
    await press('[data-editor-tool="shape"]');
    await press('[data-editor-shape-add="rectangle"]');

    await typeInto(LAYER_VALUE, '45');

    expect(lastDrawn().layers[0].rotation).toBe(45);
    expect($(LAYER_VALUE).value).toBe('45');
    expect($(LAYER_RESET).disabled).toBe(false);
  });

  it('writes the angle of a layer between 0 and 360, and takes it off', async () => {
    open();
    await press('[data-editor-tool="shape"]');
    await press('[data-editor-shape-add="ellipse"]');

    await typeInto(LAYER_VALUE, '-30');
    expect(lastDrawn().layers[0].rotation).toBe(330);

    await press(LAYER_RESET);
    expect(lastDrawn().layers[0].rotation).toBe(0);
  });

  it('turns one layer without touching the other', async () => {
    open();
    await press('[data-editor-tool="shape"]');
    await press('[data-editor-shape-add="rectangle"]');
    await press('[data-editor-shape-add="ellipse"]');

    await typeInto(LAYER_VALUE, '20');

    expect(lastDrawn().layers.map((layer) => layer.rotation)).toEqual([0, 20]);
  });

  it('is saved with its angles', async () => {
    open();
    await press('[data-editor-tool="transform"]');
    await typeInto(BASE_VALUE, '30');

    click('[data-editor-save]');
    await flush();

    expect(mockCanvas.toBlob).toHaveBeenCalledWith(
      expect.objectContaining({ tilt: 30, width: 1439, height: 1293 })
    );
  });
});

describe('image editor contract — the type of the saved copy', () => {
  // Turned on by #1729 (transparency makes the saved copy a PNG)
  const NOTICE = '[data-editor-png-notice]';

  it('says nothing, and keeps the JPEG, when the image needs no transparency', async () => {
    const { data } = open();
    await press('[data-editor-tool="transform"]');
    await press('[data-editor-rotate-right]');
    expect($(NOTICE)).toBeNull();

    click('[data-editor-save]');
    await flush();

    expect(data.files[0].type).toBe('image/jpeg');
    expect(data.files[0].name).toBe('photo (2).jpg');
  });

  it('tells why the copy will be a PNG as soon as the corners are rounded', async () => {
    open();
    await press('[data-editor-tool="corners"]');

    await typeInto('[data-editor-corners-all]', '20');

    expect($(NOTICE).textContent).toContain('PNG');
    expect($(NOTICE).textContent).toContain('transparency');
  });

  it('saves the copy as a PNG, with the label of one', async () => {
    const { data } = open();
    await press('[data-editor-tool="corners"]');
    await typeInto('[data-editor-corners-all]', '20');

    click('[data-editor-save]');
    await flush();

    expect(data.files[0].type).toBe('image/png');
    expect(data.files[0].name).toBe('photo (2).png');
    expect(mockCanvas.toBlob).toHaveBeenCalledWith(
      expect.objectContaining({
        mimeType: 'image/png',
        changedForTransparency: true,
      })
    );
  });

  it('takes the notice back when the corners are square again, or the step is undone', async () => {
    open();
    await press('[data-editor-tool="corners"]');
    await typeInto('[data-editor-corners-all]', '20');

    await press('[data-editor-undo]');
    expect($(NOTICE)).toBeNull();

    await press('[data-editor-redo]');
    expect($(NOTICE)).not.toBeNull();
    await typeInto('[data-editor-corners-all]', '0');
    expect($(NOTICE)).toBeNull();
  });

  it('tells it for an image turned by an angle that leaves empty corners', async () => {
    open();
    await press('[data-editor-tool="transform"]');

    await typeInto('[data-editor-options] [data-editor-angle-value]', '12');

    expect($(NOTICE)).not.toBeNull();
  });
});

describe('image editor contract — background', () => {
  // Turned on by #1731 (a background colour behind a transparent image)
  const NONE = '[data-editor-background-none]';
  const NOTICE = '[data-editor-png-notice]';
  const openBackground = async () => {
    const opened = open();
    await press('[data-editor-tool="background"]');
    return opened;
  };
  // the colour field's own colour input, which the picker falls back on
  const pick = async (color) => {
    const input = $('[data-editor-options] input[type="color"]');
    input.value = color;
    input.dispatchEvent(new Event('input', { bubbles: true }));
    input.dispatchEvent(new Event('change', { bubbles: true }));
    await new Promise((resolve) => setTimeout(resolve, 400));
  };

  it('offers a colour, and no way to take away what is not there', async () => {
    await openBackground();

    expect($('[data-editor-background-color]')).not.toBeNull();
    expect($(NONE).disabled).toBe(true);
    expect($('[data-editor-background-hint]')).not.toBeNull();
  });

  it('puts the colour chosen behind the image', async () => {
    await openBackground();

    await pick('#336699');

    expect(lastDrawn().background).toBe('#336699');
    expect($(NONE).disabled).toBe(false);
  });

  it('takes the background off, and undoes it', async () => {
    await openBackground();
    await pick('#336699');

    await press(NONE);
    expect(lastDrawn().background).toBeNull();

    await press('[data-editor-undo]');
    expect(lastDrawn().background).toBe('#336699');
  });

  it('keeps the copy a JPEG when the colour fills the rounded corners, and says nothing', async () => {
    const { data } = open();
    await press('[data-editor-tool="corners"]');
    await typeInto('[data-editor-corners-all]', '20');
    expect($(NOTICE)).not.toBeNull();

    await press('[data-editor-tool="background"]');
    await pick('#ffffff');
    expect($(NOTICE)).toBeNull();

    click('[data-editor-save]');
    await flush();

    expect(data.files[0].type).toBe('image/jpeg');
    expect(data.files[0].name).toBe('photo (2).jpg');
    expect(mockCanvas.toBlob).toHaveBeenCalledWith(
      expect.objectContaining({ background: '#ffffff' })
    );
  });
});

describe('image editor contract — shadow', () => {
  // Turned on by #1730 (a drop shadow on a layer or on the base image)
  const ADD = '[data-editor-shadow-add]';
  const REMOVE = '[data-editor-shadow-remove]';
  const field = (name) => `[data-editor-shadow-field="${name}"]`;
  const FIRST = { color: '#000000', offsetX: 4, offsetY: 4, blur: 8 };
  const openShadow = async () => {
    const opened = open();
    await press('[data-editor-tool="shadow"]');
    return opened;
  };

  it('offers to add a shadow to the base image, and no fields before there is one', async () => {
    await openShadow();

    expect($(ADD)).not.toBeNull();
    expect($(field('blur'))).toBeNull();
    expect($('[data-editor-shadow-target]')).toBeNull();
  });

  it('gives the base image a soft shadow, with its colour, offsets and blur to set', async () => {
    await openShadow();

    await press(ADD);

    expect(lastDrawn().base.shadow).toEqual(FIRST);
    expect($(field('offsetX')).value).toBe('4');
    expect($(field('offsetY')).value).toBe('4');
    expect($(field('blur')).value).toBe('8');
    expect($('[data-editor-shadow-color]')).not.toBeNull();
    expect($(ADD)).toBeNull();
  });

  it('follows the offsets and the blur typed', async () => {
    await openShadow();
    await press(ADD);

    await typeInto(field('offsetX'), '12');
    await typeInto(field('offsetY'), '-6');
    await typeInto(field('blur'), '20');

    expect(lastDrawn().base.shadow).toEqual({
      color: '#000000',
      offsetX: 12,
      offsetY: -6,
      blur: 20,
    });
  });

  it('puts the field back when what was typed is not a size, a blur under nothing included', async () => {
    await openShadow();
    await press(ADD);

    await typeInto(field('blur'), '-3');
    expect($(field('blur')).value).toBe('8');
    await typeInto(field('offsetX'), 'wide');

    expect($(field('offsetX')).value).toBe('4');
    expect(lastDrawn().base.shadow).toEqual(FIRST);
  });

  it('takes the shadow off, and undoes it', async () => {
    await openShadow();
    await press(ADD);

    await press(REMOVE);
    expect(lastDrawn().base.shadow).toBeNull();
    expect($(ADD)).not.toBeNull();

    await press('[data-editor-undo]');
    expect(lastDrawn().base.shadow).toEqual(FIRST);
  });

  it('shades the layer that is selected, and the base image on its own button', async () => {
    open();
    await press('[data-editor-tool="text"]');
    await press('[data-editor-text-add]');
    await press('[data-editor-tool="shadow"]');
    expect($('[data-editor-shadow-target]').value).toBe('layer');

    await press(ADD);
    expect(lastDrawn().layers[0].shadow).toEqual(FIRST);
    expect(lastDrawn().base.shadow).toBeNull();

    $('[data-editor-shadow-target]').value = 'base';
    $('[data-editor-shadow-target]').dispatchEvent(
      new Event('change', { bubbles: true })
    );
    await flush();
    await press(ADD);
    expect(lastDrawn().base.shadow).toEqual(FIRST);
  });

  it('offers a shadow to every kind of layer', async () => {
    open();
    await press('[data-editor-tool="shape"]');
    await press('[data-editor-shape-add="ellipse"]');
    await press('[data-editor-tool="shadow"]');

    await press(ADD);

    expect(lastDrawn().layers[0]).toMatchObject({
      type: 'ellipse',
      shadow: FIRST,
    });
  });

  it('follows the layer that is picked in the panel while the tool stays open', async () => {
    open();
    await press('[data-editor-tool="shape"]');
    await press('[data-editor-shape-add="rectangle"]');
    await press('[data-editor-shape-add="rectangle"]');
    await press('[data-editor-tool="shadow"]');

    await press('[data-editor-layer-select]');

    expect($(ADD)).not.toBeNull();
    expect($('[data-editor-shadow-target]').value).toBe('layer');
  });

  it('saves a PNG that is larger by the room the shadow of the base image takes, and says why', async () => {
    const { data } = open();
    await press('[data-editor-tool="shadow"]');
    await press(ADD);
    await typeInto(field('offsetX'), '10');
    await typeInto(field('offsetY'), '10');
    await typeInto(field('blur'), '20');
    expect($('[data-editor-png-notice]')).not.toBeNull();

    click('[data-editor-save]');
    await flush();

    expect(data.files[0].type).toBe('image/png');
    expect(mockCanvas.toBlob).toHaveBeenCalledWith(
      expect.objectContaining({
        width: 1240,
        height: 840,
        margin: { left: 10, top: 10, right: 30, bottom: 30 },
        frame: { width: 1200, height: 800 },
      })
    );
  });

  it('keeps the JPEG for the shadow of a layer, which stays inside the image', async () => {
    const { data } = open();
    await press('[data-editor-tool="text"]');
    await press('[data-editor-text-add]');
    await press('[data-editor-tool="shadow"]');
    await press(ADD);
    expect($('[data-editor-png-notice]')).toBeNull();

    click('[data-editor-save]');
    await flush();

    expect(data.files[0].type).toBe('image/jpeg');
  });
});

describe('image editor contract — adjustments', () => {
  // Turned on by #1732 (black and white, brightness and contrast)
  const GRAY = '[data-editor-adjust-grayscale]';
  const RESET = '[data-editor-adjust-reset]';
  const slider = (name) => `[data-editor-adjust="${name}"]`;
  const NONE = { grayscale: false, brightness: 0, contrast: 0 };
  const openAdjust = async () => {
    const opened = open();
    await press('[data-editor-tool="adjust"]');
    return opened;
  };
  const drag = async (name, value, end = false) => {
    $(slider(name)).value = String(value);
    $(slider(name)).dispatchEvent(
      new Event(end ? 'change' : 'input', { bubbles: true })
    );
    await flush();
  };

  it('offers black and white, brightness and contrast, and nothing else', async () => {
    await openAdjust();

    expect($(GRAY)).not.toBeNull();
    expect($(slider('brightness'))).not.toBeNull();
    expect($(slider('contrast'))).not.toBeNull();
    expect(
      document.querySelectorAll('[data-editor-options] input[type="range"]')
    ).toHaveLength(2);
    // blur, pixelation and inversion are gone
    ['blur', 'pixelate', 'invert'].forEach((name) => {
      expect($(`[data-editor-adjust="${name}"]`)).toBeNull();
    });
    expect($(RESET).disabled).toBe(true);
  });

  it('turns the image to black and white, and back', async () => {
    await openAdjust();

    await press(GRAY);
    expect(lastDrawn().adjustments.grayscale).toBe(true);
    expect($(GRAY).getAttribute('aria-pressed')).toBe('true');

    await press(GRAY);
    expect(lastDrawn().adjustments.grayscale).toBe(false);
  });

  it('follows the sliders as they are dragged, and shows the value with its sign', async () => {
    await openAdjust();

    await drag('brightness', 0.2);
    await drag('contrast', -30);

    expect(lastDrawn().adjustments).toMatchObject({
      brightness: 0.2,
      contrast: -30,
    });
    expect($('[data-editor-adjust-value="brightness"]').textContent).toBe(
      '+20'
    );
    expect($('[data-editor-adjust-value="contrast"]').textContent).toBe('-30');
  });

  it('makes a slider dragged through many values one step of the history', async () => {
    await openAdjust();

    await drag('brightness', 0.1);
    await drag('brightness', 0.2);
    await drag('brightness', 0.3);
    await drag('brightness', 0.3, true);
    await press('[data-editor-undo]');

    expect(lastDrawn().adjustments).toEqual(NONE);
    expect($('[data-editor-undo]').disabled).toBe(true);
  });

  it('resets the adjustments alone, and undoes the reset', async () => {
    await openAdjust();
    await press(GRAY);
    await drag('contrast', 40, true);

    await press(RESET);
    expect(lastDrawn().adjustments).toEqual(NONE);
    expect($(RESET).disabled).toBe(true);

    await press('[data-editor-undo]');
    expect(lastDrawn().adjustments).toEqual({
      grayscale: true,
      brightness: 0,
      contrast: 40,
    });
  });

  it('is saved with its adjustments, and a JPEG stays a JPEG', async () => {
    const { data } = await openAdjust();
    await press(GRAY);

    click('[data-editor-save]');
    await flush();

    expect(data.files[0].type).toBe('image/jpeg');
    expect(mockCanvas.toBlob).toHaveBeenCalledWith(
      expect.objectContaining({
        adjustments: { grayscale: true, brightness: 0, contrast: 0 },
      })
    );
  });
});

describe('image editor contract — opening on every upload', () => {
  const AS_IS = '[data-editor-send-as-is]';

  beforeEach(() => window.localStorage.clear());

  it('sends a picture that was just picked on as it is, without replacing it', async () => {
    const { next, abort, data } = open();
    const picked = data.files[0];

    click(AS_IS);
    await flush();

    expect(next).toHaveBeenCalledTimes(1);
    expect(abort).not.toHaveBeenCalled();
    expect(data.files[0]).toBe(picked);
    expect($('[role="dialog"]')).toBeNull();
  });

  it('offers no way to send a stored picture that is retouched on as it is: it makes a copy', () => {
    open(undefined, { editingExisting: true });

    expect($(AS_IS)).toBeNull();
  });
});

describe('image editor contract — the colours of the brand', () => {
  afterEach(() => {
    document.documentElement.style.removeProperty('--v-primary-base');
    document.documentElement.style.removeProperty('--v-accent-base');
  });

  it('adds a shape in the accent colour of the company, and a text in its main colour', async () => {
    document.documentElement.style.setProperty('--v-primary-base', '#093040');
    document.documentElement.style.setProperty('--v-accent-base', '#00acdc');
    open();

    await press('[data-editor-tool="shape"]');
    await press('[data-editor-shape-add="rectangle"]');
    await press('[data-editor-tool="text"]');
    await press('[data-editor-text-add]');

    expect(lastDrawn().layers[0].color).toBe('#00acdc');
    expect(lastDrawn().layers[1].color).toBe('#093040');
  });

  it('keeps its own colours when the company has none', async () => {
    open();

    await press('[data-editor-tool="shape"]');
    await press('[data-editor-shape-add="rectangle"]');
    await press('[data-editor-tool="text"]');
    await press('[data-editor-text-add]');

    expect(lastDrawn().layers[0].color).toBe('#3b82f6');
    expect(lastDrawn().layers[1].color).toBe('#000000');
  });
});

describe('image editor contract — resize', () => {
  // Turned on by #1721 (resize, with the ratio locked by default)
  const WIDTH = '[data-editor-resize-width]';
  const HEIGHT = '[data-editor-resize-height]';
  const LOCK = '[data-editor-ratio-lock]';
  const WARNING = '[data-editor-resize-warning]';
  const openResize = async () => {
    const opened = open();
    await press('[data-editor-tool="resize"]');
    return opened;
  };

  it('shows the size the image has, with the ratio locked', async () => {
    await openResize();

    expect($(WIDTH).value).toBe('1200');
    expect($(HEIGHT).value).toBe('800');
    expect($(LOCK).getAttribute('aria-pressed')).toBe('true');
  });

  it('follows a typed width on the canvas, and deduces the height', async () => {
    await openResize();

    await typeInto(WIDTH, '600');

    expect(lastDrawn()).toMatchObject({ width: 600, height: 400 });
    expect($(HEIGHT).value).toBe('400');
  });

  it('follows a typed height, and deduces the width', async () => {
    await openResize();

    await typeInto(HEIGHT, '200');

    expect(lastDrawn()).toMatchObject({ width: 300, height: 200 });
    expect($(WIDTH).value).toBe('300');
  });

  it('changes one side only once the ratio is unlocked', async () => {
    await openResize();

    await press(LOCK);
    expect($(LOCK).getAttribute('aria-pressed')).toBe('false');
    await typeInto(WIDTH, '600');

    expect(lastDrawn()).toMatchObject({ width: 600, height: 800 });
  });

  it('warns when enlarging past the original, and enlarges all the same', async () => {
    await openResize();

    await typeInto(WIDTH, '1800');

    expect($(WARNING).textContent).toContain(
      'Agrandir au-delà de la taille d’origine'
    );
    expect(lastDrawn()).toMatchObject({ width: 1800, height: 1200 });
  });

  it('says the size was cut to the ceiling', async () => {
    await openResize();

    await typeInto(WIDTH, '6000');

    expect($(WARNING).textContent).toContain('4 000 px');
    expect(lastDrawn()).toMatchObject({ width: 4000, height: 2667 });
    expect($(WIDTH).value).toBe('4000');
  });

  it('shows no warning at a size that needs none', async () => {
    await openResize();

    await typeInto(WIDTH, '600');

    expect($(WARNING)).toBeNull();
  });

  it('ignores a field left empty or typed with something else than a number', async () => {
    await openResize();

    await typeInto(WIDTH, '');
    await typeInto(HEIGHT, 'abc');

    expect(lastDrawn()).toMatchObject({ width: 1200, height: 800 });
    expect($('[data-editor-undo]').disabled).toBe(true);
    expect($(WIDTH).value).toBe('1200');
    expect($(HEIGHT).value).toBe('800');
  });

  it('undoes a resize, and the fields show the size back', async () => {
    await openResize();
    await typeInto(WIDTH, '600');

    await press('[data-editor-undo]');

    expect(lastDrawn()).toMatchObject({ width: 1200, height: 800 });
    expect($(WIDTH).value).toBe('1200');
    expect($(HEIGHT).value).toBe('800');
  });

  it('leaves Ctrl+Z to the field being typed in', async () => {
    await openResize();
    await typeInto(WIDTH, '600');

    $(WIDTH).dispatchEvent(
      new KeyboardEvent('keydown', { key: 'z', ctrlKey: true, bubbles: true })
    );
    await flush();

    expect(lastDrawn()).toMatchObject({ width: 600, height: 400 });
  });

  it('saves the image at the size that was set', async () => {
    const { data } = await openResize();
    await typeInto(WIDTH, '600');

    await press('[data-editor-save]');

    expect(mockCanvas.toBlob).toHaveBeenCalledWith(
      expect.objectContaining({ width: 600, height: 400 })
    );
    expect(data.files[0]).toBeInstanceOf(File);
  });

  // what the canvas does when a handle is dragged on it: it tells the editor,
  // as it goes and when the handle is let go
  const canvasOptions = () =>
    require('../../../packages/editor/src/js/image-editor/canvas').createCanvas.mock.calls.slice(
      -1
    )[0][0];
  const lastMode = () => mockCanvas.setResizeMode.mock.calls.slice(-1)[0][0];

  it('shows handles on the image while the resize tool is open', async () => {
    await openResize();

    expect(lastMode()).toEqual({ active: true, locked: true });
  });

  it('takes the handles away with another tool', async () => {
    await openResize();

    await press('[data-editor-tool="transform"]');

    expect(lastMode()).toMatchObject({ active: false });
  });

  it('has no handles at first, before any tool is chosen', () => {
    open();

    expect(lastMode()).toMatchObject({ active: false });
  });

  it('tells the handles when the ratio is unlocked', async () => {
    await openResize();

    await press(LOCK);

    expect(lastMode()).toEqual({ active: true, locked: false });
  });

  it('shows the size in the fields as a handle is dragged, without changing the image yet', async () => {
    await openResize();

    canvasOptions().onResize({ width: 700.4, height: 373.6 });
    await flush();

    expect($(WIDTH).value).toBe('700');
    expect($(HEIGHT).value).toBe('374');
    expect(lastDrawn()).toMatchObject({ width: 1200, height: 800 });
    expect($('[data-editor-undo]').disabled).toBe(true);
  });

  it('resizes once, when the handle is let go', async () => {
    await openResize();

    canvasOptions().onResize({ width: 700, height: 373 });
    canvasOptions().onResizeEnd({ width: 600, height: 400 });
    await flush();

    expect(lastDrawn()).toMatchObject({ width: 600, height: 400 });
    expect($(WIDTH).value).toBe('600');

    await press('[data-editor-undo]');
    expect(lastDrawn()).toMatchObject({ width: 1200, height: 800 });
    expect($('[data-editor-undo]').disabled).toBe(true);
  });

  it('keeps the ratio when the handle is let go with it locked: the width leads', async () => {
    await openResize();

    canvasOptions().onResizeEnd({ width: 600, height: 999 });
    await flush();

    expect(lastDrawn()).toMatchObject({ width: 600, height: 400 });
  });

  it('takes both sides from the handle once the ratio is unlocked', async () => {
    await openResize();
    await press(LOCK);

    canvasOptions().onResizeEnd({ width: 300, height: 500 });
    await flush();

    expect(lastDrawn()).toMatchObject({ width: 300, height: 500 });
  });

  it('cuts a handle dragged past the ceiling, and says so', async () => {
    await openResize();

    canvasOptions().onResizeEnd({ width: 6000, height: 4000 });
    await flush();

    expect(lastDrawn()).toMatchObject({ width: 4000, height: 2667 });
    expect($(WARNING).textContent).toContain('4 000 px');
  });

  it('asks before closing once the image was resized', async () => {
    await openResize();
    await typeInto(WIDTH, '600');

    await press('[data-editor-close]');

    expect($('[data-editor-discard]')).not.toBeNull();
  });
});

describe('image editor contract — crop', () => {
  // Turned on by #1722 (crop freely or to a preset ratio)
  const WIDTH = '[data-editor-crop-width]';
  const HEIGHT = '[data-editor-crop-height]';
  const ORIENTATION = '[data-editor-crop-orientation]';
  const APPLY = '[data-editor-crop-apply]';
  const CANCEL = '[data-editor-crop-cancel]';
  const ratio = (name) => `[data-editor-crop-ratio="${name}"]`;
  const openCrop = async () => {
    const opened = open();
    await press('[data-editor-tool="crop"]');
    return opened;
  };
  // what the canvas does when the selection is dragged: it tells the editor
  const dragTo = async (rect) => {
    const {
      createCanvas,
    } = require('../../../packages/editor/src/js/image-editor/canvas');
    createCanvas.mock.calls.slice(-1)[0][0].onCrop(rect);
    await flush();
  };

  it('crops to a ratio the user types, written 5:2, 5/2 or 5x2', async () => {
    await openCrop();

    await typeInto('[data-editor-crop-custom-ratio]', ' 2 x 1 ');
    expect(lastDrawn().crop).toMatchObject({
      ratio: '2:1',
      width: 1200,
      height: 600,
    });

    await typeInto('[data-editor-crop-custom-ratio]', '5/2');
    expect(lastDrawn().crop).toMatchObject({
      ratio: '5:2',
      width: 1200,
      height: 480,
    });
    expect($('[data-editor-crop-custom-ratio]').value).toBe('5:2');
  });

  it('keeps the ratio there is when what is typed is none', async () => {
    await openCrop();
    await press(ratio('4:3'));

    await typeInto('[data-editor-crop-custom-ratio]', 'wide');
    await typeInto('[data-editor-crop-custom-ratio]', '0:3');

    expect(lastDrawn().crop.ratio).toBe('4:3');
    expect($('[data-editor-crop-custom-ratio]').value).toBe('');
  });

  it('has the ratios of a banner among its buttons', async () => {
    await openCrop();
    await press(ratio('3:1'));

    expect(lastDrawn().crop).toMatchObject({
      ratio: '3:1',
      width: 1200,
      height: 400,
    });
  });

  it('starts with the whole image selected, free', async () => {
    await openCrop();

    expect(lastDrawn().crop).toMatchObject({
      ratio: 'free',
      x: 0,
      y: 0,
      width: 1200,
      height: 800,
    });
    expect($(WIDTH).value).toBe('1200');
    expect($(HEIGHT).value).toBe('800');
    expect($(ratio('free')).getAttribute('aria-pressed')).toBe('true');
  });

  it('offers free, 1:1, 4:3, 3:2, 16:9, 2:1 and 3:1', async () => {
    await openCrop();

    const offered = Array.from(
      document.querySelectorAll('[data-editor-crop-ratio]')
    ).map((button) => button.getAttribute('data-editor-crop-ratio'));
    expect(offered).toEqual([
      'free',
      '1:1',
      '4:3',
      '3:2',
      '16:9',
      '2:1',
      '3:1',
    ]);
  });

  it('selects the largest centred square for 1:1', async () => {
    await openCrop();

    await press(ratio('1:1'));

    expect(lastDrawn().crop).toMatchObject({
      ratio: '1:1',
      x: 200,
      y: 0,
      width: 800,
      height: 800,
    });
    expect($(WIDTH).value).toBe('800');
    expect($(ratio('1:1')).getAttribute('aria-pressed')).toBe('true');
    expect($(ratio('free')).getAttribute('aria-pressed')).toBe('false');
  });

  it('turns a ratio to portrait with the orientation switch', async () => {
    await openCrop();
    await press(ratio('16:9'));
    expect(lastDrawn().crop).toMatchObject({ width: 1200, height: 675 });

    await press(ORIENTATION);

    expect(lastDrawn().crop).toMatchObject({
      orientation: 'portrait',
      x: 375,
      width: 450,
      height: 800,
    });
    expect($(ORIENTATION).getAttribute('aria-pressed')).toBe('true');
  });

  it('keeps the orientation when the ratio is changed', async () => {
    await openCrop();
    await press(ratio('16:9'));
    await press(ORIENTATION);

    await press(ratio('4:3'));

    expect(lastDrawn().crop).toMatchObject({
      orientation: 'portrait',
      width: 600,
      height: 800,
    });
  });

  it('has no orientation to switch for a free crop or a square', async () => {
    await openCrop();
    expect($(ORIENTATION).disabled).toBe(true);

    await press(ratio('1:1'));
    expect($(ORIENTATION).disabled).toBe(true);

    await press(ratio('3:2'));
    expect($(ORIENTATION).disabled).toBe(false);
  });

  it('follows a typed width, and deduces the height when a ratio is kept', async () => {
    await openCrop();
    await press(ratio('16:9'));

    await typeInto(WIDTH, '640');

    expect(lastDrawn().crop).toMatchObject({ width: 640, height: 360 });
    expect($(HEIGHT).value).toBe('360');
  });

  it('crops to the exact size typed, free', async () => {
    await openCrop();

    await typeInto(WIDTH, '300');
    await typeInto(HEIGHT, '200');

    expect(lastDrawn().crop).toMatchObject({ width: 300, height: 200 });
  });

  it('puts a field back as it was when it is left with something else than a number', async () => {
    await openCrop();

    await typeInto(WIDTH, 'abc');
    await typeInto(HEIGHT, '');

    expect($(WIDTH).value).toBe('1200');
    expect($(HEIGHT).value).toBe('800');
  });

  it('follows the selection when it is dragged on the canvas', async () => {
    await openCrop();

    await dragTo({ x: 10, y: 20, width: 300, height: 200 });

    expect(lastDrawn().crop).toMatchObject({
      x: 10,
      y: 20,
      width: 300,
      height: 200,
    });
    expect($(WIDTH).value).toBe('300');
    expect($(HEIGHT).value).toBe('200');
  });

  it('applies the crop: the canvas draws the cropped image and the tool closes', async () => {
    await openCrop();
    await press(ratio('1:1'));

    await press(APPLY);

    expect(lastDrawn()).toMatchObject({ width: 800, height: 800, crop: null });
    expect($(APPLY)).toBeNull();
    expect($('[data-editor-undo]').disabled).toBe(false);
  });

  it('undoes an applied crop', async () => {
    await openCrop();
    await press(ratio('1:1'));
    await press(APPLY);

    await press('[data-editor-undo]');

    expect(lastDrawn()).toMatchObject({ width: 1200, height: 800 });
  });

  it('cancels: the image is as it was and there is nothing to undo', async () => {
    await openCrop();
    await press(ratio('1:1'));

    await press(CANCEL);

    expect(lastDrawn()).toMatchObject({ width: 1200, height: 800, crop: null });
    expect($(APPLY)).toBeNull();
    expect($('[data-editor-undo]').disabled).toBe(true);
  });

  it('saves the image as framed when it is saved with a crop pending', async () => {
    const { data } = await openCrop();
    await press(ratio('1:1'));

    await press('[data-editor-save]');

    expect(mockCanvas.toBlob).toHaveBeenCalledWith(
      expect.objectContaining({ width: 800, height: 800 })
    );
    expect(data.files[0]).toBeInstanceOf(File);
  });

  it('drops the selection when another tool is chosen', async () => {
    await openCrop();
    await press(ratio('1:1'));

    await press('[data-editor-tool="transform"]');

    expect(lastDrawn().crop).toBeNull();
    expect($(APPLY)).toBeNull();
  });

  it('closes the crop tool when an undo takes its selection away', async () => {
    open();
    await rotateRight();
    await press('[data-editor-tool="crop"]');
    expect($(APPLY)).not.toBeNull();

    await press('[data-editor-undo]');

    expect($(APPLY)).toBeNull();
    expect(lastDrawn()).toMatchObject({ rotation: 0, crop: null });
  });

  it('does not ask before closing with a selection that was not applied', async () => {
    const { abort } = await openCrop();
    await press(ratio('1:1'));

    await press('[data-editor-close]');

    expect(abort).toHaveBeenCalledTimes(1);
  });

  it('asks before closing once a crop was applied', async () => {
    await openCrop();
    await press(ratio('1:1'));
    await press(APPLY);

    await press('[data-editor-close]');

    expect($('[data-editor-discard]')).not.toBeNull();
  });
});

describe('image editor contract — zoom', () => {
  // Turned on by #1719 (open the new editor, zoom, save a numbered copy)
  const percent = () => parseInt($('[data-editor-zoom-value]').textContent, 10);

  it('opens at 100 %', () => {
    open();

    expect(percent()).toBe(100);
  });

  it('zooms in and out, and the canvas follows', async () => {
    open();

    // Vue renders on the next tick, so the page is read after it
    click('[data-editor-zoom-in]');
    await flush();
    expect(percent()).toBeGreaterThan(100);
    expect(mockCanvas.setZoom).toHaveBeenLastCalledWith(percent() / 100);

    click('[data-editor-zoom-out]');
    await flush();
    expect(percent()).toBe(100);
    expect(mockCanvas.setZoom).toHaveBeenLastCalledWith(1);
  });
});

describe('image editor contract — dialog', () => {
  // Turned on by #1733 (usable with a keyboard and a screen reader)
  const focusable = () =>
    Array.from(
      $('[role="dialog"]').querySelectorAll('button, input, select, [tabindex]')
    ).filter((element) => !element.disabled && element.tabIndex >= 0);

  it('is announced as a modal dialog with a name', () => {
    open();

    const dialog = $('[role="dialog"]');
    expect(dialog.getAttribute('aria-modal')).toBe('true');
    expect(dialog.getAttribute('aria-label') || dialog.textContent).toContain(
      'Retoucher l’image'
    );
  });

  it('gives every control an accessible name', () => {
    open();

    const unnamed = Array.from($('[role="dialog"]').querySelectorAll('button'))
      .filter(
        (button) =>
          !button.getAttribute('aria-label') && !button.textContent.trim()
      )
      .map((button) => button.outerHTML);

    expect(unnamed).toEqual([]);
  });

  it('keeps the focus inside: tabbing past the last control goes back to the first', () => {
    open();
    const controls = focusable();
    controls[controls.length - 1].focus();

    document.dispatchEvent(
      new KeyboardEvent('keydown', { key: 'Tab', bubbles: true })
    );

    expect(document.activeElement).toBe(controls[0]);
  });

  it('closes on Escape, as the close button does', async () => {
    const { abort } = open();

    document.dispatchEvent(
      new KeyboardEvent('keydown', { key: 'Escape', bubbles: true })
    );
    await flush();

    expect(abort).toHaveBeenCalledTimes(1);
  });

  it('gives the focus back to what opened it once closed', async () => {
    const opener = document.createElement('button');
    document.body.appendChild(opener);
    opener.focus();
    open();

    click('[data-editor-close]');
    await flush();

    expect(document.activeElement).toBe(opener);
  });

  const key = (name, options = {}) =>
    document.dispatchEvent(
      new KeyboardEvent('keydown', { key: name, bubbles: true, ...options })
    );

  it('puts the focus in the dialog when it opens, so that a screen reader reads it', () => {
    open();

    expect($('[role="dialog"]').contains(document.activeElement)).toBe(true);
  });

  it('goes from the first control back to the last with Shift+Tab', () => {
    open();
    const controls = focusable();
    controls[0].focus();

    key('Tab', { shiftKey: true });

    expect(document.activeElement).toBe(controls[controls.length - 1]);
  });

  it('brings a focus that left the dialog back into it', () => {
    open();
    const outside = document.createElement('button');
    document.body.appendChild(outside);
    outside.focus();

    key('Tab');

    expect($('[role="dialog"]').contains(document.activeElement)).toBe(true);
  });

  it('asks before leaving on Escape when something changed, and Escape then keeps editing', async () => {
    const { abort } = open();
    await press('[data-editor-tool="transform"]');
    await press('[data-editor-rotate-right]');

    key('Escape');
    await flush();
    expect($('[role="alertdialog"]')).not.toBeNull();
    expect(abort).not.toHaveBeenCalled();
    // the focus stays inside what asks
    expect($('[role="alertdialog"]').contains(document.activeElement)).toBe(
      true
    );

    key('Escape');
    await flush();
    expect($('[role="alertdialog"]')).toBeNull();
    expect(abort).not.toHaveBeenCalled();
  });

  it('keeps the focus inside the question that is asked, with Tab', async () => {
    open();
    await press('[data-editor-tool="transform"]');
    await press('[data-editor-rotate-right]');
    key('Escape');
    await flush();
    const asked = Array.from(
      $('[role="alertdialog"]').querySelectorAll('button')
    );
    asked[asked.length - 1].focus();

    key('Tab');

    expect(document.activeElement).toBe(asked[0]);
  });

  it('leaves what a field does with Escape to the dialog too, without closing twice', async () => {
    const { abort } = open();
    $('[data-editor-close]').focus();

    key('Escape');
    await flush();
    key('Escape');
    await flush();

    expect(abort).toHaveBeenCalledTimes(1);
  });

  // An accessible name: a label, an aria-label, a title, or its own text
  const nameOf = (element) => {
    if (element.getAttribute('aria-label'))
      return element.getAttribute('aria-label');
    if (element.getAttribute('aria-labelledby')) return 'labelled';
    if (
      element.closest('label') &&
      element.closest('label').textContent.trim()
    ) {
      return element.closest('label').textContent.trim();
    }
    if (element.getAttribute('title')) return element.getAttribute('title');
    if (element.tagName === 'BUTTON') return element.textContent.trim();
    return '';
  };
  const unnamedControls = () =>
    Array.from(
      $('[role="dialog"]').querySelectorAll(
        'button, input:not([type="hidden"]), select, textarea'
      )
    )
      .filter((element) => !element.hidden)
      // what a screen reader does not see needs no name
      .filter((element) => element.getAttribute('aria-hidden') !== 'true')
      .filter((element) => !nameOf(element))
      .map((element) => element.outerHTML.slice(0, 120));

  it('gives every control of every tool an accessible name, with a layer of each kind selected', async () => {
    open();
    // a layer of each kind, so that the options of each tool have what they show
    await press('[data-editor-tool="text"]');
    await press('[data-editor-text-add]');
    await press('[data-editor-tool="shape"]');
    await press('[data-editor-shape-add="rectangle"]');
    await press('[data-editor-shape-add="ellipse"]');
    await press('[data-editor-tool="shadow"]');
    await press('[data-editor-shadow-add]');
    await press('[data-editor-tool="corners"]');
    await press('[data-editor-corners-link]');

    const tools = Array.from(
      document.querySelectorAll('[data-editor-tool]')
    ).map((button) => button.getAttribute('data-editor-tool'));
    const unnamed = [];
    for (const tool of tools) {
      await press(`[data-editor-tool="${tool}"]`);
      unnamed.push(...unnamedControls());
    }

    expect(unnamed).toEqual([]);
    expect(tools).toEqual(
      expect.arrayContaining([
        'crop',
        'resize',
        'transform',
        'text',
        'image',
        'shape',
        'corners',
        'shadow',
        'adjust',
        'background',
      ])
    );
  });

  it('says what the image is, and what the arrow keys do, for those who cannot see it', () => {
    open();

    const canvas = $('.image-editor__canvas');
    expect(canvas.getAttribute('aria-label')).toBe('Image being edited');
    const hint = document.getElementById(
      canvas.getAttribute('aria-describedby')
    );
    expect(hint.textContent).toContain('Arrow');
    expect(canvas.tabIndex).toBe(0);
  });

  describe('with the keyboard on the canvas', () => {
    const arrow = (name, options = {}) => key(`Arrow${name}`, options);

    it('moves the selected layer by a pixel with an arrow, and by ten with Shift', async () => {
      open();
      await press('[data-editor-tool="shape"]');
      await press('[data-editor-shape-add="rectangle"]');
      const start = lastDrawn().layers[0];

      arrow('Right');
      arrow('Down');
      await flush();
      expect(lastDrawn().layers[0]).toMatchObject({
        x: start.x + 1,
        y: start.y + 1,
      });

      arrow('Left', { shiftKey: true });
      arrow('Up', { shiftKey: true });
      await flush();
      expect(lastDrawn().layers[0]).toMatchObject({
        x: start.x - 9,
        y: start.y - 9,
      });
    });

    it('makes a run of arrows one step of the history', async () => {
      open();
      await press('[data-editor-tool="shape"]');
      await press('[data-editor-shape-add="rectangle"]');

      arrow('Right');
      arrow('Right');
      arrow('Right');
      await flush();
      await press('[data-editor-undo]');

      // the shape is still there: one step undid the three nudges, not its adding
      expect(lastDrawn().layers).toHaveLength(1);
      expect(lastDrawn().layers[0].x).toBe(360);
    });

    it('resizes the selected shape with Alt and the arrows', async () => {
      open();
      await press('[data-editor-tool="shape"]');
      await press('[data-editor-shape-add="rectangle"]');
      const start = lastDrawn().layers[0];

      arrow('Right', { altKey: true });
      arrow('Down', { altKey: true, shiftKey: true });
      await flush();

      expect(lastDrawn().layers[0]).toMatchObject({
        width: start.width + 1,
        height: start.height + 10,
      });
    });

    it('moves the selection of a crop, which can go past the image but keeps a pixel of it', async () => {
      open();
      await press('[data-editor-tool="crop"]');
      await press('[data-editor-crop-ratio="1:1"]');
      const start = lastDrawn().crop;

      arrow('Left', { shiftKey: true });
      await flush();
      expect(lastDrawn().crop.x).toBe(start.x - 10);

      for (let i = 0; i < 120; i += 1) arrow('Left', { shiftKey: true });
      await flush();
      // all of the selection but its last column is past the left of the image
      expect(lastDrawn().crop.x).toBe(-(start.width - 1));
    });

    it('leaves the arrows to a field that is being typed in', async () => {
      open();
      await press('[data-editor-tool="shape"]');
      await press('[data-editor-shape-add="rectangle"]');
      await press('[data-editor-tool="transform"]');
      const before = lastDrawn().layers[0].x;
      const field = $('[data-editor-options] [data-editor-angle-value]');
      field.focus();

      field.dispatchEvent(
        new KeyboardEvent('keydown', { key: 'ArrowRight', bubbles: true })
      );
      await flush();

      expect(lastDrawn().layers[0].x).toBe(before);
    });

    it('does nothing with an arrow when there is nothing selected', async () => {
      open();
      mockCanvas.render.mockClear();

      arrow('Right');
      await flush();

      expect(mockCanvas.render).not.toHaveBeenCalled();
    });
  });
});

describe('image editor contract — what a review of the editor found', () => {
  const key = (name, options = {}) =>
    document.dispatchEvent(
      new KeyboardEvent('keydown', {
        key: name,
        bubbles: true,
        cancelable: true,
        ...options,
      })
    );
  const rows = () => document.querySelectorAll('[data-editor-layer-select]');
  const addRectangle = async () => {
    await press('[data-editor-tool="shape"]');
    await press('[data-editor-shape-add="rectangle"]');
  };
  const pickAlso = async (row) => {
    row.dispatchEvent(
      new MouseEvent('click', { bubbles: true, shiftKey: true })
    );
    await flush();
  };

  it('tells the canvas which tool is open before it draws, so the layers are in reach as soon as a tool is left', async () => {
    open();
    await press('[data-editor-tool="resize"]');
    await press('[data-editor-tool="text"]');

    const lastMode = mockCanvas.setResizeMode.mock.calls.slice(-1)[0][0];
    const told = mockCanvas.setResizeMode.mock.invocationCallOrder.slice(-1)[0];
    const drawn = mockCanvas.render.mock.invocationCallOrder.slice(-1)[0];
    expect(lastMode.active).toBe(false);
    expect(told).toBeLessThan(drawn);
  });

  it('takes the selected layer away with Backspace as with Delete', async () => {
    open();
    await addRectangle();

    key('Backspace');
    await flush();

    expect(lastDrawn().layers).toHaveLength(0);
  });

  it('gives several layers deleted together back with one undo', async () => {
    open();
    await addRectangle();
    await press('[data-editor-shape-add="rectangle"]');
    await pickAlso(rows()[1]);

    key('Delete');
    await flush();
    expect(lastDrawn().layers).toHaveLength(0);

    await press('[data-editor-undo]');
    expect(lastDrawn().layers).toHaveLength(2);
  });

  it('still moves the layer that is left when an undo takes another of the selection away', async () => {
    open();
    await addRectangle();
    await press('[data-editor-shape-add="rectangle"]');
    // the first one added is the second row: it becomes the one selected
    rows()[1].click();
    await flush();
    await pickAlso(rows()[0]);
    // the adding of the second rectangle is undone
    await press('[data-editor-undo]');
    const start = lastDrawn().layers[0].x;

    expect(() => key('ArrowRight')).not.toThrow();
    await flush();

    expect(lastDrawn().layers).toHaveLength(1);
    expect(lastDrawn().layers[0].x).toBe(start + 1);
  });

  it('steps a narrow field by ten of its own steps with Shift, not from one end to the other', async () => {
    open();
    await press('[data-editor-tool="text"]');
    await press('[data-editor-text-add]');
    const field = $('[data-editor-text-line-height]');
    field.value = '1.2';

    field.dispatchEvent(
      new KeyboardEvent('keydown', {
        key: 'ArrowUp',
        shiftKey: true,
        bubbles: true,
        cancelable: true,
      })
    );
    await flush();

    expect(lastDrawn().layers[0].lineHeight).toBe(2.2);
  });

  it('does not take a size under a pixel', async () => {
    open();
    await press('[data-editor-tool="resize"]');

    await typeInto('[data-editor-resize-width]', '0');

    expect(lastDrawn()).toMatchObject({ width: 1200, height: 800 });
    expect($('[data-editor-undo]').disabled).toBe(true);
  });
});
