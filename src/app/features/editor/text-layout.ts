/** Pure layout for words. Widths and heights are shares of the font size, so any size wraps alike. */

import { LINE_HEIGHT } from './text-styles';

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
  { text, width, fontSize }: { text: string; width: number; fontSize: number },
  widthOf: WidthOf,
): number {
  return wrapText(text, width / fontSize, widthOf).length * LINE_HEIGHT * fontSize;
}

/** Keeps accents and joined emoji together with their letter. */
export function charactersOf(text: string): string[] {
  return [...new Intl.Segmenter().segment(text)].map(({ segment }) => segment);
}
