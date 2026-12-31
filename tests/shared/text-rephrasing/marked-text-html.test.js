'use strict';

/**
 * The rephrasing (ADR 0043) over the HTML the editor really writes: line
 * breaks, lists, nested styles, variables as entities.
 */

const {
  toMarkedText,
  toHtml,
  brokenRule,
} = require('../../../packages/shared/text-rephrasing/marked-text');

describe('rephrasing: the HTML of the editor', () => {
  it.each([
    ['a plain text', 'J’en profite'],
    ['line breaks', 'Bonjour,<br>les soldes<br><br>commencent'],
    ['a line break at the end', '<p>Bonjour<br></p>'],
    [
      'an empty paragraph between two',
      '<p>Un</p><p><br></p><p>&nbsp;</p><p>Deux</p>',
    ],
    ['a list', '<p>Au choix :</p><ul><li>Robes</li><li>Jupes</li></ul>'],
    [
      'a button, its look inside its link',
      '<a href="https://a.b" style="color: #000;"><span style="color: #fff;">J’en profite</span></a>',
    ],
    ['a style around lines', '<span style="color: #c00;">Un<br>Deux</span>'],
    [
      'bold with a style of its own',
      '<p>Dès <strong style="color: #c00;">10&nbsp;€</strong> !</p>',
    ],
    ['a link in bold', '<p>Voir <a href="#a"><strong>ici</strong></a> !</p>'],
    [
      'a variable written with entities',
      '<p>Bonjour &lt;%= profile.name &amp;&amp; "x" %&gt;, merci</p>',
    ],
    ['an ampersand', '<p>R&amp;D</p>'],
  ])('writes %s back as it was', (_, html) => {
    const { text, supported } = toMarkedText(html);
    expect(supported).toBe(true);
    expect(brokenRule(text, text)).toBeNull();
    expect(toHtml(text, html)).toBe(html);
  });

  it('drops the paragraphs a shorter version no longer fills', () => {
    expect(toHtml('Un seul', '<p>A</p><p><br></p><p>B</p>')).toBe(
      '<p>Un seul</p>'
    );
    expect(toHtml('Un seul', 'A<br>B')).toBe('Un seul');
  });

  it('adds a line break where the text has no paragraph, an item to a list', () => {
    expect(toHtml('Un\nDeux', 'A')).toBe('Un<br>Deux');
    expect(toHtml('Un\n\nDeux', '<ul><li>A</li></ul>')).toBe(
      '<ul><li>Un</li><li>Deux</li></ul>'
    );
  });

  it('reads one link over two lines as one', () => {
    const html = '<a href="#a">Robes<br>et jupes</a>';
    const { text } = toMarkedText(html);
    expect(text).toBe('{link1}Robes\net jupes{/link1}');
    expect(toHtml(text, html)).toBe(
      '<a href="#a">Robes</a><br><a href="#a">et jupes</a>'
    );
  });

  it('collapses the spaces of the source', () => {
    expect(toMarkedText('<p>\n  Les\n  <b>soldes </b>\n</p>\n').text).toBe(
      'Les {bold}soldes{/bold}'
    );
  });

  it.each([
    ['an image in the text', '<p>Voir <img src="a.png"> ici</p>'],
    ['a table', '<table><tr><td>A</td></tr></table>'],
    ['a marker already written in the text', '<p>Tapez {bold} ici</p>'],
    ['a variable cut by a tag', '<p>{{<b>prenom</b>}}</p>'],
  ])('says it cannot stand for %s', (_, html) => {
    expect(toMarkedText(html).supported).toBe(false);
  });

  it('tells a variable named as a marker from the marker', () => {
    const variable = ['$', '{link1}'].join('');
    const { text, supported } = toMarkedText(`<b>{{bold}}</b> et ${variable}`);
    expect(supported).toBe(true);
    expect(text).toBe(`{bold}{{bold}}{/bold} et ${variable}`);
  });

  it('counts an italic or a wrapper around a few words, not a bare one', () => {
    expect(toMarkedText('<p>Un <em>mot</em></p>').losesStyle).toBe(true);
    expect(toMarkedText('<p>Un <span>mot</span></p>').losesStyle).toBe(false);
  });

  it('accepts the address the original already showed, at the end of a sentence', () => {
    expect(
      brokenRule('Allez sur www.exemple.fr', 'C’est sur www.exemple.fr.')
    ).toBeNull();
  });

  it('refuses half a variable', () => {
    expect(brokenRule('Bonjour', 'Bonjour {{')).toBe('variable');
  });

  it('refuses an empty version', () => {
    expect(brokenRule('Bonjour', ' {nbsp}')).toBe('empty');
  });
});

