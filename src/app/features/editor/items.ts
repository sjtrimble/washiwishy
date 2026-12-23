/** Pure math and list changes for the things on a board. All positions are in board units. */

import { BaseItem, BoardItem, MultiPolygon } from '../../core/models/board';
import { newId } from '../../core/services/new-id';
import { regionBounds } from './regions';
import { Point, Rect, Size, clamp } from './viewport';

/** The part of an item that moving, resizing and rotating can change. */
export type Placement = Pick<BaseItem, 'id' | 'x' | 'y' | 'width' | 'height' | 'rotation'> & {
  /** Only for words. */
  fontSize?: number;
};

/** What it takes to know where an item can be seen. A cut picture has a region. */
type Visible = Omit<Placement, 'id' | 'fontSize'> & { region?: MultiPolygon | null };

/** New pictures take up at most this share of the board, leaving room for others. */
const MAX_SHARE = 0.5;
/** New pictures are at least this long on their longer side, so tiny ones can be grabbed. */
const MIN_LONG_SIDE = 80;
/** Distance between neighbors when several pictures arrive together. */
const FAN_STEP = 40;
const MAX_FAN = 480;
const DUPLICATE_OFFSET = 24;
/** Shorter moves are only rounding, such as when pushing against the board edge. */
const MIN_MOVE = 1e-6;

export function rotated({ x, y }: Point, degrees: number): Point {
  const radians = (degrees * Math.PI) / 180;
  const cos = Math.cos(radians);
  const sin = Math.sin(radians);
  return { x: x * cos - y * sin, y: x * sin + y * cos };
}

/** The corners, on the board, of the box around the visible part of an item. */
export function cornersOf(item: Visible): Point[] {
  const { x, y, width, height, rotation } = item;
  const visible = regionBounds(item.region ?? null);
  const left = visible.x * width;
  const top = visible.y * height;
  const right = left + visible.width * width;
  const bottom = top + visible.height * height;
  return [
    { x: left, y: top },
    { x: right, y: top },
    { x: right, y: bottom },
    { x: left, y: bottom },
  ].map((corner) => {
    const turned = rotated(corner, rotation);
    return { x: x + turned.x, y: y + turned.y };
  });
}

/** The middle of the visible part. */
export function centerOf(item: Visible): Point {
  const [a, , c] = cornersOf(item);
  return { x: (a.x + c.x) / 2, y: (a.y + c.y) / 2 };
}

/** The size a new picture gets on the board, keeping its shape. */
export function pictureSize(pixels: Size, board: Size): Size {
  const largest = Math.min(
    (board.width * MAX_SHARE) / pixels.width,
    (board.height * MAX_SHARE) / pixels.height,
  );
  const smallest = MIN_LONG_SIDE / Math.max(pixels.width, pixels.height);
  const scale = Math.min(Math.max(1, smallest), largest);
  return { width: pixels.width * scale, height: pixels.height * scale };
}

/**
 * Centers for pictures added together, stepping down and right around a point. With the larger
 * pictures at the back, the top left corner of every picture stays visible.
 */
export function fanCenters(around: Point, count: number, board: Size): Point[] {
  const step = count > 1 ? Math.min(FAN_STEP, MAX_FAN / (count - 1)) : 0;
  const span = step * (count - 1);
  const startX = clamp(around.x - span / 2, 0, board.width - span);
  const startY = clamp(around.y - span / 2, 0, board.height - span);
  return Array.from({ length: count }, (_, i) => ({ x: startX + step * i, y: startY + step * i }));
}

/** Steps away from the start until no other center is there, so repeated pastes do not stack. */
export function freeSpot(start: Point, taken: readonly Point[], board: Size): Point {
  let spot = start;
  while (taken.some((other) => Math.hypot(other.x - spot.x, other.y - spot.y) < 1)) {
    spot = { x: spot.x + FAN_STEP, y: spot.y + FAN_STEP };
    if (spot.x > board.width || spot.y > board.height) {
      return start;
    }
  }
  return spot;
}

/**
 * Moves items together. The move stops where a center would leave the board, because the board
 * hides whatever hangs over its edge and a lost item could not be grabbed again. Items that do
 * not move are returned as they are.
 */
export function moveItems(
  items: readonly BoardItem[],
  ids: readonly string[],
  dx: number,
  dy: number,
  board: Size,
): BoardItem[] {
  const centers = items.filter((item) => ids.includes(item.id)).map(centerOf);
  const xs = centers.map((center) => center.x);
  const ys = centers.map((center) => center.y);
  const moveX = clamp(dx, -Math.min(...xs), board.width - Math.max(...xs));
  const moveY = clamp(dy, -Math.min(...ys), board.height - Math.max(...ys));
  const moves = Math.max(Math.abs(moveX), Math.abs(moveY)) >= MIN_MOVE;
  return items.map((item) =>
    moves && ids.includes(item.id) ? { ...item, x: item.x + moveX, y: item.y + moveY } : item,
  );
}

