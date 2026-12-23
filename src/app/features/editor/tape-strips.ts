/** Pure geometry for strips of tape. All positions are in board units. */

import { TapeItem } from '../../core/models/board';
import { seededRandom } from './backgrounds';
import { keepCenterOnBoard } from './items';
import { TAPE_WIDTH } from './tape-designs';
import { Point, Size } from './viewport';

/** How far the torn ends cut into the strip, as a share of its width. */
const TEAR_DEPTH = 0.09;
/** Points along one torn end. */
const TEAR_POINTS = 11;

/**
 * A strip whose middle line runs between two points. It always reads left to right, so the
 * pattern is never upside down. Very short strips are made as long as they are wide.
 */
export function stripBetween(
  id: string,
  tapeId: string,
  from: Point,
  to: Point,
  board: Size,
): TapeItem {
  const distance = Math.hypot(to.x - from.x, to.y - from.y);
  const length = Math.max(distance, TAPE_WIDTH);
  const direction = distance > 0 ? Math.atan2(to.y - from.y, to.x - from.x) : 0;
  const end = {
    x: from.x + Math.cos(direction) * length,
    y: from.y + Math.sin(direction) * length,
  };
  const [left, right] = end.x < from.x ? [end, from] : [from, end];
  const angle = Math.atan2(right.y - left.y, right.x - left.x);
  return keepCenterOnBoard(
    {
      kind: 'tape',
      id,
      tapeId,
      // Up from the middle line to the top left corner.
      x: left.x + (Math.sin(angle) * TAPE_WIDTH) / 2,
      y: left.y - (Math.cos(angle) * TAPE_WIDTH) / 2,
      width: length,
      height: TAPE_WIDTH,
      rotation: (angle * 180) / Math.PI,
    },
    board,
  );
}

/**
 * The outline of a strip with torn ends, inside a box at (0, 0). The seed picks the tear, so a
 * strip keeps its shape however long it gets.
 */
export function tornOutline({ width, height }: Size, seed: string): Point[] {
  const random = seededRandom(hash(seed));
  const depth = height * TEAR_DEPTH;
  const tear = () =>
    Array.from({ length: TEAR_POINTS }, (_, i) => {
      const inner = i > 0 && i < TEAR_POINTS - 1;
      return {
        inset: random(0, depth),
        y: (height * (i + (inner ? random(-0.35, 0.35) : 0))) / (TEAR_POINTS - 1),
      };
    });
  const right = tear().map(({ inset, y }) => ({ x: width - inset, y }));
  const left = tear().map(({ inset, y }) => ({ x: inset, y }));
  return [...right, ...left.reverse()];
}

function hash(text: string): number {
  let value = 0;
  for (let i = 0; i < text.length; i++) {
    value = (Math.imul(value, 31) + text.charCodeAt(i)) | 0;
  }
  return value;
}
