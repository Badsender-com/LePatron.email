/**
 * @jest-environment jsdom
 */

'use strict';

// The texts and images of a composed block, edited in the email itself: the
// canvas renders the open block once, and what is typed in it goes to the
// composition without rendering it again.

jest.mock(
  'knockoutjs-reactor',
  () => {
    require('ko-reactor/dist/ko-reactor.min.js');
    return {};
  },
  { virtual: true }
);

const ko = require('knockout');
const createDOMPurify = require('dompurify');

window.DOMPurify = createDOMPurify(window);

require('../../../packages/editor/src/js/bindings/synthetic-block.js');
require('../../../packages/editor/src/js/bindings/blocks.js');
const {
  openPanel,
  closePanels,
  composition,
  text,
  button,
} = require('./composition-helpers.js');
const {
  generate,
} = require('../../../packages/shared/block-builder/generate.js');
const {
  parseState,
} = require('../../../packages/shared/block-builder/state.js');
const {
  elementsOfState,
} = require('../../../packages/shared/block-builder/composition.js');
const {
  toStored,
  composedTextOptions,
} = require('../../../packages/editor/src/js/ext/composition-panel/canvas-rich-text.js');
const {
  sourceOf,
} = require('../../../packages/editor/src/js/ext/composition-panel/canvas-image.js');
const tinymceConfig = require('../../../packages/editor/src/js/ext/utils/tinymce-config.js');

const IMAGES = 'https://app.test/api/images/';
const image = (id, src) => ({ id, type: 'image', src });
const settled = async (panel) => {
  await panel.$nextTick();
  await panel.$nextTick();
};
const element = (block, id) =>
  elementsOfState(parseState(block.builderState())).find(
    (each) => each.id === id
  );

let imageContext;

// The canvas's own rendering of the block, bound as in block-wysiwyg.tmpl.html.
async function openInCanvas(state) {
  const opened = openPanel(state);
  const { vm, panel, block } = opened;
  vm.metadata = { imagesUrl: { images: IMAGES } };
  await settled(panel);
  const host = document.createElement('div');
  host.innerHTML =
    '<div data-bind="withProperties: { templateMode: \'wysiwyg\' }">' +
    '<div data-bind="with: block"><div class="canvas" data-bind="lpSyntheticBlock: builderHtml"></div></div></div>';
  document.body.appendChild(host);
  vm.block = block;
  ko.applyBindings(vm, host);
  return { ...opened, canvas: host.querySelector('.canvas') };
}

const fakeTinyMce = () => {
  const created = [];
  window.tinymce = {
    get: () => null,
    init(options) {
      const listeners = {};
      const editor = {
        options,
        on: (names, fn) =>
          names.split(' ').forEach((name) => {
            listeners[name] = fn;
          }),
        fire: (name, event = {}) => listeners[name](event),
        getContent: () => options.target.innerHTML,
        setContent: jest.fn((html) => {
          options.target.innerHTML = html;
        }),
        remove: jest.fn(),
        nodeChanged() {},
      };
      options.setup(editor);
      editor.fire('init');
      created.push(editor);
    },
  };
  return created;
};

// The panel has a field for the text too, with an editor of its own.
const inTheCanvas = (editors) =>
  editors.find(({ options }) =>
    options.target.classList.contains('lp-canvas-slot')
  );

beforeEach(() => {
  imageContext = null;
  ko.bindingHandlers.wysiwygImg = {
    init(node, valueAccessor) {
      imageContext = valueAccessor();
      return { controlsDescendantBindings: true };
    },
  };
  ko.bindingHandlers.wysiwyg = { fullOptions: tinymceConfig };
});

afterEach(() => {
  closePanels();
  delete window.tinymce;
});

