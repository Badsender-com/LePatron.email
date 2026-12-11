/**
 * @jest-environment jsdom
 */
'use strict';

// Epic #1717, ticket #1723 — the colour picker the editor already has, offered
// to the image editor. The picker is created once, with the company's colours,
// by the editor's own plugin (ext/badsender-color-picker.js), which has the
// view model and the group; the image editor has neither, so the plugin
// registers it here and the image editor asks for it. Replaced by a fake: what
// the real one looks like is checked in the running app.

const picker = require('../../../packages/editor/src/js/image-editor/color-picker');

const fakePicker = () => ({ show: jest.fn() });

const button = (rect) => {
  const element = document.createElement('button');
  element.getBoundingClientRect = () => ({
    left: 100,
    bottom: 60,
    top: 24,
    right: 136,
    width: 36,
    height: 36,
    ...rect,
  });
  return element;
};

afterEach(() => picker.unregister());

describe('image editor colour picker — the editor’s own, shared', () => {
  it('hands on a colour with its opacity, as the picker writes it', () => {
    const shared = fakePicker();
    picker.register(shared);
    const onChange = jest.fn();
    picker.open({ anchor: button(), color: '#ff0000', onChange });
    const [, , chosen] = shared.show.mock.calls[0];

    chosen('#ff000080');
    chosen('#00ff00');

    expect(onChange.mock.calls).toEqual([['#ff000080'], ['#00ff00']]);
  });

  it('opens on a colour that is not opaque as it is', () => {
    const shared = fakePicker();
    picker.register(shared);

    picker.open({
      anchor: button(),
      color: 'rgba(255, 0, 0, 0.5)',
      onChange: jest.fn(),
    });

    expect(shared.show.mock.calls[0][1]).toBe('#ff000080');
  });

  it('is not there until the editor registers it', () => {
    expect(picker.isAvailable()).toBe(false);
    expect(
      picker.open({ anchor: button(), color: '#ff0000', onChange: jest.fn() })
    ).toBe(false);
  });

  it('is there once registered', () => {
    picker.register(fakePicker());

    expect(picker.isAvailable()).toBe(true);
  });

  it('opens under the control it was opened from, on the colour it has', () => {
    const shared = fakePicker();
    picker.register(shared);

    const opened = picker.open({
      anchor: button(),
      color: '#ff0000',
      onChange: jest.fn(),
    });

    expect(opened).toBe(true);
    const [position, color] = shared.show.mock.calls[0];
    expect(position).toMatchObject({ left: 100, top: 64 });
    expect(color).toBe('#ff0000');
  });

  it('hands the colour chosen to the tool, in the one form every tool takes', () => {
    const shared = fakePicker();
    const onChange = jest.fn();
    picker.register(shared);
    picker.open({ anchor: button(), color: '#000000', onChange });
    const [, , whenChosen] = shared.show.mock.calls[0];

    whenChosen('#00AAFF');

    expect(onChange).toHaveBeenCalledWith('#00aaff');
  });

  it('hands nothing to the tool when the picker gives something that is no colour', () => {
    const shared = fakePicker();
    const onChange = jest.fn();
    picker.register(shared);
    picker.open({ anchor: button(), color: '#000000', onChange });
    const [, , whenChosen] = shared.show.mock.calls[0];

    whenChosen('nonsense');

    expect(onChange).not.toHaveBeenCalled();
  });

  it('opens on black when the tool has no colour yet', () => {
    const shared = fakePicker();
    picker.register(shared);

    picker.open({ anchor: button(), color: null, onChange: jest.fn() });

    expect(shared.show.mock.calls[0][1]).toBe('#000000');
  });

  it('is gone once unregistered', () => {
    picker.register(fakePicker());

    picker.unregister();

    expect(picker.isAvailable()).toBe(false);
  });
});
