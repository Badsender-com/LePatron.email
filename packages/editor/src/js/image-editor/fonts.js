'use strict';

// The fonts of the image editor (ADR 0033): about thirty families, hosted by
// the instance in public/fonts/image-editor (see LICENSES.md there) and never
// fetched from a third-party service. A text is rasterised into the image, so
// a font only has to exist in the editor. Each family is grouped by style and
// lists the faces that are hosted: '400' and '700' upright, with an 'i' for
// the italic. A bold or italic that a family has no face for is made by the
// browser from the one it has.

// Where the files are served from, and the system font a text starts with
const BASE_URL = '/fonts/image-editor/';
const DEFAULT_FAMILY = 'Arial';
const GROUPS = ['sans', 'serif', 'handwriting', 'display'];

const FAMILIES = [
  // not hosted: the font of the system, which every browser has
  { id: 'arial', family: DEFAULT_FAMILY, group: 'sans', faces: [] },
  { id: 'inter', family: 'Inter', group: 'sans', faces: ['400', '400i', '700', '700i'] },
  { id: 'roboto', family: 'Roboto', group: 'sans', faces: ['400', '400i', '700', '700i'] },
  { id: 'open-sans', family: 'Open Sans', group: 'sans', faces: ['400', '400i', '700', '700i'] },
  { id: 'lato', family: 'Lato', group: 'sans', faces: ['400', '400i', '700', '700i'] },
  { id: 'montserrat', family: 'Montserrat', group: 'sans', faces: ['400', '400i', '700', '700i'] },
  { id: 'poppins', family: 'Poppins', group: 'sans', faces: ['400', '400i', '700', '700i'] },
  { id: 'nunito', family: 'Nunito', group: 'sans', faces: ['400', '400i', '700', '700i'] },
  { id: 'work-sans', family: 'Work Sans', group: 'sans', faces: ['400', '400i', '700', '700i'] },
  { id: 'playfair-display', family: 'Playfair Display', group: 'serif', faces: ['400', '400i', '700', '700i'] },
  { id: 'merriweather', family: 'Merriweather', group: 'serif', faces: ['400', '400i', '700', '700i'] },
  { id: 'lora', family: 'Lora', group: 'serif', faces: ['400', '400i', '700', '700i'] },
  { id: 'pt-serif', family: 'PT Serif', group: 'serif', faces: ['400', '400i', '700', '700i'] },
  { id: 'libre-baskerville', family: 'Libre Baskerville', group: 'serif', faces: ['400', '400i', '700', '700i'] },
  { id: 'cormorant-garamond', family: 'Cormorant Garamond', group: 'serif', faces: ['400', '400i', '700', '700i'] },
  { id: 'eb-garamond', family: 'EB Garamond', group: 'serif', faces: ['400', '400i', '700', '700i'] },
  { id: 'pacifico', family: 'Pacifico', group: 'handwriting', faces: ['400'] },
  { id: 'dancing-script', family: 'Dancing Script', group: 'handwriting', faces: ['400', '700'] },
  { id: 'caveat', family: 'Caveat', group: 'handwriting', faces: ['400', '700'] },
  { id: 'satisfy', family: 'Satisfy', group: 'handwriting', faces: ['400'] },
  { id: 'shadows-into-light', family: 'Shadows Into Light', group: 'handwriting', faces: ['400'] },
  { id: 'great-vibes', family: 'Great Vibes', group: 'handwriting', faces: ['400'] },
  { id: 'kaushan-script', family: 'Kaushan Script', group: 'handwriting', faces: ['400'] },
  { id: 'bebas-neue', family: 'Bebas Neue', group: 'display', faces: ['400'] },
  { id: 'oswald', family: 'Oswald', group: 'display', faces: ['400', '700'] },
  { id: 'anton', family: 'Anton', group: 'display', faces: ['400'] },
  { id: 'lobster', family: 'Lobster', group: 'display', faces: ['400'] },
  { id: 'abril-fatface', family: 'Abril Fatface', group: 'display', faces: ['400'] },
  { id: 'righteous', family: 'Righteous', group: 'display', faces: ['400'] },
  { id: 'fjalla-one', family: 'Fjalla One', group: 'display', faces: ['400'] },
  { id: 'alfa-slab-one', family: 'Alfa Slab One', group: 'display', faces: ['400'] },
];

const byFamily = (family) => FAMILIES.find((entry) => entry.family === family);

/**
 * The families of a group, in the order they are offered.
 * @param {string} group one of GROUPS
 */
const familiesOf = (group) =>
  FAMILIES.filter((entry) => entry.group === group).map((entry) => entry.family);

/**
 * The hosted face a text is drawn with: the weight and the slant asked for, or
 * the nearest the family has. Null for a font of the system.
 * @param {string} family
 * @param {{bold: boolean, italic: boolean}} style
 * @returns {{family: string, weight: number, style: string, url: string}|null}
 */
function faceFor(family, { bold, italic }) {
  const entry = byFamily(family);
  if (!entry || !entry.faces.length) return null;
  const has = (weight, slanted) =>
    entry.faces.includes(`${weight}${slanted ? 'i' : ''}`);
  const weight = bold && has(700, false) ? 700 : 400;
  const slanted = italic && has(weight, true);
  return {
    family: entry.family,
    weight: has(weight, slanted) ? weight : 400,
    style: slanted ? 'italic' : 'normal',
    url: `${BASE_URL}${entry.id}-latin-${weight}-${slanted ? 'italic' : 'normal'}.woff2`,
  };
}

module.exports = { GROUPS, DEFAULT_FAMILY, FAMILIES, familiesOf, faceFor };
