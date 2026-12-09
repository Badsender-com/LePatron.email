'use strict';

// Searching every accessible workspace by name (ADR 0007): the name is
// matched on an index that also holds where each email is, so the database
// never reads an email to test its name or its location. Matched on the
// emails themselves, a name that few emails carry made the database read
// every email of the group, page and count, past the search's time.
//
// The models are in-memory fakes (tests/helpers/fake-listing-models.js): they
// answer the queries, these tests check the shape the database receives.

const { createListingStore } = require('../../helpers/fake-listing-models.js');
const MailingSchema = require('../../../packages/server/mailing/mailing.schema.js');
const {
  seed,
  companyAdmin,
  BY_NAME,
  names,
} = require('./mailing-search.fixtures.js');

const mockStore = createListingStore();

jest.mock('../../../packages/server/common/models.common.js', () =>
  require('./mailing-search.fixtures.js').modelsOver(mockStore)
);
jest.mock('../../../packages/server/template/template.service.js', () => ({}));
jest.mock('../../../packages/server/common/file-manage.service.js', () => ({}));
jest.mock('../../../packages/server/utils/logger.js', () => ({
  log: jest.fn(),
  info: jest.fn(),
  warn: jest.fn(),
  error: jest.fn(),
}));

const {
  Mailings,
} = require('../../../packages/server/common/models.common.js');
const {
  searchMailings,
} = require('../../../packages/server/mailing/mailing-search.service');

const declaredIndexes = MailingSchema.indexes().map(([keys]) => keys);
const fieldsOf = (spec) => Object.keys(spec || {});

function searchByName(name) {
  return searchMailings({
    user: companyAdmin,
    filters: { name },
    pagination: BY_NAME,
  });
}

// Every query the search sends to the emails, with what it asks.
function watchMailingQueries() {
  const finds = [];
  const originalFind = Mailings.find;
  jest.spyOn(Mailings, 'find').mockImplementation((filter, projection) => {
    const chain = originalFind(filter, projection);
    const query = { filter, projection };
    finds.push(query);
    const originalHint = chain.hint;
    chain.hint = (index) => {
      query.hint = index;
      return originalHint(index);
    };
    return chain;
  });
  const pages = [];
  const originalPaginate = Mailings.paginate;
  jest.spyOn(Mailings, 'paginate').mockImplementation((filter, options) => {
    pages.push({ filter, options });
    return originalPaginate(filter, options);
  });
  return { finds, pages };
}

describe('searching every accessible workspace by name', () => {
  beforeEach(() => seed(mockStore));
  afterEach(() => jest.restoreAllMocks());

  it('matches the name on a declared index that holds every field the match reads and returns', async () => {
    const { finds } = watchMailingQueries();

    await searchByName('spring');

    const byName = finds.find((query) => query.filter && query.filter.name);
    expect(byName).toBeDefined();
    expect(declaredIndexes).toContainEqual(byName.hint);
    const indexed = fieldsOf(byName.hint);
    expect(indexed).toEqual(
      expect.arrayContaining([
        ...fieldsOf(byName.filter),
        ...fieldsOf(byName.projection),
      ])
    );
  });

  it('reads the page and its count without testing a name on the emails', async () => {
    const { pages } = watchMailingQueries();
    let counted;
    jest.spyOn(Mailings, 'countDocuments').mockImplementation((filter) => {
      counted = filter;
      return { maxTimeMS: () => ({ exec: () => Promise.resolve(0) }) };
    });

    const result = await searchByName('spring');
    await pages[0].options.useCustomCountFn();

    expect(names(result)).toEqual([
      'Spring archive',
      'Spring old',
      'Spring promo',
      'Spring sale',
      'Spring teaser',
    ]);
    expect(pages[0].filter).not.toHaveProperty('name');
    // The count reads the ids of the matched emails alone, on the `_id`
    // index: neither the group nor the locations, which only the emails hold.
    expect(fieldsOf(counted)).toEqual(['_id']);
  });

  it('matches the name on the emails, as before the index, when the index is missing', async () => {
    const missingIndex = Object.assign(
      new Error('error processing query: planner returned error: bad hint'),
      { code: 2 }
    );
    const originalFind = Mailings.find;
    jest.spyOn(Mailings, 'find').mockImplementation((filter, projection) => {
      const chain = originalFind(filter, projection);
      if (filter && filter.name)
        chain.lean = () => Promise.reject(missingIndex);
      return chain;
    });
    const { warn } = require('../../../packages/server/utils/logger.js');

    const result = await searchByName('spring');

    expect(names(result)).toEqual([
      'Spring archive',
      'Spring old',
      'Spring promo',
      'Spring sale',
      'Spring teaser',
    ]);
    expect(result.items.totalDocs).toBe(5);
    expect(warn).toHaveBeenCalled();
  });

  it('lets any other error of the match through', async () => {
    const broken = Object.assign(new Error('bad value'), { code: 2 });
    const originalFind = Mailings.find;
    jest.spyOn(Mailings, 'find').mockImplementation((filter, projection) => {
      const chain = originalFind(filter, projection);
      if (filter && filter.name) chain.lean = () => Promise.reject(broken);
      return chain;
    });

    await expect(searchByName('spring')).rejects.toBe(broken);
  });

  it('answers a 503 when matching the name runs out of its time', async () => {
    const outOfTime = Object.assign(new Error('operation exceeded time'), {
      code: 50,
    });
    const originalFind = Mailings.find;
    jest.spyOn(Mailings, 'find').mockImplementation((filter, projection) => {
      const chain = originalFind(filter, projection);
      if (filter && filter.name) chain.lean = () => Promise.reject(outOfTime);
      return chain;
    });

    await expect(searchByName('spring')).rejects.toMatchObject({
      status: 503,
      message: 'SEARCH_TIMEOUT',
    });
  });
});
