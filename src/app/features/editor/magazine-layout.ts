/**
 * Pure layout for magazine cutouts, where each letter sits on its own scrap of paper. All sizes are
 * shares of the font size, so the look does not change with it.
 */

import { seededRandom } from '../../core/services/seeded-random';
import { WidthOf, charactersOf } from './text-layout';
import { MAGAZINE_PAPERS, TEXT_FONTS } from './text-styles';
import { Point } from './viewport';

export interface Scrap {
  character: string;
  fontId: string;
  paper: string;
  ink: string;
  /** Font size of the letter. */
  size: number;
  /** The middle of the scrap. */
  x: number;
  y: number;
  width: number;
  height: number;
  /** Degrees, clockwise. */
  rotation: number;
  /** The cut edge, around the middle and before rotating. */
  outline: Point[];
}

export interface MagazineLayout {
  scraps: Scrap[];
  height: number;
}

/** Distance between lines. Leaves room for the largest scrap at the steepest tilt. */
const LINE_STEP = 1.65;
/** Between letters. Wide enough that no scrap covers a tilted neighbor's letter. */
const GAP = 0.05;
const WORD_SPACE = 0.45;
const MAX_TILT = 6;
const MAX_LIFT = 0.05;
const PADDING = 0.16;
const SCRAP_HEIGHT = 1.25;
/** How far a corner can be cut into the scrap. */
const UNEVEN = 0.05;
const TOLERANCE = 1e-3;

/** Centered lines, broken between words, or inside words too long for a line of their own. */
export function magazineLayout(
  text: string,
  maxWidth: number,
  seed: number,
  rulerFor: (fontId: string) => WidthOf,
): MagazineLayout {
  const lines = linesOfScraps(text, maxWidth, scrapMaker(seed, rulerFor));
  const scraps = lines.flatMap((line, row) => {
    const start = (maxWidth - endOf(line)) / 2;
    return line.map((scrap) => ({
      ...scrap,
      x: scrap.x + start,
      y: scrap.y + (row + 0.5) * LINE_STEP,
    }));
  });
  return { scraps, height: lines.length * LINE_STEP };
}

/**
 * Each look depends only on the seed, the letter, and how many of the same letter came before. So
 * an edit does not change the look of the other letters, unless it adds or removes an earlier one
 * of the same kind.
 */
function scrapMaker(
  seed: number,
  rulerFor: (fontId: string) => WidthOf,
): (character: string) => Scrap {
  const seen = new Map<string, number>();
  return (character) => {
    const count = seen.get(character) ?? 0;
    seen.set(character, count + 1);
    const random = seededRandom(hash(`${seed}/${count}/${character}`));
    const pick = <T>(options: readonly T[]) => options[Math.floor(random(0, options.length))];
    const { id: fontId } = pick(TEXT_FONTS);
    const { paper, ink } = pick(MAGAZINE_PAPERS);
    const size = random(0.85, 1.15);
    const width = (rulerFor(fontId)(character) + 2 * PADDING) * size;
    const height = SCRAP_HEIGHT * size;
    const cut = () => random(0, UNEVEN);
    return {
      character,
      fontId,
      paper,
      ink,
      size,
      x: 0,
      y: random(-MAX_LIFT, MAX_LIFT),
      width,
      height,
      rotation: random(-MAX_TILT, MAX_TILT),
      outline: [
        { x: -width / 2 + cut(), y: -height / 2 + cut() },
        { x: width / 2 - cut(), y: -height / 2 + cut() },
        { x: width / 2 - cut(), y: height / 2 - cut() },
        { x: -width / 2 + cut(), y: height / 2 - cut() },
      ],
    };
  };
}

/** Lines that each start at 0. */
function linesOfScraps(
  text: string,
  maxWidth: number,
  makeScrap: (character: string) => Scrap,
): Scrap[][] {
  return text.split('\n').flatMap((paragraph) => {
    const lines: Scrap[][] = [];
    let line: Scrap[] = [];
    const add = (piece: Scrap[], space: number) => {
      let start = line.length > 0 ? endOf(line) + space : 0;
      if (line.length > 0 && start + endOf(piece) > maxWidth + TOLERANCE) {
        lines.push(line);
        line = [];
        start = 0;
      }
      line.push(...piece.map((scrap) => ({ ...scrap, x: scrap.x + start })));
    };
    for (const word of paragraph.split(/[ \t]+/).filter(Boolean)) {
      const scraps = inARow(charactersOf(word).map(makeScrap));
      if (endOf(scraps) <= maxWidth + TOLERANCE) {
        add(scraps, WORD_SPACE);
      } else {
        scraps.forEach((scrap, i) =>
          add([{ ...scrap, x: scrap.width / 2 }], i === 0 ? WORD_SPACE : GAP),
        );
      }
    }
    return [...lines, line];
  });
}

function inARow(scraps: readonly Scrap[]): Scrap[] {
  let end = -GAP;
  return scraps.map((scrap) => {
    const x = end + GAP + scrap.width / 2;
    end = x + scrap.width / 2;
    return { ...scrap, x };
  });
}

function endOf(line: readonly Scrap[]): number {
  const last = line.at(-1);
  return last ? last.x + last.width / 2 : 0;
}

function hash(text: string): number {
  let value = 0x811c9dc5;
  for (let i = 0; i < text.length; i++) {
    value = Math.imul(value ^ text.charCodeAt(i), 0x01000193);
  }
  return value | 0;
}
