/**
 * @jest-environment jsdom
 */
'use strict';

/**
 * Acceptance tests of the comment markers rail (ADR 0020), out of the comments
 * panel: it stays in Knockout, in the canvas, and the panel moves to Vue.
 *
 * Seam: `createCommentsRail(ko, options)`, a module of its own with a
 * `dispose`. It reads the counts per block and the comment target from the
 * comments' state, places a marker beside each block that has unresolved
 * comments, and frees its scroll listener when the editor goes.
 *
 * Turned on by P4 (the rail, extracted).
 */

const ko = require('knockout');

const SCROLLER_ID = 'main-wysiwyg-area';

function canvas(blocks) {
  document.body.innerHTML = `<div id="${SCROLLER_ID}">${blocks
    .map((id) => `<div class="editable" data-block-id="${id}"></div>`)
    .join('')}</div>`;
  blocks.forEach((id, index) => {
    const element = document.querySelector(`[data-block-id="${id}"]`);
    element.getBoundingClientRect = () => ({
      top: 100 + index * 200,
      height: 100,
    });
  });
  return document.getElementById(SCROLLER_ID);
}

function mount({
  counts = {},
  blocks = [],
  labelOf = (blockId) => `Bloc ${blockId}`,
  window: win,
} = {}) {
  // Loaded inside each test: the module does not exist before P4.
  const {
    createCommentsRail,
  } = require('../../../packages/editor/src/js/ext/comments/comments-rail.js');
  const scroller = canvas(blocks);
  const listen = jest.spyOn(scroller, 'addEventListener');
  const state = {
    counts: ko.observable(counts),
    target: ko.observable(null),
    openForBlock: jest.fn(),
  };
  const rail = createCommentsRail(ko, {
    counts: state.counts,
    target: state.target,
    openForBlock: state.openForBlock,
    labelOf,
    scroller: () => scroller,
    ...(win && { window: win }),
  });
  rail.update();
  mounted.push(rail);
  return { rail, state, scroller, listen };
}

const mounted = [];
afterEach(() => {
  mounted.splice(0).forEach((rail) => rail.dispose());
  document.body.innerHTML = '';
});

describe('the comment markers rail (ADR 0020, P4)', () => {
  it('shows a marker per block with unresolved comments, in the order of the email', () => {
    const { rail } = mount({
      blocks: ['b1', 'b2', 'b3'],
      counts: {
        b3: { count: 1, maxSeverity: 'info' },
        b1: { count: 2, maxSeverity: 'blocking' },
        b2: { count: 0, maxSeverity: 'info' },
      },
    });
    expect(
      rail.markers().map((m) => [m.blockId, m.count, m.maxSeverity])
    ).toEqual([
      ['b1', 2, 'blocking'],
      ['b3', 1, 'info'],
    ]);
  });

  // The comments on the whole email never come under a block key: the server
  // drops the group without a block, and the store counts them apart. When
  // only they remain, the counts per block are empty.
  it('hides when only comments on the whole email remain', () => {
    const { rail, state } = mount({
      blocks: ['b1'],
      counts: { b1: { count: 1, maxSeverity: 'info' } },
    });
    expect(rail.visible()).toBe(true);
    state.counts({});
    expect(rail.markers()).toEqual([]);
    expect(rail.visible()).toBe(false);
  });

  it('leaves out the count of a block no longer in the email', () => {
    const { rail } = mount({
      blocks: ['b1'],
      counts: {
        b1: { count: 1, maxSeverity: 'info' },
        gone: { count: 2, maxSeverity: 'blocking' },
      },
    });
    expect(rail.markers().map((m) => m.blockId)).toEqual(['b1']);
  });

  it('marks active the marker of the comment target, not of the filter', () => {
    const { rail, state } = mount({
      blocks: ['b1', 'b2'],
      counts: { b1: { count: 1 }, b2: { count: 1 } },
    });
    state.target('b2');
    expect(rail.markers().map((m) => [m.blockId, m.active])).toEqual([
      ['b1', false],
      ['b2', true],
    ]);
  });

  it('opens the comments on the block of a marker', () => {
    const { rail, state } = mount({
      blocks: ['b1'],
      counts: { b1: { count: 1 } },
    });
    rail.open(rail.markers()[0]);
    expect(state.openForBlock).toHaveBeenCalledWith('b1');
  });

  it('follows the counts as they change', () => {
    const { rail, state } = mount({
      blocks: ['b1', 'b2'],
      counts: { b1: { count: 1 } },
    });
    state.counts({
      b1: { count: 1 },
      b2: { count: 4, maxSeverity: 'important' },
    });
    expect(rail.markers().map((m) => m.blockId)).toEqual(['b1', 'b2']);
  });

  it('stops listening to the canvas scroll once disposed', () => {
    const { rail, scroller, listen } = mount({
      blocks: ['b1'],
      counts: { b1: { count: 1 } },
    });
    const [, onScroll] = listen.mock.calls.find(([type]) => type === 'scroll');
    const remove = jest.spyOn(scroller, 'removeEventListener');
    rail.dispose();
    expect(remove).toHaveBeenCalledWith('scroll', onScroll);
  });
});