/**
 * Applies new sizes, angles and positions, keeping every center on the board. Items that stay the
 * same are returned as they are.
 */
export function placeItems(
  items: readonly BoardItem[],
  placements: readonly Placement[],
  board: Size,
): BoardItem[] {
  return items.map((item) => {
    const placement = placements.find(({ id }) => id === item.id);
    if (!placement || isAt(item, placement)) {
      return item;
    }
    return keepCenterOnBoard({ ...item, ...placement }, board);
  });
}

/** Shifts an item just enough that it can still be grabbed. */
export function keepCenterOnBoard<T extends Visible>(item: T, board: Size): T {
  const center = centerOf(item);
  return {
    ...item,
    x: item.x + clamp(center.x, 0, board.width) - center.x,
    y: item.y + clamp(center.y, 0, board.height) - center.y,
  };
}

function isAt(item: BoardItem, { x, y, width, height, rotation }: Placement): boolean {
  return (
    item.x === x &&
    item.y === y &&
    item.width === width &&
    item.height === height &&
    item.rotation === rotation
  );
}

/** Keeps a drag on a straight line, across or up and down, whichever it is closer to. */
export function straightened(from: Point, to: Point): Point {
  return Math.abs(to.x - from.x) >= Math.abs(to.y - from.y)
    ? { x: to.x, y: from.y }
    : { x: from.x, y: to.y };
}

/** Copies in the same place and order as the originals. */
export function copiesOf(items: readonly BoardItem[], ids: readonly string[]): BoardItem[] {
  return items.filter((item) => ids.includes(item.id)).map((item) => ({ ...item, id: newId() }));
}

/** Slightly offset copies, in the same order as the originals. */
export function duplicatesOf(
  items: readonly BoardItem[],
  ids: readonly string[],
  board: Size,
): BoardItem[] {
  const copies = copiesOf(items, ids);
  const centers = copies.map(centerOf);
  // At the right or bottom edge there is no room, so go the other way.
  const offset = (positions: number[], limit: number) =>
    Math.max(...positions) + DUPLICATE_OFFSET > limit ? -DUPLICATE_OFFSET : DUPLICATE_OFFSET;
  return moveItems(
    copies,
    copies.map((copy) => copy.id),
    offset(
      centers.map((center) => center.x),
      board.width,
    ),
    offset(
      centers.map((center) => center.y),
      board.height,
    ),
    board,
  );
}

/**
 * Copies centered on a point as a group, keeping their arrangement. They step aside when the first
 * would land exactly on another item, so repeated pastes do not stack.
 */
export function copiesAt(
  copied: readonly BoardItem[],
  point: Point,
  existing: readonly BoardItem[],
  board: Size,
): BoardItem[] {
  const ids = copied.map(({ id }) => id);
  const corners = copied.flatMap(cornersOf);
  const middle = (positions: number[]) => (Math.min(...positions) + Math.max(...positions)) / 2;
  const dx = point.x - middle(corners.map(({ x }) => x));
  const dy = point.y - middle(corners.map(({ y }) => y));
  const moved = moveItems(copied, ids, dx, dy, board);
  const start = centerOf(moved[0]);
  const spot = freeSpot(start, existing.map(centerOf), board);
  return copiesOf(moveItems(moved, ids, spot.x - start.x, spot.y - start.y, board), ids);
}

export function rectBetween(a: Point, b: Point): Rect {
  return {
    x: Math.min(a.x, b.x),
    y: Math.min(a.y, b.y),
    width: Math.abs(a.x - b.x),
    height: Math.abs(a.y - b.y),
  };
}

/** Ids of the items a rectangle touches. Parts hanging over the board edge are hidden, so ignored. */
export function idsTouching(items: readonly BoardItem[], rect: Rect, board: Size): string[] {
  const left = Math.max(rect.x, 0);
  const top = Math.max(rect.y, 0);
  const width = Math.min(rect.x + rect.width, board.width) - left;
  const height = Math.min(rect.y + rect.height, board.height) - top;
  if (width < 0 || height < 0) {
    return [];
  }
  const area = cornersOf({ x: left, y: top, width, height, rotation: 0 });
  return items
    .filter((item) => {
      const corners = cornersOf(item);
      return !hasGapAlongSides(corners, area) && !hasGapAlongSides(area, corners);
    })
    .map((item) => item.id);
}

/** Two convex shapes are apart exactly when a side of one of them has a gap in front of it. */
function hasGapAlongSides(shape: Point[], other: Point[]): boolean {
  return shape.some((from, i) => {
    const to = shape[(i + 1) % shape.length];
    const distances = (points: Point[]) =>
      points.map(({ x, y }) => x * (to.y - from.y) + y * (from.x - to.x));
    const a = distances(shape);
    const b = distances(other);
    return Math.max(...a) < Math.min(...b) || Math.max(...b) < Math.min(...a);
  });
}
