'use strict';

// The list of saved blocks prints each block's author name, and the search
// reads it. The join returns that name and nothing else.

jest.mock('../../../packages/server/common/models.common.js', () => ({
  PersonalizedBlocks: { aggregate: jest.fn() },
  Users: { collection: { name: 'users' } },
  Templates: {},
}));
jest.mock('../../../packages/server/utils/logger', () => ({
  log: jest.fn(),
  warn: jest.fn(),
  error: jest.fn(),
}));

const {
  PersonalizedBlocks,
} = require('../../../packages/server/common/models.common.js');
const service = require('../../../packages/server/personalized-blocks/personalized-block-service.js');

const GROUP = '507f1f77bcf86cd799439001';
const TEMPLATE = '507f1f77bcf86cd799439002';

const listPipeline = async (searchTerm) => {
  PersonalizedBlocks.aggregate.mockResolvedValue([]);
  await service.getPersonalizedBlocks(GROUP, TEMPLATE, searchTerm);
  const [[pipeline]] = PersonalizedBlocks.aggregate.mock.calls;
  return pipeline;
};

const authorJoin = (pipeline) =>
  pipeline.find((stage) => stage.$lookup).$lookup;

beforeEach(() => jest.resetAllMocks());

describe('the author of a saved block, in the list', () => {
  it('keeps the name only', async () => {
    const join = authorJoin(await listPipeline());
    const lastStage = join.pipeline[join.pipeline.length - 1];

    expect(lastStage).toEqual({ $project: { _id: 0, name: 1 } });
  });

  it('can still be searched by name', async () => {
    const pipeline = await listPipeline('Camille');
    const { as } = authorJoin(pipeline);
    const searchesOnAuthor = pipeline.some((stage) =>
      (stage.$match?.$or || []).some(
        (clause) => clause[`${as}.name`]?.$regex === 'Camille'
      )
    );

    expect(searchesOnAuthor).toBe(true);
  });
});

describe('the library search', () => {
  const searchPatterns = (pipeline) =>
    pipeline
      .filter((stage) => stage.$match?.$or)
      .flatMap((stage) => stage.$match.$or)
      .map((clause) => Object.values(clause)[0]);

  it('matches the text as typed, special characters included', async () => {
    const patterns = searchPatterns(await listPipeline('Bandeau (v2).'));

    expect(patterns).toHaveLength(3);
    patterns.forEach(({ $regex, $options }) => {
      const matches = (text) => new RegExp($regex, $options).test(text);
      expect(matches('Mon bandeau (V2). final')).toBe(true);
      expect(matches('Bandeau v2x')).toBe(false);
    });
  });

  it('answers 400 to a search that is not text, and lists nothing', async () => {
    await expect(
      service.getPersonalizedBlocks(GROUP, TEMPLATE, { $ne: '' })
    ).rejects.toMatchObject({ status: 400 });
    expect(PersonalizedBlocks.aggregate).not.toHaveBeenCalled();
  });

  it('lists every block when there is no search', async () => {
    expect(searchPatterns(await listPipeline(undefined))).toEqual([]);
  });
});
