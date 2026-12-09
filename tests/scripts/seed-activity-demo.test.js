'use strict';

// The dev seed of the Activity page (scripts/seed-activity-demo.js): what it
// refuses, and the shape of the data set it writes. The writing itself runs
// against the local dev database only, never in a test.

const {
  assertSafeTarget,
  buildDataset,
  PROFILES,
  GONE_PROFILE,
  SEED_EMAIL,
} = require('../../scripts/seed-activity-demo.js');

describe('the target of the Activity dev seed', () => {
  it.each([
    'mongodb://localhost:27017/lepatron',
    'mongodb://127.0.0.1:27017/lepatron',
    'mongodb://user:secret@localhost:27017/lepatron?authSource=admin',
  ])('accepts %s', (uri) => {
    expect(() =>
      assertSafeTarget({ nodeEnv: 'development', uri })
    ).not.toThrow();
  });

  it.each([
    'mongodb://db.example.net:27017/lepatron',
    'mongodb://localhost:27017,db.example.net:27017/lepatron',
    'mongodb+srv://cluster.example.net/lepatron',
    '',
    undefined,
  ])('refuses %s', (uri) => {
    expect(() => assertSafeTarget({ nodeEnv: 'development', uri })).toThrow(
      /not on localhost/
    );
  });

  it('refuses production, even on localhost', () => {
    expect(() =>
      assertSafeTarget({
        nodeEnv: 'production',
        uri: 'mongodb://localhost:27017/lepatron',
      })
    ).toThrow(/production/);
  });
});

describe('the data set of the Activity dev seed', () => {
  const now = new Date('2026-11-30T10:00:00Z');
  const data = buildDataset({ now });

  it('is the same every time', () => {
    expect(buildDataset({ now })).toEqual(data);
  });

  it('has ESP exports that vary: several ESP types, profiles, authors, templates and campaign shapes, a profile that is gone and a long campaign', () => {
    const exported = data.emails.filter(({ exports }) => exports);
    const entries = exported.flatMap(({ exports }) => exports);
    expect(exported.length).toBeGreaterThanOrEqual(8);
    // An email sent to two profiles keeps one row per export.
    expect(exported.some(({ exports }) => exports.length === 2)).toBe(true);
    const typeOf = (key) =>
      PROFILES.find((profile) => profile.key === key)?.type;
    const types = new Set(entries.map(({ profile }) => typeOf(profile)));
    expect(types.has(undefined)).toBe(true); // the profile that is gone
    types.delete(undefined);
    expect(types.size).toBeGreaterThanOrEqual(3);
    expect(entries.some(({ profile }) => profile === GONE_PROFILE)).toBe(true);
    expect(new Set(entries.map(({ profile }) => profile)).size).toBeGreaterThan(
      3
    );
    expect(new Set(exported.map(({ author }) => author)).size).toBeGreaterThan(
      2
    );
    expect(
      new Set(exported.map(({ template }) => template)).size
    ).toBeGreaterThan(1);
    expect(entries.some(({ campaign }) => typeof campaign === 'number')).toBe(
      true
    );
    expect(entries.some(({ campaign }) => /^C-/.test(String(campaign)))).toBe(
      true
    );
    expect(entries.some(({ campaign }) => String(campaign).length > 24)).toBe(
      true
    );
    // Every ESP profile the seed names has a type the app can name.
    PROFILES.forEach(({ type }) =>
      expect(['SENDINBLUE', 'ACTITO', 'DSC', 'ADOBE']).toContain(type)
    );
  });

  it('marks every name it writes', () => {
    [...data.emails, ...data.blocks].forEach(({ name }) =>
      expect(name).toMatch(/^\[seed\]/)
    );
    data.logs.forEach(({ query }) => expect(query).toMatch(/^\[seed\]/));
  });

  it('seeds only the errors a failed call leaves: no 2xx, no secret, some without a user', () => {
    data.logs.forEach(({ status, body }) => {
      expect(status).toBeGreaterThanOrEqual(400);
      expect(body).not.toMatch(/token|secret|password|bearer/i);
    });
    expect(new Set(data.logs.map(({ status }) => status))).toEqual(
      new Set([400, 401, 403, 429, 500, 502, 503])
    );
    expect(data.logs.filter(({ user }) => user === null)).toHaveLength(3);
    data.logs
      .filter(({ user }) => user !== null)
      .forEach(({ user }) => expect(typeof user).toBe('string'));
  });

  it('has a light, uneven volume over 14 months, with an empty month and a peak', () => {
    expect(data.emails.length).toBeGreaterThanOrEqual(40);
    expect(data.emails.length).toBeLessThanOrEqual(80);
    expect(data.blocks.length).toBeGreaterThanOrEqual(8);
    expect(data.blocks.length).toBeLessThanOrEqual(15);
    expect(data.logs.length).toBeGreaterThanOrEqual(20);
    expect(data.logs.length).toBeLessThanOrEqual(40);
    const perMonth = Object.fromEntries(data.months.map((m) => [m, 0]));
    data.emails.forEach(({ createdAt }) => {
      perMonth[createdAt.toISOString().slice(0, 7)] += 1;
    });
    expect(data.months).toHaveLength(14);
    const counts = Object.values(perMonth);
    expect(counts).toContain(0);
    expect(Math.max(...counts)).toBeGreaterThan(10);
  });

  it('never dates anything in the future', () => {
    [
      ...data.emails,
      ...data.blocks,
      ...data.logs,
      ...data.signIns,
    ].forEach(({ createdAt }) =>
      expect(createdAt.getTime()).toBeLessThanOrEqual(now.getTime())
    );
  });

  it('has several active users that change from one month to the next', () => {
    const perMonth = {};
    data.signIns.forEach(({ user, createdAt }) => {
      const month = createdAt.toISOString().slice(0, 7);
      (perMonth[month] = perMonth[month] || new Set()).add(user);
    });
    const sizes = Object.values(perMonth).map((users) => users.size);
    expect(sizes.length).toBe(6);
    expect(new Set(sizes).size).toBeGreaterThan(2);
  });

  it('has comments and decisions by several authors on seeded emails, over twelve months, none in the future', () => {
    const { comments, emails, months } = data;
    expect(comments.length).toBeGreaterThan(10);
    expect(new Set(comments.map((c) => c.author)).size).toBeGreaterThan(2);
    expect(comments.some((c) => c.decision)).toBe(true);
    const names = new Set(emails.map((email) => email.name));
    comments.forEach((c) => {
      expect(c.text.startsWith('[seed]')).toBe(true);
      expect(names.has(c.email)).toBe(true);
      expect(c.createdAt.getTime()).toBeLessThanOrEqual(now.getTime());
    });
    // They reach months before the first sign-in, which only they and the
    // emails and blocks give active users.
    const first = Math.min(...data.signIns.map((e) => e.createdAt.getTime()));
    expect(comments.some((c) => c.createdAt.getTime() < first)).toBe(true);
    expect(months).toHaveLength(14);
  });

  it('uses only example.com addresses for its users', () => {
    expect('seed-writer@example.com').toMatch(SEED_EMAIL);
    expect('seed-writer@client.example.net').not.toMatch(SEED_EMAIL);
  });
});
