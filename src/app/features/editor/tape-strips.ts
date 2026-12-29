/** Pure geometry for strips of tape. All positions are in board units. */

import { TapeItem } from '../../core/models/board';
import { TAPE_WIDTH } from '../../core/services/tape-designs';
import { keepCenterOnBoard } from './items';
import { Point, Size } from './viewport';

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
