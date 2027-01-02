'use strict';

const {
  languageOf,
  turnedFields,
} = require('../../../packages/shared/text-rephrasing/text-language.js');

const EN =
  'While you were away, we shipped {bold}a lot{/bold}. Read {link1}what’s new{/link1}.';
const FR =
  'Pendant votre absence, nous avons {bold}beaucoup{/bold} avancé. Lisez {link1}les nouveautés{/link1}.';

describe('languageOf', () => {
  it.each([
    ['fr', FR],
    ['en', EN],
    ['de', 'Ihre Entwürfe sind noch da und warten auf Sie.'],
    ['es', 'Tus borradores siguen aquí y puedes abrirlos con un clic.'],
    ['it', 'Le tue bozze sono ancora qui e puoi aprirle con un clic.'],
    ['nl', 'Je concepten staan er nog en wachten op je.'],
    ['pt', 'Os seus rascunhos ainda estão aqui e não foram apagados.'],
  ])('reads %s', (language, text) => {
    expect(languageOf(text)).toBe(language);
  });

  it.each([
    ['a button', 'Newsletter'],
    ['two words two languages share', 'Mode expert'],
    ['a language it does not know', 'Wersje robocze nadal na ciebie czekają.'],
    ['nothing', ''],
  ])('does not guess: %s', (_, text) => {
    expect(languageOf(text)).toBeNull();
  });

  it('reads neither the variables nor the addresses', () => {
    expect(
      languageOf('{% if you and the %} https://the.com/and/your/with')
    ).toBeNull();
  });
});

describe('languageOf: what an apostrophe cuts off', () => {
  it.each([
    "Today's deals: Mum's favourites",
    'Women’s shoes, men’s shoes',
    "Foto's, video's",
  ])('does not read a possessive as French: %s', (text) => {
    expect(languageOf(text)).toBeNull();
  });

  it('still reads the French words an apostrophe joins', () => {
    expect(languageOf("S'inscrire, s'informer")).toBe('fr');
    expect(languageOf('C’est l’été')).toBe('fr');
  });
});

describe('turnedFields', () => {
  const turned = (pairs) =>
    [
      ...turnedFields(
        pairs.map(([original, text], i) => ({ path: `f${i}`, original, text }))
      ),
    ].sort();

  it('names nothing when the language is kept', () => {
    expect(turned([[EN, 'We shipped a lot while you were away.']])).toEqual([]);
  });

  it('names a field that changed language', () => {
    expect(turned([[EN, FR]])).toEqual(['f0']);
  });

  it('names a button too short to tell with the text that changed around it', () => {
    expect(
      turned([
        [EN, FR],
        ['Book a demo', 'Réserver une démo'],
      ])
    ).toEqual(['f0', 'f1']);
  });

  it('keeps the field whose language held, next to one that changed', () => {
    expect(
      turned([
        [EN, FR],
        [
          'Your drafts are still there for you',
          'Your drafts wait for you here',
        ],
      ])
    ).toEqual(['f0']);
  });

  it('keeps each language of a bilingual block', () => {
    expect(
      turned([
        [EN, 'We shipped a lot while you were away.'],
        [FR, 'Nous avons beaucoup avancé pendant votre absence.'],
      ])
    ).toEqual([]);
  });

  it('keeps an English title whose original has possessives', () => {
    expect(
      turned([
        [
          "Today's deals: Mum's favourites",
          'The deals your mum will love today',
        ],
      ])
    ).toEqual([]);
  });

  it('names nothing when the original cannot be told', () => {
    expect(turned([['Newsletter', FR]])).toEqual([]);
  });
});
