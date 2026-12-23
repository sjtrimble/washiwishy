/** Fonts and colors for words. The colors are board content, not interface colors. */

export interface TextFont {
  id: string;
  /** Also the name of the font family. */
  name: string;
  file: string;
  weight: number;
  /** The weights in the file, for fonts that have a range of them. */
  weights?: string;
}

/** Has the most accented letters, so it stands in for letters that another font lacks. */
const FALLBACK_FAMILY = 'Caveat';

/** Every font on the board. The files and their licenses are in public/assets/fonts. */
export const TEXT_FONTS: readonly TextFont[] = [
  {
    id: 'fredoka',
    name: 'Fredoka',
    file: 'fredoka/Fredoka.ttf',
    weight: 500,
    weights: '300 700',
  },
  {
    id: 'permanent-marker',
    name: 'Permanent Marker',
    file: 'permanent-marker/PermanentMarker-Regular.ttf',
    weight: 400,
  },
  {
    id: 'abril-fatface',
    name: 'Abril Fatface',
    file: 'abril-fatface/AbrilFatface-Regular.ttf',
    weight: 400,
  },
  {
    id: 'special-elite',
    name: 'Special Elite',
    file: 'special-elite/SpecialElite-Regular.ttf',
    weight: 400,
  },
  { id: 'caveat', name: 'Caveat', file: 'caveat/Caveat.ttf', weight: 500, weights: '400 700' },
];

/** The fonts to choose from for plain text. */
export const PLAIN_FONTS = TEXT_FONTS.filter(({ id }) => id !== 'caveat');

export const TEXT_COLORS: readonly { name: string; value: string }[] = [
  { name: 'Ink', value: '#3a332c' },
  { name: 'White', value: '#ffffff' },
  { name: 'Violet', value: '#6a4dbd' },
  { name: 'Raspberry', value: '#c93a68' },
  { name: 'Blue', value: '#2b6cb0' },
  { name: 'Green', value: '#2f7a4d' },
];

/** Behind the words. Having none is the default. */
export const TEXT_BACKGROUNDS: readonly { name: string; value: string }[] = [
  { name: 'White', value: '#ffffff' },
  { name: 'Butter', value: '#fbe9a9' },
  { name: 'Blush', value: '#f8d9dc' },
  { name: 'Sky', value: '#cbe2f3' },
  { name: 'Violet', value: '#6a4dbd' },
  { name: 'Ink', value: '#3a332c' },
];

/** Most characters in one piece of plain text. */
export const MAX_TEXT_LENGTH = 200;
/** Distance between lines, as a share of the font size. */
export const LINE_HEIGHT = 1.2;
/** Room between the words and the edge of their background, as a share of the font size. */
export const TEXT_PADDING = 0.3;
/** Board units. */
export const NEW_TEXT_WIDTH = 480;
export const NEW_TEXT_SIZE = 64;

export function findFont(id: string): TextFont {
  return TEXT_FONTS.find((font) => font.id === id) ?? TEXT_FONTS[0];
}

/** For CSS and canvas. The last resort is a font of the device, which beats an empty box. */
export function fontFamily({ name }: TextFont): string {
  return `"${name}", "${FALLBACK_FAMILY}", sans-serif`;
}