describe('the comment markers rail in the editor (ADR 0020, P4)', () => {
  const $ = require('jquery');
  const commentsLoader = require('../../../packages/editor/src/js/ext/badsender-comments.js');
  const { fakeViewModel } = require('../quality/fake-view-model');

  const plugins = [];
  afterEach(() => {
    // The rail listens to the window: let go of it before the next test.
    plugins.splice(0).forEach((plugin) => plugin.dispose());
    jest.clearAllTimers();
    jest.useRealTimers();
    jest.restoreAllMocks();
  });

  function editor({ blocks = [{ id: 'b1', type: 'heroBlock' }] } = {}) {
    jest.useFakeTimers();
    jest.spyOn($, 'ajax').mockImplementation(() => $.Deferred().promise());
    const vm = fakeViewModel();
    // One content model for the whole test, so blocks can be added to it.
    const mainBlocks = ko.observable({
      blocks: ko.observableArray(blocks.map((b) => ko.observable(b))),
    });
    vm.content = () => ({ mainBlocks });
    vm.selectedBlock = ko.observable(null);
    vm.previewMode = ko.observable('desktop');
    const plugin = commentsLoader({ metadata: { id: 'm1', groupId: 'g1' } })(
      vm
    );
    plugins.push(plugin);
    return { vm, plugin, mainBlocks };
  }

  const comment = (id, blockId) => ({
    _id: id,
    blockId,
    severity: 'important',
    resolved: false,
    _parentComment: null,
  });

  async function load(vm, items) {
    $.ajax.mockImplementation((options) => {
      if (/\/comments$/.test(options.url)) options.success({ items });
      return $.Deferred().promise();
    });
    await vm.loadComments();
    vm.commentsRail.update();
  }

  it('marks active the block of a new comment, and names the block', async () => {
    const scroller = canvas(['b1']);
    const { vm } = editor();
    const comment = (id) => ({
      _id: id,
      blockId: 'b1',
      severity: 'important',
      resolved: false,
      _parentComment: null,
    });
    $.ajax.mockImplementation((options) => {
      if (/\/comments$/.test(options.url)) {
        options.success({ items: [comment('c1'), comment('c2')] });
      }
      return $.Deferred().promise();
    });
    await vm.loadComments();
    vm.commentsRail.update();
    // The target, not the filter (decision 7b).
    vm.selectedBlockForComments('b1');
    expect(vm.commentsRail.markers()[0].active).toBe(false);
    vm.commentsStore.setTarget('b1');
    expect(vm.commentsRail.markers()).toEqual([
      expect.objectContaining({ blockId: 'b1', count: 2, active: true }),
    ]);
    expect(vm.commentsRail.markers()[0].label).toBe(
      'Hero · comments-block-place'
    );
    expect(scroller.querySelector('[data-block-id="b1"]')).not.toBeNull();
  });

  it('lets go of the canvas when the editor goes', () => {
    const scroller = canvas(['b1']);
    const remove = jest.spyOn(scroller, 'removeEventListener');
    const { vm, plugin } = editor();
    vm.commentsRail.update();
    plugin.dispose();
    expect(remove).toHaveBeenCalledWith('scroll', expect.any(Function));
  });

  it('names a block as the comments panel does', async () => {
    canvas(['b1', 'b2', 'b3']);
    const { vm } = editor({
      blocks: [
        { id: 'b1', type: 'coverBlock' },
        { id: 'b2', type: 'contentBlock' },
        { id: 'b3', type: 'contentBlock' },
      ],
    });
    vm.t = (key, params = {}) => `bloc ${params.place}`;
    await load(vm, [comment('c1', 'b2'), comment('c2', 'b3')]);
    const labels = vm.commentsRail.markers().map((marker) => marker.label);
    expect(labels).toEqual(['Content · bloc 2', 'Content · bloc 3']);
    expect(labels).toEqual(['b2', 'b3'].map(vm.commentBlockLabel));
  });

  it('does not depend on the content: adding a block leaves the markers be', async () => {
    canvas(['b1']);
    const { vm, mainBlocks } = editor();
    await load(vm, [comment('c1', 'b1')]);
    const evaluated = jest.fn();
    const subscription = vm.commentsRail.markers.subscribe(evaluated);
    expect(vm.commentsRail.markers()).toHaveLength(1);
    mainBlocks().blocks.push(ko.observable({ id: 'b2', type: 'textBlock' }));
    expect(evaluated).not.toHaveBeenCalled();
    subscription.dispose();
  });

  // The rail is placed from the email shown, whose right edge the test moves.
  function withEmail(right) {
    const scroller = canvas(['b1']);
    const email = document.createElement('replacedbody');
    let emailRight = right;
    email.getBoundingClientRect = () => ({ right: emailRight });
    scroller.appendChild(email);
    scroller.getBoundingClientRect = () => ({ left: 0 });
    Object.defineProperty(scroller, 'clientWidth', { value: 2000 });
    return (next) => {
      emailRight = next;
    };
  }

  it('is placed again when a right panel opens', async () => {
    const moveEmail = withEmail(1100);
    const { vm } = editor();
    await load(vm, [comment('c1', 'b1')]);
    expect(vm.commentsRail.left()).toBe(1108);
    moveEmail(800);
    vm.rightPanel.open('comments');
    jest.advanceTimersByTime(249);
    expect(vm.commentsRail.left()).toBe(1108);
    jest.advanceTimersByTime(1);
    expect(vm.commentsRail.left()).toBe(808);
  });

  it('is placed again when the preview switches', async () => {
    const moveEmail = withEmail(1100);
    const { vm } = editor();
    await load(vm, [comment('c1', 'b1')]);
    moveEmail(700);
    vm.previewMode('mobile');
    jest.advanceTimersByTime(250);
    expect(vm.commentsRail.left()).toBe(708);
  });
});

