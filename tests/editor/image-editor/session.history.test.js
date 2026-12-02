'use strict';

// Epic #1717 — ADR 0033. The model of an editing session, first seam: what a
// session remembers, and what undo gives back. No canvas in here — the model
// is plain data, which is the point of the seam.
//
// Written before the model exists, hence skipped: each block names the ticket
// that turns it on, and requires the module inside `beforeAll` because a
// top-level require would break the suite until then.

const MODULE = '../../../packages/editor/src/js/image-editor/session';

const photo = () => ({
  width: 1200,
  height: 800,
  mimeType: 'image/jpeg',
  label: 'photo (2).jpg',
});

describe.skip('image editor session — history', () => {
  // Turned on by #1720 (rotate and mirror, with undo and redo)
  let createSession;
  let session;

  beforeAll(() => {
    ({ createSession } = require(MODULE));
  });

  beforeEach(() => {
    session = createSession(photo());
  });

  it('starts with nothing to undo, nothing to redo and no change to lose', () => {
    expect(session.canUndo()).toBe(false);
    expect(session.canRedo()).toBe(false);
    expect(session.isDirty()).toBe(false);
  });

  it('makes an action undoable and the session dirty', () => {
    session.rotate(90);

    expect(session.canUndo()).toBe(true);
    expect(session.isDirty()).toBe(true);
  });

  it('gives back exactly the previous state on undo, and the next one on redo', () => {
    const before = session.state();
    session.rotate(90);
    const after = session.state();

    session.undo();
    expect(session.state()).toEqual(before);
    expect(session.canRedo()).toBe(true);

    session.redo();
    expect(session.state()).toEqual(after);
  });

  it('drops what could be redone when a new action follows an undo', () => {
    session.rotate(90);
    session.undo();
    session.mirror('x');

    expect(session.canRedo()).toBe(false);
  });

  it('is no longer dirty once every action is undone', () => {
    session.rotate(90);
    session.undo();

    expect(session.isDirty()).toBe(false);
  });

  it('keeps the last 50 steps and forgets the earlier ones', () => {
    // 61 quarter turns leave the image at 5490 degrees, which is 90. Undoing
    // everything the history keeps lands on the 11th turn, 990 degrees, which
    // is 270 — not on the original image, which is what shows the cap.
    for (let turn = 0; turn < 61; turn += 1) session.rotate(90);
    expect(session.state().rotation).toBe(90);

    let undone = 0;
    while (session.canUndo()) {
      session.undo();
      undone += 1;
    }

    expect(undone).toBe(50);
    expect(session.state().rotation).toBe(270);
  });

  it('resets to the image as it was opened, as one step that can be undone', () => {
    const opened = session.state();
    session.rotate(90);
    session.mirror('y');
    const edited = session.state();

    session.reset();
    expect(session.state()).toEqual(opened);

    session.undo();
    expect(session.state()).toEqual(edited);
  });
});

describe.skip('image editor session — transform', () => {
  // Turned on by #1720 (rotate and mirror, with undo and redo)
  let createSession;
  let session;

  beforeAll(() => {
    ({ createSession } = require(MODULE));
  });

  beforeEach(() => {
    session = createSession(photo());
  });

  it('swaps the saved width and height on a quarter turn to the right', () => {
    session.rotate(90);

    expect(session.state()).toMatchObject({
      rotation: 90,
      width: 800,
      height: 1200,
    });
  });

  it('turns to the left as 270 degrees, never as a negative angle', () => {
    session.rotate(-90);

    expect(session.state()).toMatchObject({
      rotation: 270,
      width: 800,
      height: 1200,
    });
  });

  it('is back to the original after four quarter turns', () => {
    for (let turn = 0; turn < 4; turn += 1) session.rotate(90);

    expect(session.state()).toMatchObject({
      rotation: 0,
      width: 1200,
      height: 800,
    });
  });

  it('mirrors on one axis at a time, without changing the size', () => {
    session.mirror('x');

    expect(session.state()).toMatchObject({
      flipX: true,
      flipY: false,
      width: 1200,
      height: 800,
    });
  });

  it('undoes a mirror by mirroring again', () => {
    session.mirror('y');
    session.mirror('y');

    expect(session.state().flipY).toBe(false);
  });
});
