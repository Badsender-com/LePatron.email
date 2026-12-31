'use strict';

/**
 * Acceptance tests of the rephrasing (epic #1926, ADR 0043): the text of a field as the
 * model reads it, and back.
 *
 * Seam: a pure module shared by the editor, which marks the text and writes
 * the version picked, and by the server, which checks what the model returned.
 * The model never sees an address: a link is a number.
 */

const LINKED =
  '<p>Profitez de <strong>-30 %</strong> sur <a href="https://example.com/lin?a=1&amp;b=2" style="color: #cc0000;">la collection lin</a></p>';

// Turned on by #1928 (marked text, checks and route)
describe.skip('rephrasing: the marked text of a field', () => {
  let toMarkedText;
  let toHtml;
  let brokenRule;
  let newFigures;

  beforeAll(() => {
    ({
      toMarkedText,
      toHtml,
      brokenRule,
      newFigures,
    } = require('../../../packages/shared/text-rephrasing/marked-text'));
  });

  describe('what the model reads', () => {
    it('marks the links by number and the bold, and shows no address', () => {
      expect(toMarkedText(LINKED).text).toBe(
        'Profitez de {bold}-30 %{/bold} sur {link1}la collection lin{/link1}'
      );
    });

    it('numbers the links in reading order, two to the same address apart', () => {
      const html =
        '<a href="https://example.com/a">Robes</a> et <a href="https://example.com/a">jupes</a>';
      expect(toMarkedText(html).text).toBe(
        '{link1}Robes{/link1} et {link2}jupes{/link2}'
      );
    });

    it('writes a line per paragraph, and a marker for a non-breaking space', () => {
      expect(
        toMarkedText('<p>L&rsquo;été arrive&nbsp;!</p><p>À demain</p>').text
      ).toBe('L’été arrive{nbsp}!\nÀ demain');
    });

    it('says when a style covers a few words only, and would be lost', () => {
      const partial =
        '<p>Les <span style="color: #cc0000;">soldes</span> commencent</p>';
      const whole =
        '<p><span style="color: #cc0000;">Les soldes commencent</span></p>';
      expect(toMarkedText(partial).losesStyle).toBe(true);
      expect(toMarkedText(whole).losesStyle).toBe(false);
      expect(toMarkedText(LINKED).losesStyle).toBe(false);
    });
  });

  describe('writing a version back', () => {
    it('puts each link back with its address and its look, wherever it moved', () => {
      expect(
        toHtml(
          '{link1}La collection lin{/link1} est à {bold}-30 %{/bold}',
          LINKED
        )
      ).toBe(
        '<p><a href="https://example.com/lin?a=1&amp;b=2" style="color: #cc0000;">La collection lin</a> est à <strong>-30 %</strong></p>'
      );
    });

    it('keeps a style that covers the whole field', () => {
      expect(
        toHtml(
          'Les soldes, c’est demain',
          '<p><span style="color: #cc0000;">Les soldes commencent demain</span></p>'
        )
      ).toBe(
        '<p><span style="color: #cc0000;">Les soldes, c’est demain</span></p>'
      );
    });

    it('gives an added line the look of the last paragraph', () => {
      expect(
        toHtml(
          'Un\nDeux\nTrois',
          '<p style="color: #111111;">A</p><p style="color: #222222;">B</p>'
        )
      ).toBe(
        '<p style="color: #111111;">Un</p><p style="color: #222222;">Deux</p><p style="color: #222222;">Trois</p>'
      );
    });

    it('writes a tag the model made up as text, never as HTML', () => {
      expect(toHtml('R&D <img src=x> !', '<p>Texte</p>')).toBe(
        '<p>R&amp;D &lt;img src=x&gt; !</p>'
      );
    });

    it('gives back the original for its own marked text', () => {
      expect(toHtml(toMarkedText(LINKED).text, LINKED)).toBe(LINKED);
    });
  });

  describe('the rules a version may break', () => {
    const ORIGINAL =
      'Bonjour {{prenom}}, voyez {link1}les robes{/link1} et {link2}les jupes{/link2}';

    it('accepts links and variables moved in the sentence', () => {
      expect(
        brokenRule(
          ORIGINAL,
          '{link2}Jupes{/link2} et {link1}robes{/link1} vous attendent, {{prenom}}'
        )
      ).toBeNull();
    });

    it.each([
      [
        'a link lost',
        'Bonjour {{prenom}}, voyez {link1}les robes{/link1}',
        'link',
      ],
      [
        'a link written twice',
        '{{prenom}} : {link1}robes{/link1}, {link1}robes{/link1}, {link2}jupes{/link2}',
        'link',
      ],
      [
        'a link made up',
        '{{prenom}} : {link1}robes{/link1}, {link2}jupes{/link2}, {link3}sacs{/link3}',
        'link',
      ],
      [
        'a link around nothing',
        '{{prenom}} : {link1} {/link1}, {link2}jupes{/link2}',
        'link',
      ],
      [
        'a link not closed',
        '{{prenom}} : {link1}robes, {link2}jupes{/link2}',
        'link',
      ],
      [
        'an address written in the text',
        '{{prenom}} : {link1}robes{/link1}, {link2}jupes{/link2}, https://example.com',
        'link',
      ],
      [
        'a variable lost',
        'Voyez {link1}les robes{/link1} et {link2}les jupes{/link2}',
        'variable',
      ],
      [
        'a variable changed',
        '{{nom}} : {link1}robes{/link1}, {link2}jupes{/link2}',
        'variable',
      ],
      [
        'bold the original had not',
        '{bold}{{prenom}}{/bold} : {link1}robes{/link1}, {link2}jupes{/link2}',
        'bold',
      ],
    ])('refuses %s', (_, version, rule) => {
      expect(brokenRule(ORIGINAL, version)).toBe(rule);
    });

    it('lets the bold move to other words, or go', () => {
      const bold = 'Les {bold}soldes{/bold} commencent demain';
      expect(
        brokenRule(bold, '{bold}Demain{/bold}, place aux soldes')
      ).toBeNull();
      expect(brokenRule(bold, 'Demain, place aux soldes')).toBeNull();
    });
  });

  describe('the figures a version adds', () => {
    it('names those found neither in the text nor in what the user wrote', () => {
      expect(
        newFigures('Jusqu’à -50 % dès 60 € avant le 12 mars', [
          'Des remises jusqu’au 12 mars',
          'Précise que la livraison est offerte dès 60 €',
        ])
      ).toEqual(['50']);
    });

    it('does not take the number of a link for a figure', () => {
      expect(
        newFigures('{link1}Voir les robes{/link1}', ['Les robes'])
      ).toEqual([]);
    });
  });
});
