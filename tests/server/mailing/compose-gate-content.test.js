'use strict';

// A composed block's content is not its composition (ADR 0040): whoever may
// edit an email changes the texts, links and images of its composed blocks,
// and only whoever holds `block.compose` changes the rest. Judged where every
// save is, in the pipeline (see compose-gate.test.js).

const {
  normalizeAndGuardSyntheticContent,
} = require('../../../packages/server/mailing/synthetic-content-pipeline.js');
const {
  generate,
  emptyState,
} = require('../../../packages/shared/block-builder/generate.js');
const {
  parseState,
  serialiseState,
} = require('../../../packages/shared/block-builder/state.js');
const {
  CAPABILITIES,
  ROLES,
  roleCan,
} = require('../../../packages/shared/access/roles.js');
const { builderBlock, dataWith } = require('./synthetic-blocks.fixtures.js');

const text = { id: 'el-1', type: 'text', content: 'Bonjour', color: '#111111' };
const button = {
  id: 'el-2',
  type: 'button',
  label: 'Voir',
  href: 'https://example.com/a',
};
const image = {
  id: 'el-3',
  type: 'image',
  src: 'https://example.com/a.png',
  alt: 'Une image',
  href: 'https://example.com/b',
  width: 200,
};

const composed = (...columns) => {
  const state = {
    ...emptyState(),
    rows: [
      {
        id: 'row-test-1',
        columns: columns.map((elements) => ({
          width: 600 / columns.length,
          elements,
        })),
      },
    ],
  };
  // Read once, as the editor writes it: with every default in place.
  const read = parseState(serialiseState(state));
  return builderBlock(generate(read), serialiseState(read));
};

const STORED = composed([text, button, image]);

const save = (block, options) =>
  normalizeAndGuardSyntheticContent({
    data: dataWith(block),
    previousData: dataWith({ ...STORED }),
    loadFlags: async () => ({ blockBuilderEnabled: true }),
    mayCompose: false,
    ...options,
  });

const CONTENT = [
  ['a text', [{ ...text, content: 'Au revoir' }, button, image]],
  ['an emptied text', [{ ...text, content: '' }, button, image]],
  ['a button label', [text, { ...button, label: 'Lire' }, image]],
  [
    'a button link',
    [text, { ...button, href: 'https://example.com/c' }, image],
  ],
  [
    'an image source',
    [text, button, { ...image, src: 'https://example.com/c.png' }],
  ],
  ['an alternative text', [text, button, { ...image, alt: 'Autre' }]],
  [
    'an image link',
    [text, button, { ...image, href: 'https://example.com/c' }],
  ],
];

const COMPOSITION = [
  ['a style', composed([{ ...text, color: '#222222' }, button, image])],
  ['an image width', composed([text, button, { ...image, width: 300 }])],
  [
    'an element added',
    composed([text, { ...text, id: 'el-4' }, button, image]),
  ],
  ['an element removed', composed([text, button])],
  ['elements reordered', composed([button, text, image])],
  ['a column added', composed([text, button], [image])],
];

// Turned on by #1915 (whoever may edit an email edits the content of its
// composed blocks)
describe.skip('the content of a composed block, without block.compose', () => {
  it.each(CONTENT)('is saved: %s', async (_name, elements) => {
    await expect(save(composed(elements))).resolves.toBeUndefined();
  });

  it.each(COMPOSITION)('is not its composition: %s', async (_name, block) => {
    await expect(save(block)).rejects.toMatchObject({
      status: 403,
      message: 'BLOCK_BUILDER_NOT_PERMITTED',
    });
  });

  it('does not carry a composition along with a new text', async () => {
    const block = composed([
      { ...text, content: 'Au revoir', color: '#222222' },
      button,
      image,
    ]);
    await expect(save(block)).rejects.toMatchObject({
      message: 'BLOCK_BUILDER_NOT_PERMITTED',
    });
  });

  it('lets a duplicate be filled in differently', async () => {
    const copy = composed([{ ...text, content: 'Au revoir' }, button, image]);
    await expect(
      save(copy, { data: dataWith({ ...STORED }, copy) })
    ).resolves.toBeUndefined();
  });

  // The server stores the state as sent: what no reader knows must not ride
  // along as content.
  it('refuses a state the editor would not write', async () => {
    const block = composed([{ ...text, content: 'Au revoir' }, button, image]);
    const state = { ...JSON.parse(block.builderState), note: 'x' };
    await expect(
      save({ ...block, builderState: JSON.stringify(state) })
    ).rejects.toMatchObject({ message: 'BLOCK_BUILDER_NOT_PERMITTED' });
  });

  it('never sends an address the generator refuses', async () => {
    const block = composed([
      text,
      // eslint-disable-next-line no-script-url
      { ...button, href: 'javascript:alert(1)' },
      image,
    ]);
    await save(block).catch(() => {});
    expect(block.builderHtml).not.toContain('javascript:');
  });

  it('is still said to have changed elsewhere, not to lack a right', async () => {
    const changedSince = composed([{ ...text, color: '#333333' }, button]);
    await expect(
      save(
        { ...STORED },
        { previousData: dataWith(changedSince), composedBlocksAsLoaded: true }
      )
    ).rejects.toMatchObject({ status: 409, message: 'BLOCK_BUILDER_STALE' });
  });

  // Every role that saves an email, so that a role added answers here too.
  const authors = Object.values(ROLES).filter((role) =>
    roleCan(role, CAPABILITIES.MAILING_EDIT_CONTENT)
  );

  it.each(authors)('is open to %s, the composition or not', async (role) => {
    const mayCompose = roleCan(role, CAPABILITIES.BLOCK_COMPOSE);
    const refilled = composed([
      { ...text, content: 'Au revoir' },
      button,
      image,
    ]);
    await expect(save(refilled, { mayCompose })).resolves.toBeUndefined();

    const passes = await save(composed([text]), { mayCompose }).then(
      () => true,
      () => false
    );
    expect(passes).toBe(role !== ROLES.WRITER);
  });
});
