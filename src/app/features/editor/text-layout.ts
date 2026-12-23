/** Pure layout for words. Widths and heights are shares of the font size, so any size wraps alike. */

import { TextItem } from '../../core/models/board';
import { rotated } from './items';
import { LINE_HEIGHT, NOTE_FONT, NOTE_INK, NOTE_PADDING, TEXT_PADDING } from './text-styles';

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

/** What decides how words fill their box. */
type Box = Pick<TextItem, 'text' | 'style' | 'width' | 'fontSize' | 'backgroundColor'>;

/** The font and colors that show for notes and plain text. */
export function lookOf({
  style,
  font,
  color,
  backgroundColor,
}: Pick<TextItem, 'style' | 'font' | 'color' | 'backgroundColor'>): {
  fontId: string;
  ink: string;
  paper: string | undefined;
} {
  return style === 'note'
    ? { fontId: NOTE_FONT, ink: NOTE_INK, paper: color }
    : { fontId: font, ink: color, paper: backgroundColor };
}

/** Height of wrapped text in board units. Empty text is one line high. */
export function textHeight(item: Box, widthOf: WidthOf): number {
  return linesOf(item, widthOf).length * LINE_HEIGHT * item.fontSize + 2 * paddingOf(item);
}

export function linesOf(item: Box, widthOf: WidthOf): string[] {
  return wrapText(item.text, (item.width - 2 * paddingOf(item)) / item.fontSize, widthOf);
}

/** In board units. Only words with paper or a background behind them need it. */
export function paddingOf({
  style,
  fontSize,
  backgroundColor,
}: Pick<TextItem, 'style' | 'fontSize' | 'backgroundColor'>): number {
  if (style === 'note') {
    return NOTE_PADDING * fontSize;
  }
  return backgroundColor ? TEXT_PADDING * fontSize : 0;
}

/** Changes the background of plain text, growing or shrinking the box so that no letter moves. */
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