describe('the text of a field: what the review of the rephrasing found', () => {
  const back = (html) => toHtml(toMarkedText(html).text, html);

  it.each([
    [
      'a dollar after a non-breaking space',
      '<p>Dès 50&nbsp;$&nbsp;de rabais</p>',
    ],
    [
      'a dollar at the end of the bold',
      '<p>Dès <strong>50&nbsp;$</strong> ici</p>',
    ],
    ['a brace before a non-breaking space', '<p>Un {&nbsp;signe</p>'],
    ['a variable that holds a sign', '<p><% if (a > b) { %>oui<% } %></p>'],
    ['a variable with two spaces', '<p>Bonjour <%=  prenom %></p>'],
  ])('comes back as it was: %s', (name, html) => {
    expect(toMarkedText(html).supported).toBe(true);
    expect(back(html)).toBe(html);
  });

  it.each([
    [
      'two words of a variable stuck',
      '{% if vip %}A{% endif %}',
      '{% ifvip %}A{% endif %}',
    ],
    [
      'a condition closed before it opens',
      '{% if vip %}A{% endif %}',
      '{% endif %}A{% if vip %}',
    ],
    ['a marker that does not exist', 'Bonjour', '{italic}Bonjour{/italic}'],
    ['a marker in capitals', '{bold}Bonjour{/bold}', '{BOLD}Bonjour{/BOLD}'],
  ])('refuses %s', (name, original, version) => {
    expect(brokenRule(original, version)).toBe('variable');
  });

  it('accepts a variable whose inner spaces alone changed', () => {
    expect(brokenRule('Bonjour {{ nom }}', 'Salut {{nom}}')).toBeNull();
  });

  it('writes such a variable as the source had it', () => {
    const html = '<p>Bonjour <%= name %></p>';
    const version = 'Salut <%=name%>';
    expect(brokenRule(toMarkedText(html).text, version)).toBeNull();
    expect(toHtml(version, html)).toBe('<p>Salut <%= name %></p>');
    // Written both ways in the source: each keeps its own.
    const both = '<p>{{ a }} et {{a}}</p>';
    expect(back(both)).toBe(both);
  });

  it.each([
    ['the bold', '{bold}Hey{/bold} {{name}}', 'Yo {{na{bold}me}}{/bold}'],
    ['a link', '{link1}Voir{/link1} {{name}}', '{{na{link1}me}} voir{/link1}'],
    ['a line break', 'Bonjour {{ name }}', 'Bonjour {{\nname }}'],
  ])('refuses a variable cut by %s', (name, original, version) => {
    expect(brokenRule(original, version)).toBe('variable');
  });

  describe('an address shown in the text', () => {
    const SHOWN = 'Voir https://www.exemple.fr/offre-ete, puis {{nom}}';

    it.each([
      ['cut', 'Voir https://www.exemple.fr/offre, puis {{nom}}'],
      ['lost', 'Voir notre site, puis {{nom}}'],
    ])('is refused once %s', (name, version) => {
      expect(brokenRule(SHOWN, version)).toBe('link');
    });

    it('may move, whatever follows it', () => {
      expect(
        brokenRule(
          SHOWN,
          '{{nom}}, voyez « https://www.exemple.fr/offre-ete ».'
        )
      ).toBeNull();
      expect(
        brokenRule(SHOWN, '{{nom}} (https://www.exemple.fr/offre-ete) !')
      ).toBeNull();
    });

    it('may hold a variable spaced otherwise', () => {
      expect(
        brokenRule('www.exemple.fr/{{ id }}', 'Ici : www.exemple.fr/{{id}}')
      ).toBeNull();
    });
  });
});
