/**
 * @jest-environment ./tests/helpers/node-globals-environment.js
 */
'use strict';

// list_mailings sorts by creation date or last update, newest first (#1804):
// "the last mailing", or the last of an author, is one call with a small
// page. The sort combines with the filters, and reads only what the user may
// read.

const harness = require('../../helpers/mcp-harness');
const f = require('../../helpers/mcp-fixtures');
const MailingSchema = require('../../../packages/server/mailing/mailing.schema.js');

const list = async (userId, args = {}) => {
  const client = await harness.connectAs(userId);
  return harness.answerOf(
    await client.callTool({ name: 'list_mailings', arguments: args })
  );
};
const idsOf = ({ mailings }) => mailings.map(({ id }) => id);

describe('sorting the mailings', () => {
  beforeEach(() => {
    harness.seed(f.SEED);
    // Created in an order their updates do not follow.
    harness.update('mailings', f.M_SCHEDULED, {
      createdAt: f.daysFrom(-1),
      updatedAt: f.daysFrom(-20),
    });
    harness.update('mailings', f.M_APPROVED, {
      createdAt: f.daysFrom(-40),
      updatedAt: f.daysFrom(0),
    });
    harness.update('mailings', f.M_NEWSLETTER, {
      createdAt: f.daysFrom(-5),
    });
    // Created after every other, in a workspace Frank may not read.
    harness.update('mailings', f.M_PROMO, { createdAt: f.daysFrom(0) });
  });
  afterEach(() => harness.disconnect());

  it('gives the last mailing created in one call', async () => {
    const answer = await list(f.FRANK, { sort: 'created', pageSize: 1 });

    expect(idsOf(answer)).toEqual([f.M_SCHEDULED]);
  });

  it('lists newest first by creation date', async () => {
    const answer = await list(f.FRANK, { sort: 'created', pageSize: 3 });

    expect(idsOf(answer)).toEqual([
      f.M_SCHEDULED,
      f.M_NEWSLETTER,
      expect.any(String),
    ]);
  });

  it('lists the oldest first when asked', async () => {
    const created = await list(f.FRANK, {
      sort: 'created',
      oldestFirst: true,
      pageSize: 1,
    });
    const updated = await list(f.FRANK, { oldestFirst: true, pageSize: 1 });

    expect(idsOf(created)).toEqual([f.M_APPROVED]);
    expect(idsOf(updated)).toEqual([f.M_SCHEDULED]);
  });

  it('sorts by last update, as without a sort', async () => {
    const sorted = await list(f.FRANK, { sort: 'updated', pageSize: 1 });
    const unsorted = await list(f.FRANK, { pageSize: 1 });

    expect(idsOf(sorted)).toEqual([f.M_APPROVED]);
    expect(idsOf(unsorted)).toEqual([f.M_APPROVED]);
  });

  it('combines with the filters: the last mailing of an author', async () => {
    // Wren's other mailing: updated last, created before Black Friday 2025.
    harness.update('mailings', f.M_DRAFT_PAST, {
      _user: f.WREN,
      author: 'Wren',
      createdAt: f.daysFrom(-10),
      updatedAt: f.daysFrom(1),
    });

    const created = await list(f.FRANK, {
      sort: 'created',
      author: 'wren',
      pageSize: 1,
    });
    const updated = await list(f.FRANK, { author: 'wren', pageSize: 1 });

    expect(idsOf(created)).toEqual([f.M_NEWSLETTER]);
    expect(idsOf(updated)).toEqual([f.M_DRAFT_PAST]);
  });

  it('combines with a part of the name, both ways', async () => {
    const newest = await list(f.FRANK, {
      sort: 'created',
      name: 'black friday',
    });
    const oldest = await list(f.FRANK, {
      sort: 'created',
      name: 'black friday',
      oldestFirst: true,
    });

    expect(idsOf(newest)).toEqual([f.M_NEWSLETTER, f.M_ARCHIVED]);
    expect(idsOf(oldest)).toEqual([f.M_ARCHIVED, f.M_NEWSLETTER]);
  });

  // A company's mailings, in a folder or a workspace, read in creation order
  // from an index, as they are in update order.
  it('has an index for each sort, by folder and by workspace', () => {
    const indexes = MailingSchema.indexes().map(([keys]) => keys);

    ['updatedAt', 'createdAt'].forEach((date) => {
      expect(indexes).toContainEqual({
        _company: 1,
        _parentFolder: 1,
        [date]: -1,
      });
      expect(indexes).toContainEqual({
        _company: 1,
        _workspace: 1,
        [date]: -1,
      });
    });
  });

  it('never gives a mailing the user may not read, however recent', async () => {
    const answer = await list(f.FRANK, { sort: 'created' });

    expect(idsOf(answer)).not.toContain(f.M_PROMO);
    expect(idsOf(answer)).not.toContain(f.M_OTHER);
  });

  it('says in its description how to find the latest mailing', async () => {
    const client = await harness.connectAs(f.FRANK);
    const { tools } = await client.listTools();
    const tool = tools.find(({ name }) => name === 'list_mailings');

    expect(tool.description).toMatch(/latest mailing/i);
    expect(tool.inputSchema.properties.sort.enum).toEqual([
      'updated',
      'created',
    ]);
  });
});
