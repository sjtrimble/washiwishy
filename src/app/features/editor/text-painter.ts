/** Measures and draws words on any canvas. Knows nothing about Konva or editing. */

import { TextItem, TextStyle } from '../../core/models/board';
import { centerOf } from './items';
import { magazineLayout } from './magazine-layout';
import { WidthOf, linesOf, lookOf, paddingOf, textHeight } from './text-layout';
import { LINE_HEIGHT, TEXT_STYLES, findFont, fontFamily } from './text-styles';

/** Large, so that rounding does not matter. */
const MEASURE_SIZE = 100;

const rulers = new Map<string, WidthOf>();

/** Only right once the fonts are loaded. See TextFonts. */
function rulerFor(fontId: string): WidthOf {
  let widthOf = rulers.get(fontId);
  if (!widthOf) {
    const context = document.createElement('canvas').getContext('2d')!;
    context.font = canvasFont(fontId, MEASURE_SIZE);
    widthOf = (text) => context.measureText(text).width / MEASURE_SIZE;
    rulers.set(fontId, widthOf);
  }
  return widthOf;
}

const scrapsOf = ({ text, width, fontSize, seed }: TextItem) =>
  magazineLayout(text, width / fontSize, seed, rulerFor);

/** The same words, as high as they need to be. */
export function withFittingHeight(item: TextItem): TextItem {
  const height =
    item.style === 'magazine'
      ? scrapsOf(item).height * item.fontSize
      : textHeight(item, rulerFor(lookOf(item).fontId));
  return { ...item, height };
}

/** The same words in another style, with its usual color, around the same middle. */
export function withStyle(item: TextItem, style: TextStyle): TextItem {
  if (item.style === style) {
    return item;
  }
  const { color } = TEXT_STYLES[style];
  const plain = { ...item, style, color, backgroundColor: undefined };
  const growth = paddingOf(plain) - paddingOf(item);
  const changed = withFittingHeight({ ...plain, width: item.width + 2 * growth });
  const [from, to] = [centerOf(changed), centerOf(item)];
  return { ...changed, x: changed.x + to.x - from.x, y: changed.y + to.y - from.y };
}

/**
 * Draws words in a box at (0, 0), where a browser would put them. A shadow set on the canvas falls
 * from the paper only, not from the letters on it.
 */
export function paintText(context: CanvasRenderingContext2D, item: TextItem): void {
  if (item.style === 'magazine') {
    paintScraps(context, item);
    return;
  }
  const { fontSize, width, height } = item;
  const { fontId, ink, paper } = lookOf(item);
  if (paper) {
    context.fillStyle = paper;
    context.fillRect(0, 0, width, height);
    context.shadowColor = 'transparent';
  }
  context.font = canvasFont(fontId, fontSize);
  context.fillStyle = ink;
  context.textAlign = 'center';
  context.textBaseline = 'alphabetic';
  const baseline = paddingOf(item) + (LINE_HEIGHT * fontSize) / 2 + baselineBelowMiddle(context);
  linesOf(item, rulerFor(fontId)).forEach((line, i) =>
    context.fillText(line, width / 2, baseline + i * LINE_HEIGHT * fontSize),
  );
}

function paintScraps(context: CanvasRenderingContext2D, item: TextItem): void {
  const { fontSize } = item;
  for (const scrap of scrapsOf(item).scraps) {
    context.save();
    context.translate(scrap.x * fontSize, scrap.y * fontSize);
    context.rotate((scrap.rotation * Math.PI) / 180);
    context.beginPath();
    scrap.outline.forEach(({ x, y }) => context.lineTo(x * fontSize, y * fontSize));
    context.closePath();
    context.fillStyle = scrap.paper;
    context.fill();
    context.shadowColor = 'transparent';
    context.font = canvasFont(scrap.fontId, scrap.size * fontSize);
    context.fillStyle = scrap.ink;
    context.textAlign = 'center';
    context.textBaseline = 'alphabetic';
    context.fillText(scrap.character, 0, baselineBelowMiddle(context));
    context.restore();
  }
}

/** From the middle of a line down to its baseline, in the font that is set. */
function baselineBelowMiddle(context: CanvasRenderingContext2D): number {
  const { fontBoundingBoxAscent, fontBoundingBoxDescent } = context.measureText('x');
  return (fontBoundingBoxAscent - fontBoundingBoxDescent) / 2;
}

function canvasFont(fontId: string, size: number): string {
  const font = findFont(fontId);
  return `${font.weight} ${size}px ${fontFamily(font)}`;
}
