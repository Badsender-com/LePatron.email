/**
 * @jest-environment ./tests/helpers/node-globals-environment.js
 */
'use strict';

// list_changes gives whoever manages the platform the id to fetch a feature
// skill not marked for assistants (ADR 0037, epic #1805), in the connected
// company's catalog, and to nothing else.

const harness = require('../../helpers/mcp-harness');
const f = require('../../helpers/mcp-fixtures');
const s = require('../../helpers/mcp-catalog-changes-seed');
const k = require('../../helpers/mcp-feature-skill-seed');

const { SEED } = k;

const call = async (client, name, args) =>
  harness.answerOf(await client.callTool({ name, arguments: args }));
const asConsultant = () =>
  harness.connectAs(f.ALICE, { group: f.PLATFORM_GROUP });
const asConsultantOfClient = () =>
  harness.connectAs(f.ALICE, { group: f.CLIENT_GROUP });

describe('the fetch id of a feature skill in list_changes', () => {
  beforeEach(() => harness.seed(SEED));
  afterEach(() => harness.disconnect());

  describe('list_changes gives a super admin the id to fetch a feature skill', () => {
    it('lists a feature skill with its fetch id, no resource, and that id reads it', async () => {
      const client = await asConsultant();
      const { changes } = await call(client, 'list_changes', {
        since: '2026-11-01',
        until: '2026-11-30',
      });
      const change = changes.find((c) => c.id === k.SUBJECT_LINES);

      expect(change.fetchId).toBe(`skill:${k.SUBJECT_LINES}`);
      expect(change.uri).toBeUndefined();
      expect(
        (await call(client, 'fetch', { id: change.fetchId })).text
      ).toContain('Brief: {{prompt}}');
    });

    it('gives a task skill published then withdrawn from a client company no fetch id, through that company’s connection', async () => {
      const WITHDRAWN = 'qc.withdrawn-task';
      harness.seed({
        ...SEED,
        skills: [
          ...SEED.skills,
          s.skill(
            WITHDRAWN,
            'Withdrawn task',
            [
              s.version('1.0', 'ACTIVE', {
                activatedAt: new Date('2026-11-05T08:00:00Z'),
              }),
            ],
            {
              audience: 'platform',
              audienceHistory: [
                s.opened('2026-11-05T09:00:00Z'),
                s.closed('2026-11-12T09:00:00Z'),
              ],
            }
          ),
        ],
      });

      const { changes } = await call(
        await asConsultantOfClient(),
        'list_changes',
        { since: '2026-11-01', until: '2026-11-30' }
      );
      const told = changes.filter((c) => c.id === WITHDRAWN);

      expect(told.map((c) => c.change)).toEqual(
        expect.arrayContaining(['created', 'withdrawn'])
      );
      told.forEach((change) => {
        expect(change).not.toHaveProperty('fetchId');
        expect(change).not.toHaveProperty('uri');
      });
    });

    it('gives a feature skill marked for assistants a resource, no fetch id', async () => {
      const { changes } = await call(await asConsultant(), 'list_changes', {
        since: '2026-10-01',
        until: '2026-11-30',
      });
      const change = changes.find((c) => c.id === k.SPELLING);

      expect(change.uri).toBe(`lepatron://skills/${k.SPELLING}`);
      expect(change).not.toHaveProperty('fetchId');
    });
  });
});
