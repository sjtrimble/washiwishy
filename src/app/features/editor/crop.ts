/** Pure geometry for trimming a picture to a rectangle. Positions are in board units. */

import { ImageItem } from '../../core/models/board';
import { cornersOf, rectBetween } from './items';
import { CutProblem, MIN_CUT_AREA, SPECK_AREA, toImagePoint } from './lasso';
import { regionArea, splitRegion, withoutSpecks } from './regions';
import { Point } from './viewport';

export type CropResult =
  { cropped: ImageItem; problem?: undefined } | { cropped?: undefined; problem: CutProblem };

export const CROP_MESSAGES: Record<CutProblem, string> = {
  missed: "That didn't touch the picture. Drag across the part you want to keep.",
  tiny: 'That crop is too small. Try a bigger one.',
  'nothing-left': 'That keeps the whole picture. Drag across just a part of it.',
};

/**
 * The corners, on the board, of the rectangle between two opposite corners. Its sides run along
 * the sides of the picture, so a rotated picture is cropped straight.
 */
export function cropOutline(item: ImageItem, from: Point, to: Point): Point[] {
  const { x, y, width, height } = rectBetween(toImagePoint(item, from), toImagePoint(item, to));
  // The box around these two points is the rectangle.
  const diagonal: [number, number][] = [
    [x, y],
    [x + width, y + height],
  ];
  return cornersOf({ ...item, region: [[diagonal]] });
}

/** Keeps what lies in the rectangle. Nothing moves, and what is trimmed leaves no scrap. */
export function cropBetween(
  item: ImageItem,
  from: Point,
  to: Point,
  viewScale: number,
): CropResult {
  const outline = cropOutline(item, from, to).map((corner) => toImagePoint(item, corner));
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
