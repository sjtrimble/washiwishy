/** Measures and draws words on any canvas. Knows nothing about Konva or editing. */

import { TextItem } from '../../core/models/board';
import { WidthOf, textHeight, wrapText } from './text-layout';
import { LINE_HEIGHT, findFont, fontFamily } from './text-styles';

/** Large, so that rounding does not matter. */
const MEASURE_SIZE = 100;

const rulers = new Map<string, WidthOf>();

/** Only right once the fonts are loaded. See TextFonts. */
export function rulerFor(fontId: string): WidthOf {
  let widthOf = rulers.get(fontId);
  if (!widthOf) {
    const context = document.createElement('canvas').getContext('2d')!;
    context.font = canvasFont(fontId, MEASURE_SIZE);
    widthOf = (text) => context.measureText(text).width / MEASURE_SIZE;
    rulers.set(fontId, widthOf);
  }
  return widthOf;
}

/** The same words, as high as they need to be. */
export function withFittingHeight(item: TextItem): TextItem {
  return { ...item, height: textHeight(item, rulerFor(item.font)) };
}

/** Draws centered lines in a box at (0, 0), where a browser would put them. */
export function paintText(
  context: CanvasRenderingContext2D,
  { text, font, color, fontSize, width }: TextItem,
): void {
  context.font = canvasFont(font, fontSize);
  context.fillStyle = color;
  context.textAlign = 'center';
  context.textBaseline = 'alphabetic';
  const { fontBoundingBoxAscent: ascent, fontBoundingBoxDescent: descent } =
    context.measureText('x');
  const baseline = (LINE_HEIGHT * fontSize + ascent - descent) / 2;
  wrapText(text, width / fontSize, rulerFor(font)).forEach((line, i) =>
    context.fillText(line, width / 2, baseline + i * LINE_HEIGHT * fontSize),
  );
}

function canvasFont(fontId: string, size: number): string {
  const font = findFont(fontId);
  return `${font.weight} ${size}px ${fontFamily(font)}`;
}
