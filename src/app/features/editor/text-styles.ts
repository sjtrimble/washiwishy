/** Styles, fonts and colors for words. The colors are board content, not interface colors. */

import { TextStyle } from '../../core/models/board';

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

/** Papers for notes. */
export const NOTE_PAPERS: readonly { name: string; value: string }[] = [
  { name: 'White', value: '#ffffff' },
  { name: 'Butter yellow', value: '#fdeea3' },
  { name: 'Pink', value: '#fbd0dc' },
  { name: 'Baby blue', value: '#cfe6f7' },
];
export const NOTE_FONT = 'caveat';
export const NOTE_INK = '#3a332c';
/** Degrees that a new note leans, to either side. */
export const NOTE_TILT = 2;

/** Paper and ink for each letter of a magazine cutout. All pairs are easy to read. */
export const MAGAZINE_PAPERS: readonly { paper: string; ink: string }[] = [
  { paper: '#ffffff', ink: '#26221e' },
  { paper: '#f3ead7', ink: '#26221e' },
  { paper: '#fbe28a', ink: '#26221e' },
  { paper: '#f8d0d9', ink: '#8f1f45' },
  { paper: '#cbe2f3', ink: '#1f3f70' },
  { paper: '#dcc29a', ink: '#26221e' },
  { paper: '#2b2826', ink: '#ffffff' },
  { paper: '#b52a55', ink: '#ffffff' },
  { paper: '#6a4dbd', ink: '#ffffff' },
];

interface StyleDetails {
  name: string;
  /** Most characters. */
  maxLength: number;
  /** What new words, and words that switch to this style, start with. */
  color: string;
  /** Size of new words, in board units. */
  width: number;
  fontSize: number;
}

export const TEXT_STYLES: Readonly<Record<TextStyle, StyleDetails>> = {
  note: { name: 'Note', maxLength: 200, color: NOTE_PAPERS[1].value, width: 360, fontSize: 56 },
  plain: {
    name: 'Plain text',
    maxLength: 200,
    color: TEXT_COLORS[0].value,
    width: 480,
    fontSize: 64,
  },
  magazine: {
    name: 'Magazine cutout',
    maxLength: 40,
    color: TEXT_COLORS[0].value,
    // Wide enough for most words, whatever fonts their letters get.
    width: 800,
    fontSize: 64,
  },
};

/** In the order they are offered. */
export const STYLE_CHOICES = (['note', 'plain', 'magazine'] as const).map((id) => ({
  id,
  name: TEXT_STYLES[id].name,
}));
/** Distance between lines, as a share of the font size. */
export const LINE_HEIGHT = 1.2;
/** Room between the words and the edge of their background, as a share of the font size. */
export const TEXT_PADDING = 0.3;
/** The same for the paper of a note. */
export const NOTE_PADDING = 0.55;

export function findFont(id: string): TextFont {
  return TEXT_FONTS.find((font) => font.id === id) ?? TEXT_FONTS[0];
}

/** For CSS and canvas. The last resort is a font of the device, which beats an empty box. */
export function fontFamily({ name }: TextFont): string {
  return `"${name}", "${FALLBACK_FAMILY}", sans-serif`;
}
