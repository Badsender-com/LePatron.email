'use strict';

// The server's half of `block.compose` (ADR 0027). The editor only hides the
// Block Builder's entry points; a hand-written request could still bring a
// composition. The pipeline every email save goes through is where the
// template flag already holds, and where this holds too.
//
// What is judged is the same as for the flag: a composed block whose markup and
// state are already stored in the email passes, whoever saves. So moving,
// duplicating and deleting a composed block, and saving an email whose composed
// blocks nobody touched, stay open to anyone who may save the email.

const {
  normalizeAndGuardSyntheticContent,
} = require('../../../packages/server/mailing/synthetic-content-pipeline.js');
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
const { builderBlock, dataWith } = require('./synthetic-blocks.fixtures.js');

const composed = (content) => {
  const state = {
    ...emptyState(),
    rows: singleColumnRows([{ id: 'el-1', type: 'text', content }]),
  };
  return builderBlock(generate(state), serialiseState(state));
};

const save = ({ data, previousData, mayCompose, composedBlocksAsLoaded }) =>
  normalizeAndGuardSyntheticContent({
    data,
    previousData,
    loadFlags: async () => ({ blockBuilderEnabled: true }),
    mayCompose,
    composedBlocksAsLoaded,
  });

describe('the server refuses a composition from whoever may not compose', () => {
  it('refuses a new composed block', async () => {
    await expect(
      save({ data: dataWith(composed('Bonjour')), mayCompose: false })
    ).rejects.toMatchObject({
      status: 403,
      message: 'BLOCK_BUILDER_NOT_PERMITTED',
    });
  });

  it('refuses a changed composed block', async () => {
    const before = dataWith(composed('Bonjour'));
    const after = dataWith(composed('Au revoir'));

    await expect(
      save({ data: after, previousData: before, mayCompose: false })
    ).rejects.toMatchObject({ message: 'BLOCK_BUILDER_NOT_PERMITTED' });
  });

  // The markup is rebuilt from the state before the gate judges it: a request
  // sending empty markup beside a real state does not pass as an empty block.
  it('refuses a real composition sent with empty markup', async () => {
    const block = composed('Bonjour');

    await expect(
      save({
        data: dataWith({ ...block, builderHtml: '' }),
        mayCompose: false,
      })
    ).rejects.toMatchObject({ message: 'BLOCK_BUILDER_NOT_PERMITTED' });
  });

  it('lets a composed block already stored in the email through', async () => {
    const block = composed('Bonjour');

    await expect(
      save({
        data: dataWith({ ...block }, { type: 'textBlock' }),
        previousData: dataWith({ ...block }),
        mayCompose: false,
      })
    ).resolves.toBeUndefined();
  });

  it('lets a stored composed block be duplicated', async () => {
    const block = composed('Bonjour');

    await expect(
      save({
        data: dataWith({ ...block }, { ...block }),
        previousData: dataWith({ ...block }),
        mayCompose: false,
      })
    ).resolves.toBeUndefined();
  });

  it('lets an emptied composed block through, as the flag does', async () => {
    await expect(
      save({ data: dataWith(builderBlock('', '')), mayCompose: false })
    ).resolves.toBeUndefined();
  });

  it('lets whoever may compose add a composed block', async () => {
    await expect(
      save({ data: dataWith(composed('Bonjour')), mayCompose: true })
    ).resolves.toBeUndefined();
  });

  // The flag is judged first: a template that does not allow the builder says
  // so, whoever is saving.
  it('names the disabled builder before the missing right', async () => {
    await expect(
      normalizeAndGuardSyntheticContent({
        data: dataWith(composed('Bonjour')),
        loadFlags: async () => ({ blockBuilderEnabled: false }),
        mayCompose: false,
      })
    ).rejects.toMatchObject({ message: 'BLOCK_BUILDER_DISABLED' });
  });
});

// Someone who may compose changes a composed block while a writer has the email
// open: the writer's editor still holds the pair it loaded, which the email no
// longer stores (ADR 0027). The writer composed nothing, so the compose message
// would name the wrong cause. The editor says whether every composed block it
// sends is one it loaded; that claim only picks which refusal is answered.
describe('a composed block changed elsewhere since it was loaded', () => {
  const loaded = composed('Bonjour');
  const storedSince = dataWith(composed('Changé par une autre personne'));

  it('is refused as changed elsewhere, not as a composition', async () => {
    await expect(
      save({
        data: dataWith({ type: 'textBlock' }, { ...loaded }),
        previousData: storedSince,
        mayCompose: false,
        composedBlocksAsLoaded: true,
      })
    ).rejects.toMatchObject({ status: 409, message: 'BLOCK_BUILDER_STALE' });
  });

  it('is refused as a composition when the editor changed it', async () => {
    await expect(
      save({
        data: dataWith(composed('Au revoir')),
        previousData: storedSince,
        mayCompose: false,
        composedBlocksAsLoaded: false,
      })
    ).rejects.toMatchObject({ message: 'BLOCK_BUILDER_NOT_PERMITTED' });
  });

  // Only an explicit `true` counts, as for `mayCompose`.
  it.each([undefined, 'true', 1])(
    'reads %p as a composition brought',
    async (composedBlocksAsLoaded) => {
      await expect(
        save({
          data: dataWith({ ...loaded }),
          previousData: storedSince,
          mayCompose: false,
          composedBlocksAsLoaded,
        })
      ).rejects.toMatchObject({ message: 'BLOCK_BUILDER_NOT_PERMITTED' });
    }
  );

  // The claim comes from the request: it changes the message, never the
  // outcome. The gate refuses first, then the claim picks the code, so a new
  // composition claimed as loaded is refused as stale: a lying client only
  // misleads itself.
  it('never lets a composition through on the claim', async () => {
    await expect(
      save({
        data: dataWith(composed('Nouveau')),
        mayCompose: false,
        composedBlocksAsLoaded: true,
      })
    ).rejects.toMatchObject({ status: 409, message: 'BLOCK_BUILDER_STALE' });
  });

  it('leaves whoever may compose unaffected', async () => {
    await expect(
      save({
        data: dataWith({ ...loaded }),
        previousData: storedSince,
        mayCompose: true,
        composedBlocksAsLoaded: true,
      })
    ).resolves.toBeUndefined();
  });
});
