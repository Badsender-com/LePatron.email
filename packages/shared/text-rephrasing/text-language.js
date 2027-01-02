'use strict';

const { MERGE_TAG } = require('../text-correction/place-correction.js');
const { plainOf } = require('./markers.js');

/**
 * The language of a text, by the small words no sentence does without (ADR
 * 0043): enough to see that a version came back in another one. It answers
 * nothing rather than guess: a good version set aside is worse than a doubt.
 */

const SMALL_WORDS = Object.freeze(
  Object.entries({
    fr:
      'le la les l un une des du de d et ou où à au aux en dans sur pour par avec sans ce cet cette ces c est sont être a ont avez avons vous nous votre vos notre nos tu te toi ton ta tes il elle ils elles je j ne n pas plus que qu qui quoi dont si mais donc car se s son sa ses leur leurs tout tous toute toutes très aussi encore déjà avant après depuis pendant comme quand chez entre y',
    en:
      'the a an and or of to in on at for from with without by is are was were be been has have had will would can could should do does did not no you your yours we our ours they their them he she his her it its this that these those there here what which who when where why how if but so as than then just now still already before after while about into out up all any more most ll ve re',
    de:
      'der die das den dem des ein eine einen einem einer und oder nicht kein keine ist sind war wird werden haben hat sie ihr ihre ihren ihrem ihrer wir uns unser unsere ich du dein deine es er mit ohne für von vom zu zum zur im in auf an am bei aus nach vor über unter wie was wenn dass noch schon auch nur mehr sich können hier da als',
    es:
      'el la los las un una unos unas y o de del al en con sin por para que qué no es son está están ser ha han hay tu tus su sus usted ustedes nosotros nuestro nuestra nuestros nuestras te se lo le les me mi más pero si como cuando donde ya aquí sobre entre desde hasta puede puedes todo todos también muy este esta estos estas',
    it:
      'il lo la i gli le l un uno una e o di del dello della dei degli delle d da dal dalla in nel nella con senza su sul sulla per tra che chi non è sono essere ha hanno hai tu tuo tua tuoi tue suo sua noi vi ci si ti nostro nostra vostro vostra più ma se come quando dove già ancora qui anche puoi può questo questa questi queste tutto tutti',
    nl:
      'de het een en of van voor met zonder op in aan bij uit naar om te is zijn was wordt worden hebben heeft je jij jouw u uw we wij ons onze ze zij hun er niet geen dat die deze dit wat wie als dan maar ook nog al hier daar kan kunt meer door over tot',
    pt:
      'o a os as um uma uns umas e ou de do da dos das em no na nos nas com sem por para que não é são está estão ser foi foram tem têm há seu sua seus suas você vocês nós nosso nossa nossos nossas te se lhe mais mas como quando onde já ainda aqui também este esta estes estas isto pode ao à aos às pelo pela',
  }).map(([language, words]) => [language, new Set(words.split(' '))])
);

// A word several languages use says little of which one it is.
const weightOf = (word) =>
  1 / Math.max(1, SMALL_WORDS.filter(([, small]) => small.has(word)).length);

const ADDRESS = /(?:https?:\/\/|www\.)\S+/gi;
// « Mum's », « don't », « foto's »: the letter is an ending, not the French « s' ».
const ENDING = /(?<=\p{L})['’][stdm](?!\p{L})/gu;
const WORD = /\p{L}+/gu;
// At least two small words, one of them its own.
const MIN_SCORE = 1.2;

/**
 * @param {string} marked a marked text
 * @returns {string|null} `fr`, `en`, `de`, `es`, `it`, `nl` or `pt`; null when
 *   the text does not say it clearly
 */
function languageOf(marked) {
  const words = plainOf(marked)
    .replace(MERGE_TAG, ' ')
    .replace(ADDRESS, ' ')
    .toLowerCase()
    .replace(ENDING, ' ')
    .match(WORD);
  if (!words) return null;
  const [first, second] = SMALL_WORDS.map(([language, small]) => ({
    language,
    score: words
      .filter((word) => small.has(word))
      .reduce((sum, word) => sum + weightOf(word), 0),
  })).sort((a, b) => b.score - a.score);
  // Close languages share words: the first must stand well apart.
  return first.score >= MIN_SCORE && first.score >= 2 * second.score
    ? first.language
    : null;
}

const hasTurned = (original, text) => {
  const from = languageOf(original);
  const to = languageOf(text);
  return from && to ? from !== to : null;
};

/**
 * The fields of a version written in another language than their original. A
 * title or a button too short to tell goes with the version as a whole.
 *
 * @param {Array<{ path: string, original: string, text: string }>} fields
 * @returns {Set<string>} their paths
 */
function turnedFields(fields) {
  const whole = hasTurned(
    fields.map((field) => field.original).join('\n'),
    fields.map((field) => field.text).join('\n')
  );
  return new Set(
    fields
      .filter(({ original, text }) => {
        const turned = hasTurned(original, text);
        return turned === null ? whole : turned;
      })
      .map((field) => field.path)
  );
}

module.exports = { languageOf, turnedFields };
