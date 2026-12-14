'use strict';

// Epic #1717, ticket #1723 — the company's colours, in the picker of the image
// editor. They are the swatches the editor's picker already shows for the text
// of an email: the colour scheme of the company's group, or the Material set
// when it has none. The editor's plugin builds the picker from them and
// registers it for the image editor; if the colours cannot be had, there is no
// picker, and the image editor falls back to the browser's own colour field.

const mockPickers = [];
class MockColorPicker {
  constructor(options) {
    this.options = options;
    mockPickers.push(this);
  }
}
jest.mock('@easylogic/colorpicker', () => ({ ColorPicker: MockColorPicker }));

const mockGet = jest.fn();
jest.mock('axios', () => ({ get: (...args) => mockGet(...args) }));

const colorPlugin = require('../../../packages/editor/src/js/ext/badsender-color-picker');
const picker = require('../../../packages/editor/src/js/image-editor/color-picker');

const flush = () => new Promise((resolve) => setTimeout(resolve, 0));

const load = async (response) => {
  mockGet.mockReturnValue(response);
  const viewModel = {};
  global.ko = { observable: () => null, observableArray: () => [] };
  colorPlugin({ metadata: { groupId: 'g1' } }).viewModel(viewModel);
  await flush();
  return viewModel;
};

beforeEach(() => {
  mockPickers.length = 0;
  mockGet.mockReset();
  picker.unregister();
});

describe('image editor colour picker — the company’s colours', () => {
  it('asks for the colour scheme of the company’s group', async () => {
    await load(Promise.resolve({ data: { items: ['#093040'] } }));

    expect(mockGet).toHaveBeenCalledWith('/api/groups/g1/color-scheme');
  });

  it('offers the company’s colours as the swatches, and registers the picker', async () => {
    const viewModel = await load(
      Promise.resolve({ data: { items: ['#093040', '#00acdc'] } })
    );

    expect(mockPickers).toHaveLength(1);
    expect(mockPickers[0].options.colorSets).toEqual([
      { name: 'Group Scheme', colors: ['#093040', '#00acdc'] },
    ]);
    expect(mockPickers[0].options.outputFormat).toBe('hex');
    expect(picker.isAvailable()).toBe(true);
    // the editor's own picker is still the one the text editor uses
    expect(viewModel.colorPicker).toBe(mockPickers[0]);
  });

  it('offers the Material set when the company has no colours', async () => {
    await load(Promise.resolve({ data: { items: [] } }));

    const [set] = mockPickers[0].options.colorSets;
    expect(set.name).toBe('Material');
    expect(set.colors.length).toBeGreaterThan(10);
    expect(picker.isAvailable()).toBe(true);
  });

  it('registers no picker when the colours cannot be had, and does not throw', async () => {
    const log = jest.spyOn(console, 'log').mockImplementation(() => {});

    await load(Promise.reject(new Error('offline')));

    expect(picker.isAvailable()).toBe(false);
    log.mockRestore();
  });
});
