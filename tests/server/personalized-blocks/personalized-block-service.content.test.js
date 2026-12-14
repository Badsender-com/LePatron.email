'use strict';

// A saved block's content is the block alone: the palette builds its
// `blockInformation` from the list entry, so the content is stored without one.

jest.mock('../../../packages/server/common/models.common.js', () => ({
  PersonalizedBlocks: {
    create: jest.fn(),
    findOne: jest.fn(),
    findOneAndUpdate: jest.fn(),
  },
  Users: {},
  Templates: { findById: jest.fn(), findOne: jest.fn() },
}));
jest.mock('../../../packages/server/utils/logger', () => ({
  log: jest.fn(),
  warn: jest.fn(),
  error: jest.fn(),
}));

const {
  PersonalizedBlocks,
  Templates,
} = require('../../../packages/server/common/models.common.js');
const service = require('../../../packages/server/personalized-blocks/personalized-block-service.js');

const GROUP = '507f1f77bcf86cd799439001';
const TEMPLATE = '507f1f77bcf86cd799439002';
const USER = '507f1f77bcf86cd799439003';
const BLOCK = '507f1f77bcf86cd799439004';

const content = () => ({
  type: 'footerBlock',
  text: 'Unsubscribe',
  blockInformation: { _id: BLOCK, name: 'Footer', userDetails: { name: 'C' } },
});

beforeEach(() => {
  jest.resetAllMocks();
  PersonalizedBlocks.create.mockImplementation(async (doc) => doc);
  PersonalizedBlocks.findOneAndUpdate.mockImplementation(
    async (filter, doc) => doc
  );
  Templates.findOne.mockReturnValue({
    select: () => ({ lean: () => Promise.resolve({ _id: TEMPLATE }) }),
  });
});

describe('the content of a saved block', () => {
  it('is stored without a blockInformation when the block is created', async () => {
    await service.addPersonalizedBlock(
      { name: 'Footer', category: 'Legal', content: content() },
      GROUP,
      TEMPLATE,
      USER
    );

    const [[stored]] = PersonalizedBlocks.create.mock.calls;
    expect(stored.content).toEqual({
      type: 'footerBlock',
      text: 'Unsubscribe',
    });
    expect(stored.name).toBe('Footer');
  });

  it('is stored without a blockInformation when the block is changed', async () => {
    await service.updatePersonalizedBlock(BLOCK, GROUP, { content: content() });

    const [[, { $set }]] = PersonalizedBlocks.findOneAndUpdate.mock.calls;
    expect($set.content).toEqual({ type: 'footerBlock', text: 'Unsubscribe' });
  });

  it('is left out of a change that does not send one', async () => {
    await service.updatePersonalizedBlock(BLOCK, GROUP, { name: 'Footer 2' });

    const [[, { $set }]] = PersonalizedBlocks.findOneAndUpdate.mock.calls;
    expect($set).toEqual({ name: 'Footer 2' });
  });
});

// A library entry is one block, judged as that block by the synthetic-content
// pipeline: it holds a synthetic block only at its root.
describe('a library entry holds a synthetic block only at its root', () => {
  const {
    builderBlock,
    htmlBlock,
  } = require('../mailing/synthetic-blocks.fixtures.js');
  const {
    generate,
    emptyState,
  } = require('../../../packages/shared/block-builder/generate.js');
  const {
    serialiseState,
  } = require('../../../packages/shared/block-builder/state.js');
  const {
    singleColumnRows,
  } = require('../../../packages/shared/block-builder/composition.js');

  const lean = (value) => ({
    select: () => ({ lean: () => Promise.resolve(value) }),
  });

  const composed = () => {
    const state = {
      ...emptyState(),
      rows: singleColumnRows([{ id: 'el-1', type: 'text', content: 'Hi' }]),
    };
    return builderBlock(generate(state), serialiseState(state));
  };

  // An ordinary block carrying one, in a container of its own or deeper.
  const holding = (synthetic) => ({
    type: 'textBlock',
    text: 'Hello',
    columns: { blocks: [{ type: 'footerBlock', inner: [synthetic] }] },
  });

  const add = (blockContent, mayCompose = true) =>
    service.addPersonalizedBlock(
      { name: 'n', content: blockContent },
      GROUP,
      TEMPLATE,
      USER,
      { mayCompose }
    );
  const update = (blockContent, mayCompose = true) =>
    service.updatePersonalizedBlock(
      BLOCK,
      GROUP,
      { content: blockContent },
      { mayCompose }
    );

  beforeEach(() => {
    Templates.findById.mockReturnValue(
      lean({ blockBuilderEnabled: true, htmlBlockEnabled: true })
    );
    PersonalizedBlocks.findOne.mockReturnValue(
      lean({ content: { type: 'textBlock' }, _template: TEMPLATE })
    );
  });

  it.each([
    ['a composed block', composed],
    ['an HTML code block', () => htmlBlock('<p>x</p>')],
  ])('refuses %s below the root, on create', async (_label, synthetic) => {
    await expect(add(holding(synthetic()))).rejects.toMatchObject({
      status: 400,
      message: 'SYNTHETIC_BLOCK_NOT_AT_ROOT',
    });
    expect(PersonalizedBlocks.create).not.toHaveBeenCalled();
  });

  it.each([
    ['a composed block', composed],
    ['an HTML code block', () => htmlBlock('<p>x</p>')],
  ])('refuses %s below the root, on update', async (_label, synthetic) => {
    await expect(update(holding(synthetic()))).rejects.toMatchObject({
      status: 400,
      message: 'SYNTHETIC_BLOCK_NOT_AT_ROOT',
    });
    expect(PersonalizedBlocks.findOneAndUpdate).not.toHaveBeenCalled();
  });

  it('refuses one inside a synthetic block at the root', async () => {
    await expect(
      add({ ...composed(), extra: { blocks: [htmlBlock('<p>x</p>')] } })
    ).rejects.toMatchObject({ status: 400 });
  });

  it('takes a composed block at the root through the pipeline', async () => {
    await add(composed());
    expect(PersonalizedBlocks.create).toHaveBeenCalled();

    // The pipeline's own gate still holds on it.
    await expect(add(composed(), false)).rejects.toMatchObject({
      status: 403,
      message: 'BLOCK_BUILDER_NOT_PERMITTED',
    });
  });

  it('leaves an ordinary block without synthetic content alone', async () => {
    const ordinary = {
      type: 'textBlock',
      text: 'Hello',
      image: { type: 'image', src: 'a.png' },
    };

    await add(ordinary);
    await update(ordinary);

    expect(PersonalizedBlocks.create).toHaveBeenCalled();
    expect(PersonalizedBlocks.findOneAndUpdate).toHaveBeenCalled();
    expect(Templates.findById).not.toHaveBeenCalled();
  });
});