describe('a button’s label, typed on the button', () => {
  let editors;

  beforeEach(() => {
    jest.useFakeTimers();
    editors = fakeTinyMce();
  });
  afterEach(() => jest.useRealTimers());

  async function openLabel(state) {
    const opened = await openInCanvas(state);
    jest.advanceTimersByTime(200);
    const editor = inTheCanvas(editors);
    const write = async (html) => {
      editor.options.target.innerHTML = html;
      editor.fire('input');
      await settled(opened.panel);
    };
    return { ...opened, editor, label: editor.options.target, write };
  }

  it('is stored without rendering the block again, in one step', async () => {
    const { vm, block, canvas, label, write } = await openLabel(
      composition([[button('b', 'Voir')]])
    );
    expect(label.textContent).toBe('Voir');
    await write('Voir la');
    await write('Voir la collection');
    expect(element(block, 'b').label).toBe('Voir la collection');
    expect(canvas.contains(label)).toBe(true);
    expect(vm.undoCount()).toBe(1);
  });

  it('keeps its formatting, on one line and without a link', async () => {
    const { block, editor, write } = await openLabel(
      composition([[button('b', 'Voir')]])
    );
    await write(
      '<strong>Voir</strong><br><a href="https://x.test">ici</a> ' +
        '<span style="color:#cc0000;font-size:40px">vite</span>'
    );
    expect(element(block, 'b').label).toBe(
      '<strong>Voir</strong> ici <span style="color:#cc0000">vite</span>'
    );
    expect(block.builderHtml()).toContain('<strong>Voir</strong> ici');
    const enter = { keyCode: 13, preventDefault: jest.fn() };
    editor.fire('keydown', enter);
    expect(enter.preventDefault).toHaveBeenCalled();
  });

  // The slot is the link: a text editor writes nothing of its own in one.
  it('is edited in a node of its own', async () => {
    const { label } = await openLabel(composition([[button('b', 'Voir')]]));
    expect(label.tagName).toBe('SPAN');
    expect(label.parentNode.tagName).toBe('A');
  });

  it('shows what an undo or the panel changed', async () => {
    const { vm, panel, label, write } = await openLabel(
      composition([[button('b', 'Voir')]])
    );
    await write('Lire');
    vm.undo.execute();
    await settled(panel);
    await settled(panel);
    expect(label.textContent).toBe('Voir');
  });

  it('says what to type while it is blank, and never stores it', async () => {
    const { block, canvas } = await openLabel(composition([[button('b', '')]]));
    const label = canvas.querySelector('.lp-canvas-slot--blank');
    expect(label.getAttribute('data-placeholder')).toBe(
      'block-builder-starter-button'
    );
    expect(block.builderHtml()).toBe('');
  });

  it('leaves no trace of the canvas in what is stored', async () => {
    const { block, write } = await openLabel(
      composition([[button('b', 'Voir'), text('a', 'Un')]])
    );
    await write('Lire');
    expect(block.builderHtml()).toBe(
      generate(parseState(block.builderState()))
    );
    expect(block.builderHtml()).not.toMatch(/data-|contenteditable|lp-/);
  });

  it('has the toolbar of the texts, less the links and the sizes', () => {
    const { toolbar1, plugins } = composedTextOptions(tinymceConfig, true);
    expect(toolbar1).toContain('bold italic');
    expect(toolbar1).toContain('forecolor');
    expect(`${toolbar1} ${plugins[0]}`).not.toMatch(/link|fontsize|code/);
  });
});

describe('a text', () => {
  beforeEach(() => jest.useFakeTimers());
  afterEach(() => jest.useRealTimers());

  it('is written as it is typed, never put back under the cursor', async () => {
    const editors = fakeTinyMce();
    const { panel, block } = await openInCanvas(
      composition([[text('a', 'Un')]])
    );
    jest.advanceTimersByTime(200);
    const editor = inTheCanvas(editors);
    editor.setContent.mockClear();
    // A space just typed: put back without it, the caret would jump.
    editor.options.target.innerHTML = '<p>Les </p>';
    editor.fire('input');
    await settled(panel);
    expect(element(block, 'a').content).toBe('Les ');
    expect(editor.setContent).not.toHaveBeenCalled();
  });

  it('lets go of its editor when the block is rendered again', async () => {
    const editors = fakeTinyMce();
    const { panel } = await openInCanvas(composition([[text('a', 'Un')]]));
    jest.advanceTimersByTime(200);
    panel.applySetting(panel.elementById('a'), {
      key: 'align',
      value: 'right',
    });
    await settled(panel);
    expect(inTheCanvas(editors).remove).toHaveBeenCalled();
  });

  it('stores what the generator keeps, a lone paragraph as no paragraph', () => {
    expect(toStored('<p>Un</p>')).toBe('Un');
    expect(toStored('<p>Un</p><p>Deux</p>')).toContain('<p style="margin:0;">');
    expect(toStored('<p><br></p>')).toBe('');
    expect(toStored('<p onclick="x()">Un<script>x</script></p>')).toBe('Un');
    ['Les ', '<p>Un</p><p>Deux </p>', 'Un<br>Deux'].forEach((typed) => {
      expect(toStored(toStored(typed))).toBe(toStored(typed));
    });
  });

  it('has the toolbar of the other texts, less the code and the AI', () => {
    const options = composedTextOptions({
      ...tinymceConfig,
      toolbar1: `aiactions | ${tinymceConfig.toolbar1}`,
    });
    expect(options.toolbar1).toBe(tinymceConfig.toolbar1.replace(' code', ''));
    expect(JSON.stringify(options.style_formats)).not.toContain('Code');
    expect(options.plugins[0].split(' ')).not.toContain('code');
    expect(tinymceConfig.toolbar1).toContain('code');
  });
});

