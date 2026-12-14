'use strict';

// The difference a draft makes with the active version (ADR 0014): a diff
// of lines, field by field and in order, bounded in size.

const {
  draftDiff,
  differs,
  MAX_LINES,
} = require('../../../packages/server/mcp/mcp-draft-diff.js');

const lines = (count, prefix) =>
  Array.from({ length: count }, (_, i) => `${prefix}${i}`).join('\n');

describe('the difference of a draft', () => {
  it('shows a moved line where it left and where it went', () => {
    const diff = draftDiff(
      { body: 'Intro\nFirst\nSecond\nEnd' },
      { body: 'Intro\nSecond\nFirst\nEnd' },
      ['body']
    );

    expect(diff.split('\n')).toEqual([
      '@@ body',
      '  Intro',
      '- First',
      '  Second',
      '+ First',
      '  End',
    ]);
  });

  // The order of the consumed expertises is the order a task skill reads
  // them in (ADR 0013).
  it('shows a list put in another order', () => {
    const diff = draftDiff(
      { consumedExpertiseIds: ['a.one', 'b.two'] },
      { consumedExpertiseIds: ['b.two', 'a.one'] },
      ['consumedExpertiseIds']
    );

    expect(diff).toMatch(/^@@ consumedExpertiseIds\n/);
    expect(diff).toMatch(/^- a\.one$/m);
    expect(diff).toMatch(/^\+ a\.one$/m);
  });

  it('says nothing of a field that does not change, nor of blank lines', () => {
    expect(
      draftDiff(
        { body: 'Same', procedure: 'One' },
        { body: 'Same', procedure: '\nOne\n\n' },
        ['body', 'procedure']
      )
    ).toBe('');
  });

  it('adds every line when nothing is published', () => {
    expect(draftDiff(null, { body: 'One\n\nTwo' }, ['body'])).toBe(
      '@@ body\n+ One\n+ Two'
    );
  });

  it('keeps one unchanged line around a change, and leaves the rest out', () => {
    const before = lines(10, 'line ');
    const after = before.replace('line 5', 'changed');

    expect(draftDiff({ body: before }, { body: after }, ['body'])).toBe(
      [
        '@@ body',
        '  …',
        '  line 4',
        '- line 5',
        '+ changed',
        '  line 6',
        '  …',
      ].join('\n')
    );
  });

  it(`keeps ${MAX_LINES} lines, and says how many more there are`, () => {
    const diff = draftDiff(
      { body: lines(300, 'old '), procedure: 'a' },
      { body: lines(300, 'new '), procedure: 'b' },
      ['body', 'procedure']
    );

    const shown = diff.split('\n');
    expect(shown).toHaveLength(MAX_LINES + 1);
    // 1 + 600 lines for the body, 3 for the procedure.
    expect(shown[MAX_LINES]).toBe(`… ${604 - MAX_LINES} more lines`);
  });

  it('cuts a long line', () => {
    const diff = draftDiff({ body: 'a' }, { body: 'b'.repeat(5000) }, ['body']);

    expect(diff.length).toBeLessThan(400);
    expect(diff).toMatch(/…$/);
  });

  // A long line changed past its cut: both sides cut alike around the
  // first difference, so the person sees what changes.
  it('shows a change made past the cut of a long line', () => {
    const start = `3. ${'Rédige trois objets, chacun sur un angle. '.repeat(
      5
    )}`;
    const end = ' Donne-leur un nom court.';
    const diff = draftDiff(
      { skillBody: `${start}${end}` },
      {
        skillBody: `${start} Écris-les dans la langue de l’utilisateur.${end}`,
      },
      ['skillBody']
    );

    const [, removed, added] = diff.split('\n');
    expect(start.length).toBeGreaterThan(200);
    expect(added).toContain('Écris-les dans la langue de l’utilisateur.');
    expect(removed).not.toContain('Écris-les');
    expect(removed.slice(2, 60)).toBe(added.slice(2, 60));
  });

  // The start of the line says which step changed; neither cut falls
  // within a word.
  it('keeps the start of a long line cut, and cuts between words', () => {
    const start = `3. ${'Rédige trois objets, chacun sur un angle. '.repeat(
      5
    )}`;
    const end = ' Donne-leur un nom court.';
    const diff = draftDiff(
      { skillBody: `${start}${end}` },
      { skillBody: `${start} Écris-les dans la langue.${end}` },
      ['skillBody']
    );

    const [, removed, added] = diff.split('\n');
    expect(removed).toMatch(/^- 3\. Rédige trois… [^ …]/);
    expect(added).toMatch(/^\+ 3\. Rédige trois… [^ …]/);
    const shown = added.slice(added.indexOf('… ') + 2);
    expect(`${start} Écris-les`).toContain(` ${shown.split(' ')[0]} `);
    expect(added.length).toBeLessThanOrEqual(2 + 200 + 2);
  });

  it('cuts a long line changed early from its start', () => {
    const tail = 'x'.repeat(400);
    const diff = draftDiff(
      { body: `Avant ${tail}` },
      { body: `Après ${tail}` },
      ['body']
    );

    expect(diff.split('\n').slice(1)).toEqual([
      `- Avant ${'x'.repeat(194)}…`,
      `+ Après ${'x'.repeat(194)}…`,
    ]);
  });

  // A lone half of a character written in two UTF-16 units is no character:
  // a cut never leaves one.
  const loneHalf = /[\uD800-\uDBFF](?![\uDC00-\uDFFF])|(?:[^\uD800-\uDBFF]|^)[\uDC00-\uDFFF]/;

  it('never cuts an emoji in two at the end of a line', () => {
    const diff = draftDiff(
      { body: 'a' },
      { body: `${'x'.repeat(199)}${'😀'.repeat(10)}` },
      ['body']
    );

    expect(diff).not.toMatch(loneHalf);
    expect(diff).toContain(`+ ${'x'.repeat(199)}…`);
  });

  it('never cuts an emoji in two where a long line changed far in is cut', () => {
    const emojis = '😀'.repeat(200);
    const diff = draftDiff(
      { body: `${emojis}avant` },
      { body: `${emojis}après` },
      ['body']
    );

    const [, removed, added] = diff.split('\n');
    expect(diff).not.toMatch(loneHalf);
    expect(removed).toMatch(/avant$/);
    expect(added).toMatch(/après$/);
  });

  // An address, a token: no space to cut between words, so the cut falls
  // within the word, the change shown all the same.
  it('cuts a long line without spaces within its word, the change shown', () => {
    const word = 'a'.repeat(300);
    const diff = draftDiff(
      { body: `${word}-avant` },
      { body: `${word}-apres` },
      ['body']
    );

    const [, removed, added] = diff.split('\n');
    expect(removed).toMatch(/^- a{20}… a+-avant$/);
    expect(added).toMatch(/^\+ a{20}… a+-apres$/);
    expect(added.length).toBeLessThanOrEqual(2 + 200);
  });

  it('shows what a long line gains when the line removed is its start', () => {
    const start = `3. ${'Rédige trois objets, chacun sur un angle. '.repeat(
      6
    )}`.trimEnd();
    const diff = draftDiff(
      { skillBody: start },
      { skillBody: `${start} Écris-les dans la langue de l’utilisateur.` },
      ['skillBody']
    );

    const [, removed, added] = diff.split('\n');
    expect(start.length).toBeGreaterThan(200);
    expect(removed).toMatch(/^- 3\. Rédige trois… .*sur un angle\.$/);
    expect(added).toMatch(
      /^\+ 3\. Rédige trois… .*Écris-les dans la langue de l’utilisateur\.$/
    );
    expect(removed.slice(2, 60)).toBe(added.slice(2, 60));
  });

  // Four fields of 50 000 characters, every line changed: the diff of each
  // stops at its bound instead of comparing every line with every other.
  it('stays bounded when every line of large fields changes', () => {
    const big = (prefix) => lines(8000, prefix);
    const fields = ['a', 'b', 'c', 'd'];
    const diff = draftDiff(
      Object.fromEntries(fields.map((f) => [f, big(`${f}-old-`)])),
      Object.fromEntries(fields.map((f) => [f, big(`${f}-new-`)])),
      fields
    );

    expect(diff.split('\n')).toHaveLength(MAX_LINES + 1);
    expect(diff).toMatch(/… \d+ more lines$/);
  });

  // The diff leaves spaces and blank lines out; whether they changed is told
  // apart from no change at all.
  it('tells a change of blank lines from none', () => {
    const fields = ['body'];

    expect(differs({ body: 'One' }, { body: 'One\n\n' }, fields)).toBe(true);
    expect(differs({ body: 'One' }, { body: 'One' }, fields)).toBe(false);
    expect(differs(null, { body: '' }, fields)).toBe(false);
  });
});
