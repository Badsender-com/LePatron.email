'use strict';

// That the catalog changed (ADR 0034): said when what a client lists may
// have changed, at most once a second, the changes in between said together
// at the end of that second.

jest.mock('../../../../packages/server/utils/logger.js', () => ({
  error: jest.fn(),
}));

const {
  catalogChanged,
  onCatalogChanged,
  listingOf,
  listChangedSince,
  forgetWaitingChange,
  COALESCE_MS,
} = require('../../../../packages/server/ai-skill/services/catalog-events.js');
const logger = require('../../../../packages/server/utils/logger.js');

describe('the changes of the catalog', () => {
  let told;
  let stop;

  beforeEach(() => {
    jest.useFakeTimers();
    forgetWaitingChange();
    told = 0;
    stop = onCatalogChanged(() => {
      told += 1;
    });
  });
  afterEach(() => {
    stop();
    forgetWaitingChange();
    jest.useRealTimers();
  });

  it('says a change at once', () => {
    catalogChanged();

    expect(told).toBe(1);
  });

  it('says the changes of the same second once, at its end', () => {
    catalogChanged();
    catalogChanged();
    catalogChanged();
    expect(told).toBe(1);

    jest.advanceTimersByTime(COALESCE_MS);

    expect(told).toBe(2);
  });

  it('says nothing more at the end of a second with no other change', () => {
    catalogChanged();

    jest.advanceTimersByTime(COALESCE_MS * 3);

    expect(told).toBe(1);
  });

  it('says a change at once again a second later', () => {
    catalogChanged();
    jest.advanceTimersByTime(COALESCE_MS);

    catalogChanged();

    expect(told).toBe(2);
  });

  it('logs a listener that fails, and tells the others', () => {
    const stopFailing = onCatalogChanged(() => {
      throw new Error('gone');
    });

    expect(() => catalogChanged()).not.toThrow();
    stopFailing();

    expect(logger.error).toHaveBeenCalled();
    expect(told).toBe(1);
  });
});

describe('what a list shows of an item', () => {
  const published = () => ({
    title: 'Read a report',
    description: 'Reads a report.',
    pitch: 'Read a report.',
    audience: 'all',
    servedToAssistants: true,
    status: 'ACTIVE',
    category: 'qc',
    activeVersion: { major: 1, minor: 0 },
  });
  const drafted = () => ({
    ...published(),
    audience: 'platform',
    status: 'DRAFT',
    activeVersion: { major: null, minor: 0 },
  });

  it.each([
    ['title', 'Another title'],
    ['description', 'Another description.'],
    ['pitch', 'Another pitch.'],
    ['audience', 'platform'],
    ['servedToAssistants', false],
    ['status', 'ARCHIVED'],
    ['activeVersion', { major: 1, minor: 1 }],
  ])('changes with its %s, once published', (field, value) => {
    const item = published();
    const before = listingOf(item);

    item[field] = value;

    expect(listChangedSince(before, item)).toBe(true);
  });

  it('does not change with what no list shows', () => {
    const item = published();
    const before = listingOf(item);

    item.category = 'crm';

    expect(listChangedSince(before, item)).toBe(false);
  });

  it('does not change for an item never published', () => {
    const item = drafted();
    const before = listingOf(item);

    item.title = 'Another title';
    item.audience = 'all';

    expect(listChangedSince(before, item)).toBe(false);
  });

  it('does not change for an item archived, edited', () => {
    const item = { ...published(), status: 'ARCHIVED' };
    const before = listingOf(item);

    item.title = 'Another title';

    expect(listChangedSince(before, item)).toBe(false);
  });

  it('changes when an item is published', () => {
    const item = drafted();
    const before = listingOf(item);

    item.status = 'ACTIVE';
    item.activeVersion = { major: 1, minor: 0 };

    expect(listChangedSince(before, item)).toBe(true);
  });
});
