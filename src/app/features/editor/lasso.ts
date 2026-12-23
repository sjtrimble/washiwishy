/** Pure geometry for cutting a picture with a lasso. Positions are in board units. */

import { ImageItem } from '../../core/models/board';
import { rotated } from './items';
import { regionArea, splitRegion, withoutSpecks } from './regions';
import { Point, clamp } from './viewport';

/** How far smoothing may move a point, in screen pixels. */
const MAX_SMOOTHING = 1;
/** How far the simplified line may be from the smoothed one, in screen pixels. */
const MAX_SIMPLIFYING = 0.5;
/** Smaller cuts are taken for accidents, in square screen pixels. */
export const MIN_CUT_AREA = 144;
/** Smaller loose pieces are dropped, in square board units. */
export const SPECK_AREA = 1;

export type CutProblem = 'missed' | 'tiny' | 'nothing-left';

export type CutResult =
  { cutout: ImageItem; scrap: ImageItem; problem?: undefined } | { problem: CutProblem };

export const CUT_MESSAGES: Record<CutProblem, string> = {
  missed: "That didn't cut anything. Draw a loop around part of the picture.",
  tiny: 'That shape is too small to cut. Try a bigger one.',
  'nothing-left': 'That goes around the whole picture. Draw around just a part of it.',
};

/**
 * Splits a picture in two along a drawn line, which is closed from its end to its start. Both
 * parts stay where the picture was. The cutout keeps its id, so it stays selected through undo.
 */
export function cutWithLasso(
  item: ImageItem,
  line: readonly Point[],
  viewScale: number,
  scrapId: string,
): CutResult {
  const outline = tidyLine(line, 1 / viewScale).map((point) => toImagePoint(item, point));
  const fullArea = item.width * item.height;
  const smallest = MIN_CUT_AREA / viewScale ** 2 / fullArea;
  const split = splitRegion(item.region, outline, smallest);
  const cutout = withoutSpecks(split.cutout, SPECK_AREA / fullArea);
  const scrap = withoutSpecks(split.scrap, SPECK_AREA / fullArea);
  if (regionArea(split.cutout) === 0) {
    return { problem: 'missed' };
  }
  if (regionArea(cutout) < smallest) {
    return { problem: 'tiny' };
  }
  if (regionArea(scrap) < smallest) {
    return { problem: 'nothing-left' };
  }
  return {
    cutout: { ...item, region: cutout, isScrap: false },
    scrap: { ...item, id: scrapId, region: scrap, isScrap: true, paperBorder: false },
  };
}

/** Board position to 0-1 image coordinates, undoing the item's position, rotation and size. */
export function toImagePoint(
  { x, y, width, height, rotation }: Pick<ImageItem, 'x' | 'y' | 'width' | 'height' | 'rotation'>,
  point: Point,
): Point {
  const turned = rotated({ x: point.x - x, y: point.y - y }, -rotation);
  return { x: turned.x / width, y: turned.y / height };
}

/**
 * Takes the shake out of a drawn line and drops the points it does not need. The limits are too
 * small to see. Pass the size of a screen pixel in board units.
 */
export function tidyLine(line: readonly Point[], pixel: number): Point[] {
  return simplify(smooth(line, MAX_SMOOTHING * pixel), MAX_SIMPLIFYING * pixel);
}

/** Moves each point toward the middle of its neighbors, but never further than the limit. */
function smooth(line: readonly Point[], limit: number): Point[] {
  return line.map((point, i) => {
    if (i === 0 || i === line.length - 1) {
      return point;
    }
    const dx = (line[i - 1].x + line[i + 1].x) / 4 - point.x / 2;
    const dy = (line[i - 1].y + line[i + 1].y) / 4 - point.y / 2;
    const distance = Math.hypot(dx, dy);
    const share = distance > limit ? limit / distance : 1;
    return { x: point.x + dx * share, y: point.y + dy * share };
  });
}

/**
 * Ramer-Douglas-Peucker: keeps the point furthest from a straight line between two kept points,
 * until all others are within the tolerance. Clipper's own version loses a line that ends where
 * it starts.
 */
function simplify(line: readonly Point[], tolerance: number): Point[] {
  const kept = new Set([0, line.length - 1]);
  const waiting = [[0, line.length - 1]];
  for (let range = waiting.pop(); range; range = waiting.pop()) {
    const [from, to] = range;
    let furthest = from;
    let distance = tolerance;
    for (let i = from + 1; i < to; i++) {
      const away = distanceToSegment(line[i], line[from], line[to]);
      if (away > distance) {
        furthest = i;
        distance = away;
      }
    }
    if (furthest !== from) {
      kept.add(furthest);
      waiting.push([from, furthest], [furthest, to]);
    }
  }
  return line.filter((_, i) => kept.has(i));
}

function distanceToSegment(point: Point, from: Point, to: Point): number {
  const dx = to.x - from.x;
  const dy = to.y - from.y;
  const lengthSquared = dx * dx + dy * dy;
  const along =
    lengthSquared === 0
      ? 0
      : clamp(((point.x - from.x) * dx + (point.y - from.y) * dy) / lengthSquared, 0, 1);
  return Math.hypot(point.x - from.x - along * dx, point.y - from.y - along * dy);
}