describe('the comment markers rail, after the review (ADR 0020, P4)', () => {
  it('keeps its markers from a scroll to the next, so a focused one stays', () => {
    const { rail } = mount({ blocks: ['b1'], counts: { b1: { count: 1 } } });
    const first = rail.markers()[0];
    rail.update();
    expect(rail.markers()[0]).toBe(first);
  });

  it('finds a block by its attribute, whatever its id holds', () => {
    const odd = 'a"] , *';
    const { rail } = mount({ blocks: ['b1'], counts: { [odd]: { count: 1 } } });
    expect(() => rail.update()).not.toThrow();
    expect(rail.markers()).toEqual([]);
  });
});

describe('the place of the rail (ADR 0020, P4)', () => {
  function placed({ emailRight, canvasLeft, canvasWidth, panelRoom = 0 }) {
    const { rail, scroller } = mount({
      blocks: ['b1'],
      counts: { b1: { count: 1 } },
    });
    const email = document.createElement('replacedbody');
    email.getBoundingClientRect = () => ({ right: emailRight });
    scroller.appendChild(email);
    scroller.getBoundingClientRect = () => ({ left: canvasLeft });
    Object.defineProperty(scroller, 'clientWidth', { value: canvasWidth });
    scroller.style.paddingRight = `${panelRoom}px`;
    rail.update();
    return rail.left();
  }

  it('stays clear of an open panel, whose room the canvas keeps inside', () => {
    expect(
      placed({
        emailRight: 1100,
        canvasLeft: 400,
        canvasWidth: 1000,
        panelRoom: 448,
      })
    ).toBe(900);
  });

  it('moves again once the canvas has made room for a panel', () => {
    jest.useFakeTimers();
    const { rail, scroller } = mount({
      blocks: ['b1'],
      counts: { b1: { count: 1 } },
    });
    scroller.id = 'main-wysiwyg-area';
    document.body.appendChild(scroller);
    const measure = jest.spyOn(scroller, 'querySelectorAll');
    scroller.dispatchEvent(new Event('transitionend', { bubbles: true }));
    jest.runOnlyPendingTimers();
    expect(measure).toHaveBeenCalled();
    jest.useRealTimers();
    rail.dispose();
  });

  it('sits beside the email', () => {
    expect(
      placed({ emailRight: 1100, canvasLeft: 400, canvasWidth: 1000 })
    ).toBe(1108);
  });

  it('stays inside the canvas when the email reaches its edge', () => {
    expect(
      placed({ emailRight: 1390, canvasLeft: 400, canvasWidth: 1000 })
    ).toBe(1348);
  });

  it('lets go of the window too when disposed', () => {
    const remove = jest.spyOn(window, 'removeEventListener');
    const { rail } = mount({ blocks: ['b1'], counts: { b1: { count: 1 } } });
    rail.dispose();
    expect(remove).toHaveBeenCalledWith('resize', expect.any(Function));
    expect(remove).toHaveBeenCalledWith('transitionend', expect.any(Function));
    remove.mockRestore();
  });
});

