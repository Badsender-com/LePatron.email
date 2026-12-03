/**
 * @jest-environment jsdom
 */
'use strict';

// Epic #1717, ticket #1726 — where the image editor takes another picture
// from, besides the computer: the galleries. What may be picked is what the
// user may already do with the same images (ext/gallery-actions.js), and the
// stored file is read the way the pencil on an image reads it.

const {
  imageSourcesFor,
} = require('../../../packages/editor/src/js/ext/editor-image-sources');
const { userOfRole } = require('../helpers/current-user.js');

const file = (name, label) => ({
  name,
  label,
  url: `/media/${name}`,
  thumbnailUrl: `/media/thumb-${name}`,
});

// A viewModel with the two galleries, as the editor's loaders leave it
function viewModel({
  role = 'regular_user',
  canWriteMailing = true,
  mailing = [file('aaa.png', 'logo')],
  template = [file('bbb.jpg')],
  failing = null,
} = {}) {
  const lists = { mailing, template };
  return {
    currentUser: userOfRole(role),
    canWriteMailing,
    loadedGallery: jest.fn((type) =>
      Promise.resolve(type === failing ? null : lists[type])
    ),
  };
}

describe('image editor image sources — what can be picked', () => {
  it('offers both galleries to a user who may edit their images', async () => {
    const sources = imageSourcesFor(viewModel());

    expect(sources.canPick()).toBe(true);
    const lists = await sources.list();

    expect(lists.map((list) => list.type)).toEqual(['mailing', 'template']);
    expect(lists[0].images).toEqual([
      { name: 'aaa.png', label: 'logo', thumbnailUrl: '/media/thumb-aaa.png' },
    ]);
  });

  it('names an image by its stored name when it has no label', async () => {
    const [, template] = await imageSourcesFor(viewModel()).list();

    expect(template.images[0].label).toBe('bbb.jpg');
  });

  it('leaves out what the editor would flatten: a GIF and an SVG', async () => {
    const sources = imageSourcesFor(
      viewModel({
        mailing: [file('a.png'), file('b.gif'), file('c.svg'), file('d.webp')],
      })
    );

    const [mailing] = await sources.list();

    expect(mailing.images.map((image) => image.name)).toEqual([
      'a.png',
      'd.webp',
    ]);
  });

  it('offers nothing to a user who may not write the email', async () => {
    // a member who may only read the workspace edits nothing, and so takes
    // nothing from the gallery either
    const vm = viewModel({ canWriteMailing: false });
    const sources = imageSourcesFor(vm);

    expect(sources.canPick()).toBe(false);
    expect(await sources.list()).toEqual([]);
    expect(vm.loadedGallery).not.toHaveBeenCalled();
  });

  it('offers nothing while the user is not known yet', () => {
    const vm = viewModel();
    vm.currentUser = () => null;

    expect(imageSourcesFor(vm).canPick()).toBe(false);
  });

  it('reads who the user is when asked, not when it was built', () => {
    const vm = viewModel();
    vm.currentUser = () => null;
    const sources = imageSourcesFor(vm);

    vm.currentUser = userOfRole('regular_user');

    expect(sources.canPick()).toBe(true);
  });

  it('says so when a gallery does not load', async () => {
    const sources = imageSourcesFor(viewModel({ failing: 'template' }));

    await expect(sources.list()).rejects.toThrow('template gallery');
  });
});

describe('image editor image sources — reading a stored picture', () => {
  afterEach(() => {
    delete global.fetch;
    delete global.URL.createObjectURL;
    delete global.URL.revokeObjectURL;
  });

  it('fetches the stored file from this application, with the session', async () => {
    global.fetch = jest.fn().mockRejectedValue(new Error('stop here'));

    await imageSourcesFor(viewModel())
      .read('aaa 1.png')
      .catch(() => {});

    expect(global.fetch).toHaveBeenCalledWith(
      expect.stringMatching(/\/images\/aaa%201\.png$/),
      expect.objectContaining({ credentials: 'same-origin' })
    );
  });

  it('is refused when the server refuses the file', async () => {
    global.fetch = jest.fn().mockResolvedValue({ ok: false, status: 403 });

    await expect(imageSourcesFor(viewModel()).read('aaa.png')).rejects.toThrow(
      'HTTP 403'
    );
  });
});
