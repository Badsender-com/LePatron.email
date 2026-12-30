/**
 * @jest-environment jsdom
 */
'use strict';

/**
 * Acceptance tests of the mailbox summary simulation (epic #1879, ADR 0042):
 * the email reading the editor sends.
 *
 * The code reads the email as a mailbox does, from the editor's rendering, so
 * that the model only simulates: what is read and what is not, where each
 * block sits, which button is the main one. Seam: a pure function over the
 * rendering, where each block is rendered under `ko_<block>_<n>` and each
 * editable text carries the id `ko_<block>_<n>_<field>`.
 */

let readEmail;

function render(html) {
  document.body.innerHTML = `<div id="main-wysiwyg-area">${html}</div>`;
  return document.getElementById('main-wysiwyg-area');
}

const field = (block, name, html, tag = 'p', attrs = '') =>
  `<${tag} id="${block}_${name}" contenteditable="true" ${attrs}>${html}</${tag}>`;

const SUBJECT = '-20 % sur une sélection de manteaux';
const PREHEADER = 'Jusqu’au dimanche 7 mars';

// Case F of the recette: the offer, then the button, then its conditions.
const CONDITION_AFTER_BUTTON = `
  <div id="ko_headerBlock_1">
    <a href="#">Version web</a>
    <img src="logo.png" alt="Maison Lumen">
  </div>
  <div id="ko_coverBlock_2">
    ${field(
      'ko_coverBlock_2',
      'titleText',
      '-20 % sur une sélection de manteaux',
      'h2'
    )}
    ${field('ko_coverBlock_2', 'buttonText', 'Je commande', 'a')}
    ${field(
      'ko_coverBlock_2',
      'textText',
      'Avec le code LUMEN20, dès 100 € d’achat, jusqu’au dimanche 7 mars.'
    )}
  </div>
  <div id="ko_footerBlock_3">
    <p>Pour ne plus recevoir nos emails, désabonnez-vous.</p>
  </div>`;

function loadReadEmail() {
  // Required here, not at the top of the file: the module doesn't exist
  // until #1881 ships it, and a top-level require would break the suite.
  ({
    readEmail,
  } = require('../../../packages/editor/src/js/ext/mailbox-summary/email-reading'));
}

// Turned on by #1881 (run the simulation and read the four summaries)
describe('editor: the email reading, its read text', () => {
  beforeAll(loadReadEmail);

  it('carries the subject and the preheader apart from the blocks', () => {
    const reading = readEmail(render(CONDITION_AFTER_BUTTON), {
      subject: SUBJECT,
      preheader: PREHEADER,
    });
    expect(reading.subject).toBe(SUBJECT);
    expect(reading.preheader).toBe(PREHEADER);
  });

  it('lists the read text of the body in reading order, each block with its role', () => {
    const reading = readEmail(render(CONDITION_AFTER_BUTTON), {
      subject: SUBJECT,
      preheader: PREHEADER,
    });
    const body = reading.blocks.filter((block) => block.area === 'body');
    expect(body.map(({ role, text }) => ({ role, text }))).toEqual([
      { role: 'title', text: '-20 % sur une sélection de manteaux' },
      { role: 'button', text: 'Je commande' },
      {
        role: 'text',
        text:
          'Avec le code LUMEN20, dès 100 € d’achat, jusqu’au dimanche 7 mars.',
      },
    ]);
    expect(body.every((block) => block.read)).toBe(true);
  });

  it('leaves out a text the rendering hides and a text left at the template sample', () => {
    const root = render(`
      <div id="ko_coverBlock_2">
        ${field('ko_coverBlock_2', 'titleText', 'Affiché', 'h2')}
        <div style="display: none">${field(
          'ko_coverBlock_2',
          'subtitleText',
          'Caché'
        )}</div>
        ${field('ko_coverBlock_2', 'buttonText', 'CALL TO ACTION', 'a')}
      </div>`);
    const reading = readEmail(root, {
      sampleFor: (_type, name) =>
        name === 'buttonText' ? 'CALL TO ACTION' : undefined,
    });
    expect(reading.blocks.map((block) => block.text)).toEqual(['Affiché']);
  });

  it('carries no subject or preheader the email does not have', () => {
    const reading = readEmail(render(CONDITION_AFTER_BUTTON), {});
    expect(reading).not.toHaveProperty('subject');
    expect(reading).not.toHaveProperty('preheader');
  });
});

