'use strict';

const {
  typeset,
  apostropheOf,
} = require('../../../packages/shared/text-rephrasing/typography.js');

describe('typeset: the non-breaking spaces', () => {
  it.each([
    ['Prêt ?', 'Prêt{nbsp}?'],
    ['Trois choses : un ; deux !', 'Trois choses{nbsp}: un{nbsp}; deux{nbsp}!'],
    ['« Merci »', '«{nbsp}Merci{nbsp}»'],
    ['à -30 % et 12 €', 'à -30{nbsp}% et 12{nbsp}€'],
    [
      '1 200 abonnés, 1 200 000 envois',
      '1{nbsp}200 abonnés, 1{nbsp}200{nbsp}000 envois',
    ],
    // The space before a marker, or inside it.
    ['{bold}Prêt{/bold} ?', '{bold}Prêt{/bold}{nbsp}?'],
    ['{bold}Prêt {/bold}?', '{bold}Prêt{nbsp}{/bold}?'],
  ])('%s', (text, expected) => {
    expect(typeset(text)).toBe(expected);
  });

  it.each([
    'Déjà{nbsp}: prêt',
    'Ready? Yes: go!',
    'Bonjour %%PRENOM%% et 12 %%NB%%',
    '{{ nom ? nom : "vous" }}, bonjour',
    '<%= a ? "1 200" : "l\'an" %>',
    "Voir https://exemple.fr/l'offre",
    'Rendez-vous le 12 2026',
  ])('leaves as it is: %s', (text) => {
    expect(typeset(text, '’')).toBe(text);
  });
});

describe('typeset: the apostrophes', () => {
  it('takes the form of the original', () => {
    expect(typeset("L'export d'un {bold}email{/bold}", '’')).toBe(
      'L’export d’un {bold}email{/bold}'
    );
    expect(typeset('L’export', "'")).toBe("L'export");
    expect(typeset("l'{bold}export{/bold}", '’')).toBe('l’{bold}export{/bold}');
    expect(typeset("l'{{nom}}", '’')).toBe('l’{{nom}}');
  });

  it('leaves the quotes that are not apostrophes', () => {
    expect(typeset("le mode 'expert'{nbsp}!", '’')).toBe(
      "le mode 'expert'{nbsp}!"
    );
  });

  it('changes none without a form to take', () => {
    expect(typeset("L'export", null)).toBe("L'export");
  });

  it('reads the form of the first text that has one', () => {
    expect(apostropheOf(['Bonjour', "l'export", 'l’email'])).toBe("'");
    expect(apostropheOf(['Bonjour', 'l’email'])).toBe('’');
    expect(apostropheOf(["l'export et l’email"])).toBeNull();
    expect(apostropheOf(['Bonjour'])).toBeNull();
    expect(apostropheOf(["{{ l'an }}"])).toBeNull();
  });
});
