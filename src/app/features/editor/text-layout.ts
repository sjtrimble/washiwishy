/** Pure layout for words. Widths and heights are shares of the font size, so any size wraps alike. */

import { TextItem } from '../../core/models/board';
import { rotated } from './items';
import { LINE_HEIGHT, TEXT_PADDING } from './text-styles';

/** How wide a piece of text is, as a share of the font size. */
export type WidthOf = (text: string) => number;

/** Keeps rounding from pushing a word to the next line. */
const TOLERANCE = 1e-3;
/** After spaces, and after a hyphen inside a word, as browsers do. */
const BREAKS = /(?<=[ \t])(?=[^ \t])|(?<=\p{L}-)(?=\p{L})/u;

/** Breaks lines at spaces, and inside words that are too long for a line of their own. */
export function wrapText(text: string, maxWidth: number, widthOf: WidthOf): string[] {
  const fits = (line: string) => widthOf(line.trimEnd()) <= maxWidth + TOLERANCE;
  return text.split('\n').flatMap((paragraph) => {
    const lines: string[] = [];
    let line = '';
    const add = (piece: string) => {
      if (line !== '' && !fits(line + piece)) {
        lines.push(line);
        line = '';
      }
      line += piece;
    };
    for (const piece of paragraph.split(BREAKS)) {
      if (fits(piece)) {
        add(piece);
      } else {
        if (line !== '') {
          lines.push(line);
          line = '';
        }
        charactersOf(piece).forEach(add);
      }
    }
    return [...lines, line].map((wrapped) => wrapped.trimEnd());
  });
}

/** Height of wrapped text in board units. Empty text is one line high. */
export function textHeight(
  item: Pick<TextItem, 'text' | 'width' | 'fontSize' | 'backgroundColor'>,
  widthOf: WidthOf,
): number {
  return linesOf(item, widthOf).length * LINE_HEIGHT * item.fontSize + 2 * paddingOf(item);
}

export function linesOf(
  item: Pick<TextItem, 'text' | 'width' | 'fontSize' | 'backgroundColor'>,
  widthOf: WidthOf,
): string[] {
  return wrapText(item.text, (item.width - 2 * paddingOf(item)) / item.fontSize, widthOf);
}

/** In board units. Only words with a background need it. */
export function paddingOf({
  fontSize,
  backgroundColor,
}: Pick<TextItem, 'fontSize' | 'backgroundColor'>): number {
  return backgroundColor ? TEXT_PADDING * fontSize : 0;
}

/** Changes the background, growing or shrinking the box so that no letter moves. */
export function withBackground(item: TextItem, backgroundColor: string | undefined): TextItem {
  const changed = { ...item, backgroundColor };
  const growth = paddingOf(changed) - paddingOf(item);
  const shift = rotated({ x: -growth, y: -growth }, item.rotation);
  return {
    ...changed,
    x: item.x + shift.x,
    y: item.y + shift.y,
    width: item.width + 2 * growth,
    height: item.height + 2 * growth,
  };
}

/** Keeps accents and joined emoji together with their letter. */
export function charactersOf(text: string): string[] {
  return [...new Intl.Segmenter().segment(text)].map(({ segment }) => segment);
}