// Turned on by #1882 (what is not read and where each block sits)
describe('editor: the email reading, what is not read and where', () => {
  beforeAll(loadReadEmail);

  it('reads the header and the footer of the template, text of their own included, and marks them', () => {
    const reading = readEmail(render(CONDITION_AFTER_BUTTON), {});
    expect(
      reading.blocks
        .filter((block) => block.area !== 'body' && block.read)
        .map(({ area, text }) => ({ area, text }))
    ).toEqual([
      { area: 'header', text: 'Version web' },
      {
        area: 'footer',
        text: 'Pour ne plus recevoir nos emails, désabonnez-vous.',
      },
    ]);
  });

  it('marks an image as not read, with its alternative text', () => {
    const reading = readEmail(render(CONDITION_AFTER_BUTTON), {});
    expect(reading.blocks.filter((block) => block.role === 'image')).toEqual([
      expect.objectContaining({
        role: 'image',
        area: 'header',
        read: false,
        alt: 'Maison Lumen',
      }),
    ]);
  });

  it('keeps an image without alternative text, with an empty one', () => {
    const root = render(`
      <div id="ko_imageBlock_1"><img src="offre.jpg" alt=""></div>
      <div id="ko_textBlock_2">${field(
        'ko_textBlock_2',
        'textText',
        'Bonjour'
      )}</div>`);
    expect(readEmail(root, {}).blocks[0]).toEqual(
      expect.objectContaining({ role: 'image', read: false, alt: '' })
    );
  });

  it('marks an image a link wraps as a linked image, never as a read button', () => {
    const root = render(`
      <div id="ko_imageBlock_1">
        <a href="https://example.com/manteaux"><img src="bouton.png" alt="Je commande"></a>
      </div>
      <div id="ko_textBlock_2">${field(
        'ko_textBlock_2',
        'textText',
        'Bonjour'
      )}</div>`);
    const [image] = readEmail(root, {}).blocks;
    expect(image).toEqual(
      expect.objectContaining({ role: 'image', read: false, linked: true })
    );
    expect(readEmail(root, {}).blocks.some((block) => block.main)).toBe(false);
  });

  it('takes the first button of the body as the main one, and the others as competing actions', () => {
    const root = render(`
      <div id="ko_headerBlock_1">${field(
        'ko_headerBlock_1',
        'buttonText',
        'Mon compte',
        'a'
      )}</div>
      <div id="ko_coverBlock_2">
        ${field('ko_coverBlock_2', 'titleText', 'Les manteaux', 'h2')}
        ${field('ko_coverBlock_2', 'buttonText', 'Je commande', 'a')}
      </div>
      <div id="ko_articleBlock_3">${field(
        'ko_articleBlock_3',
        'buttonText',
        'Je lis le guide',
        'a'
      )}</div>`);
    const buttons = readEmail(root, {}).blocks.filter(
      (block) => block.role === 'button'
    );
    expect(buttons.map(({ text, main }) => ({ text, main: !!main }))).toEqual([
      { text: 'Mon compte', main: false },
      { text: 'Je commande', main: true },
      { text: 'Je lis le guide', main: false },
    ]);
  });

  it('places each block of the body before or after the main button', () => {
    const body = readEmail(render(CONDITION_AFTER_BUTTON), {}).blocks.filter(
      (block) => block.area === 'body' && !block.main
    );
    expect(body.map((block) => block.position.button)).toEqual([
      'before',
      'after',
    ]);
  });

  it('places each block of the body in a third, measured on the read text without the footer', () => {
    const paragraph = (n) => 'x'.repeat(100) + n;
    const root = render(`
      <div id="ko_textBlock_1">${field(
        'ko_textBlock_1',
        'textText',
        paragraph(1)
      )}</div>
      <div id="ko_textBlock_2">${field(
        'ko_textBlock_2',
        'textText',
        paragraph(2)
      )}</div>
      <div id="ko_textBlock_3">${field(
        'ko_textBlock_3',
        'textText',
        paragraph(3)
      )}</div>
      <div id="ko_footerBlock_4"><p>${'y'.repeat(1000)}</p></div>`);
    const body = readEmail(root, {}).blocks.filter(
      (block) => block.area === 'body'
    );
    expect(body.map((block) => block.position.third)).toEqual([
      'first',
      'middle',
      'last',
    ]);
  });

  it('places blocks in thirds only, when the email has no read button', () => {
    const root = render(`
      <div id="ko_textBlock_1">${field(
        'ko_textBlock_1',
        'textText',
        'Bonjour'
      )}</div>`);
    const [block] = readEmail(root, {}).blocks;
    expect(block.position).toEqual({ third: 'first' });
  });

  it('never gives a position to the header or the footer: they are read, never measured', () => {
    const reading = readEmail(render(CONDITION_AFTER_BUTTON), {});
    reading.blocks
      .filter((block) => block.area !== 'body')
      .forEach((block) => expect(block).not.toHaveProperty('position'));
  });
});

describe('email reading: what the editor draws over an image', () => {
  beforeAll(loadReadEmail);

  // The editor's own template of an image, its bindings left out.
  const imageTemplate = require('fs')
    .readFileSync(
      require('path').join(
        __dirname,
        '../../../packages/editor/src/tmpl/img-wysiwyg.tmpl.html'
      ),
      'utf8'
    )
    .replace('<!-- ko template: _template --><!-- /ko -->', '<img alt="">');

  it('is never read as a text of the email', () => {
    const root = render(`<div id="ko_imageBlock_1">${imageTemplate}</div>`);
    expect(root.textContent).toContain('PRELOADING');
    const { blocks } = readEmail(root);
    expect(blocks.map(({ role }) => role)).toEqual(['image']);
  });
});