describe('an image', () => {
  it('takes a file of the gallery as an absolute address, in one step', async () => {
    const { vm, panel, block } = await openInCanvas(
      composition([[image('i', '')]])
    );
    imageContext._src({ name: 'photo.png', url: 'photo.png' });
    await settled(panel);
    expect(element(block, 'i').src).toBe(`${IMAGES}photo.png`);
    expect(block.builderHtml()).toContain(`src="${IMAGES}photo.png"`);
    expect(imageContext._src()).toBe(`${IMAGES}photo.png`);
    expect(vm.undoCount()).toBe(1);
    vm.undo.execute();
    await settled(panel);
    await settled(panel);
    expect(imageContext._src()).toBe('');
    expect(block.builderHtml()).toBe('');
  });

  it('refuses what the generator would not send', () => {
    expect(sourceOf('data:image/png;base64,AA', IMAGES)).toBeNull();
    expect(sourceOf({}, IMAGES)).toBeNull();
    expect(sourceOf('', IMAGES)).toBe('');
    expect(sourceOf('https://x.test/a.png', IMAGES)).toBe(
      'https://x.test/a.png'
    );
  });

  it('asks the browser for no token', async () => {
    const { canvas } = await openInCanvas(composition([[image('i', '')]]));
    expect(canvas.innerHTML).not.toContain('lp-slot');
  });

  it('is changed in the email, not from the panel', async () => {
    const { panel } = await openInCanvas(
      composition([[image('i', 'https://x.test/a.png')]])
    );
    expect(panel.$el.querySelector('.bb-settings__thumb')).not.toBeNull();
    expect(panel.$el.querySelector('.bb-settings__pick')).toBeNull();
  });
});

describe('« Contenu », beside a block edited in the email', () => {
  const FIELD = '.bb-settings__field--';
  const shows = (panel, key) => panel.$el.querySelector(FIELD + key) !== null;

  it('leaves the texts to the email, and keeps the links and the images', async () => {
    const { panel } = openPanel(
      composition([
        [
          text('a', 'Un'),
          button('b', 'Voir'),
          image('i', 'https://x.test/a.png'),
        ],
      ])
    );
    await settled(panel);
    expect(shows(panel, 'content')).toBe(false);
    expect(shows(panel, 'label')).toBe(false);
    ['href', 'src', 'alt'].forEach((key) => {
      expect(shows(panel, key)).toBe(true);
    });
  });

  it('offers no element to add when a block holds only texts', async () => {
    const { panel } = openPanel(composition([[text('a', 'Un')]]));
    await settled(panel);
    const empty = panel.$el.querySelector('.lp-comp__empty');
    expect(empty.textContent).toContain('composition-only-texts');
    expect(empty.querySelector('button')).toBeNull();
  });

  it('keeps the texts of an older block while one types in them', async () => {
    const state = composition([[button('b', 'Voir')]]);
    const { vm, panel, block } = openPanel(state, { html: '<p>older</p>' });
    await settled(panel);
    const field = panel.$el.querySelector(`${FIELD}label textarea`);
    field.value = 'Lire';
    field.dispatchEvent(new window.Event('input'));
    await settled(panel);
    expect(element(block, 'b').label).toBe('Lire');
    expect(panel.$el.querySelector(`${FIELD}label textarea`)).toBe(field);

    panel.openBlock(null);
    panel.openBlock(vm.content());
    await settled(panel);
    expect(shows(panel, 'label')).toBe(false);
  });
});