describe('the rail follows the email (ADR 0020, P4, after the review)', () => {
  beforeEach(() => jest.useFakeTimers());
  afterEach(() => {
    jest.clearAllTimers();
    jest.useRealTimers();
  });

  // The blocks of the canvas inside the email, as the editor renders them.
  function emailCanvas(ids) {
    const scroller = canvas([]);
    const email = document.createElement('replacedbody');
    scroller.appendChild(email);
    ids.forEach((id) => email.appendChild(block(id)));
    return { scroller, email };
  }

  // A block whose place is read from its rank in the email.
  function block(id) {
    const element = document.createElement('div');
    element.className = 'editable';
    element.setAttribute('data-block-id', id);
    element.getBoundingClientRect = () => {
      const index = Array.from(element.parentNode.children).indexOf(element);
      return { top: 100 + index * 200, height: 100 };
    };
    return element;
  }

  function mountIn(ids, counts, options = {}) {
    const { scroller, email } = emailCanvas(ids);
    const {
      createCommentsRail,
    } = require('../../../packages/editor/src/js/ext/comments/comments-rail.js');
    const countsOf = ko.observable(counts);
    const rail = createCommentsRail(ko, {
      counts: countsOf,
      target: ko.observable(null),
      openForBlock: jest.fn(),
      labelOf: (id) => id,
      scroller: () => scroller,
      ...options,
    });
    mounted.push(rail);
    rail.update();
    return { rail, email, scroller, counts: countsOf };
  }

  it('a moved block, its marker follows', async () => {
    const { rail, email } = mountIn(['b1', 'b2'], { b2: { count: 1 } });
    const before = rail.markers()[0].position;
    // « Monter »: the block changes place, not size.
    email.insertBefore(email.lastChild, email.firstChild);
    // The mutation observer hears it at the next microtask.
    await Promise.resolve();
    jest.advanceTimersByTime(16);
    expect(rail.markers()[0].position).toBeLessThan(before);
  });

  it('stops watching the email once disposed', async () => {
    const { rail, email } = mountIn(['b1', 'b2'], { b2: { count: 1 } });
    const before = rail.markers()[0].position;
    rail.dispose();
    email.insertBefore(email.lastChild, email.firstChild);
    await Promise.resolve();
    jest.advanceTimersByTime(16);
    expect(rail.markers()[0].position).toBe(before);
  });

  it('places itself again when the canvas has slid, not on any transition', () => {
    const { rail, email, scroller } = mountIn(['b1'], { b1: { count: 1 } });
    // The canvas makes room for an open panel with its right padding, which
    // slides: its transition, not the email's, places the rail again.
    const area = document.createElement('div');
    area.id = 'main-wysiwyg-area';
    document.body.appendChild(area);
    email.getBoundingClientRect = () => ({ right: 1100 });
    scroller.getBoundingClientRect = () => ({ left: 0 });
    Object.defineProperty(scroller, 'clientWidth', { value: 2000 });
    const left = rail.left();
    const transitionEnd = () =>
      new window.Event('transitionend', { bubbles: true });
    email.firstChild.dispatchEvent(transitionEnd());
    jest.advanceTimersByTime(16);
    expect(rail.left()).toBe(left);
    area.dispatchEvent(transitionEnd());
    jest.advanceTimersByTime(16);
    expect(rail.left()).toBe(1108);
  });

  function fakeWindow(ResizeObserver) {
    return {
      document,
      innerHeight: window.innerHeight,
      getComputedStyle: (el) => window.getComputedStyle(el),
      setTimeout: (...args) => window.setTimeout(...args),
      clearTimeout: (id) => window.clearTimeout(id),
      addEventListener: (...args) => window.addEventListener(...args),
      removeEventListener: (...args) => window.removeEventListener(...args),
      MutationObserver: window.MutationObserver,
      ResizeObserver,
    };
  }

  function fakeResizeObserver() {
    const observers = [];
    class FakeResizeObserver {
      constructor(callback) {
        this.callback = callback;
        this.observed = [];
        this.disconnect = jest.fn(() => {
          this.observed = [];
        });
        observers.push(this);
      }

      observe(element) {
        this.observed.push(element);
      }

      unobserve(element) {
        this.observed = this.observed.filter((el) => el !== element);
      }
    }
    return { FakeResizeObserver, observers };
  }

  it('places itself again when the email changes size', () => {
    const { FakeResizeObserver, observers } = fakeResizeObserver();
    const { rail, email } = mountIn(
      ['b1'],
      { b1: { count: 1 } },
      { window: fakeWindow(FakeResizeObserver) }
    );
    expect(observers).toHaveLength(1);
    expect(observers[0].observed).toHaveLength(1);
    expect(observers[0].observed[0]).toBe(email);
    const before = rail.markers()[0].position;
    email.firstChild.getBoundingClientRect = () => ({ top: 400, height: 100 });
    observers[0].callback();
    jest.advanceTimersByTime(16);
    expect(rail.markers()[0].position).not.toBe(before);
    rail.dispose();
    expect(observers[0].disconnect).toHaveBeenCalled();
  });

  it('watches the email drawn again, not the one it replaced', () => {
    const { FakeResizeObserver, observers } = fakeResizeObserver();
    const { rail, email, scroller } = mountIn(
      ['b1'],
      { b1: { count: 1 } },
      { window: fakeWindow(FakeResizeObserver) }
    );
    const redrawn = document.createElement('replacedbody');
    redrawn.appendChild(block('b1'));
    scroller.replaceChild(redrawn, email);
    rail.update();
    const watched = observers.flatMap((observer) => observer.observed);
    // Compared by identity: two empty emails are equal nodes.
    expect(watched).toHaveLength(1);
    expect(watched[0]).toBe(redrawn);
  });

  it('keeps no marker of a block whose comments are gone', () => {
    const { rail, counts } = mountIn(['b1'], { b1: { count: 1 } });
    const first = rail.markers()[0];
    counts({});
    expect(rail.markers()).toEqual([]);
    // Back with new comments: a marker of its own, not the one kept.
    counts({ b1: { count: 1 } });
    expect(rail.markers()[0]).not.toBe(first);
  });
});
