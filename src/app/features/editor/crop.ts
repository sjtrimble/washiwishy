/** Pure geometry for trimming a picture to a rectangle or circle. Positions are in board units. */

import { ImageItem } from '../../core/models/board';
import { cornersOf, rectBetween, rotated } from './items';
import { CutProblem, MIN_CUT_AREA, SPECK_AREA, toImagePoint } from './lasso';
import { regionArea, splitRegion, withoutSpecks } from './regions';
import { Point } from './viewport';

export type CropShape = 'rectangle' | 'circle';

/** Enough that the straight sides cannot be seen, even in print. */
const CIRCLE_POINTS = 180;

export type CropResult =
  { cropped: ImageItem; problem?: undefined } | { cropped?: undefined; problem: CutProblem };

export const CROP_MESSAGES: Record<CutProblem, string> = {
  missed: "That didn't touch the picture. Drag across the part you want to keep.",
  tiny: 'That crop is too small. Try a bigger one.',
  'nothing-left': 'That keeps the whole picture. Drag across just a part of it.',
};

/** The outline, on the board, of the shape dragged from one point to another. */
export function cropOutline(item: ImageItem, from: Point, to: Point, shape: CropShape): Point[] {
  return shape === 'circle' ? circleOutline(item, from, to) : rectangleOutline(item, from, to);
}

/**
 * The corners, on the board, of the rectangle between two opposite corners. Its sides run along
 * the sides of the picture, so a rotated picture is cropped straight.
 */
function rectangleOutline(item: ImageItem, from: Point, to: Point): Point[] {
  const { x, y, width, height } = rectBetween(toImagePoint(item, from), toImagePoint(item, to));
  // The box around these two points is the rectangle.
  const diagonal: [number, number][] = [
    [x, y],
    [x + width, y + height],
  ];
  return cornersOf({ ...item, region: [[diagonal]] });
}

/**
 * The circle in the square that starts at the first point and reaches as far as the second one, on
 * the longer side. The square lies along the sides of the picture, like the rectangle.
 */
function circleOutline({ rotation }: ImageItem, from: Point, to: Point): Point[] {
  const { x, y } = rotated({ x: to.x - from.x, y: to.y - from.y }, -rotation);
  const radius = Math.max(Math.abs(x), Math.abs(y)) / 2;
  const middle = rotated({ x: x < 0 ? -radius : radius, y: y < 0 ? -radius : radius }, rotation);
  return Array.from({ length: CIRCLE_POINTS }, (_, i) => {
    const angle = (i / CIRCLE_POINTS) * 2 * Math.PI;
    return {
      x: from.x + middle.x + radius * Math.cos(angle),
      y: from.y + middle.y + radius * Math.sin(angle),
    };
  });
}

/** Keeps what lies in the shape. Nothing moves, and what is trimmed leaves no scrap. */
export function cropBetween(
  item: ImageItem,
  from: Point,
  to: Point,
  shape: CropShape,
  viewScale: number,
): CropResult {
  const outline = cropOutline(item, from, to, shape).map((point) => toImagePoint(item, point));
  const fullArea = item.width * item.height;
  const speck = SPECK_AREA / fullArea;
  const { cutout, scrap } = splitRegion(item.region, outline);
  const region = withoutSpecks(cutout, speck);
  if (regionArea(cutout) === 0) {
    return { problem: 'missed' };
  }
  if (regionArea(region) < MIN_CUT_AREA / viewScale ** 2 / fullArea) {
    return { problem: 'tiny' };
  }
  if (regionArea(scrap) < speck) {
    return { problem: 'nothing-left' };
  }
  // Someone who crops a scrap wants to keep it.
  return { cropped: { ...item, region, isScrap: false } };
}
