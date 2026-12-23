/**
 * Pure math for the visible part of a picture, in 0-1 image coordinates. null means the whole
 * picture. The only file that uses clipper2-ts.
 */

import {
  ClipType,
  FillRule,
  Path64,
  PolyPath64,
  PolyTree64,
  booleanOpWithPolyTree,
} from 'clipper2-ts';

import { MultiPolygon } from '../../core/models/board';
import { Point, Rect } from './viewport';

/** Clipper works in whole numbers. This is far finer than the pixels of any picture. */
const STEPS = 1_000_000;

type Ring = MultiPolygon[number][number];

const WHOLE: MultiPolygon = [
  [
    [
      [0, 0],
      [1, 0],
      [1, 1],
      [0, 1],
    ],
  ],
];

/**
 * Cuts a region along an outline, which may cross itself or leave the picture. Like scissors, the
 * cutout is everything the outline goes around. Both results can have several pieces and holes,
 * and are empty when nothing is left.
 *
 * Loops smaller than `smallestLoop`, a share of the picture, are ignored unless there is no larger
 * one. A line that runs past its own start leaves such slivers.
 */
export function splitRegion(
  region: MultiPolygon | null,
  outline: readonly Point[],
  smallestLoop = 0,
): { cutout: MultiPolygon; scrap: MultiPolygon } {
  const subject = toPaths(region ?? WHOLE);
  const drawn = outline.map(({ x, y }) => toStep(x, y));
  // The outermost rings alone, so a line that crosses itself leaves no surprise holes.
  const loops = piecesOf(clip(ClipType.Union, [drawn], [], FillRule.NonZero)).map((piece) => {
    const path = piece.poly ?? [];
    return { path, area: ringArea(path.map(({ x, y }) => [x / STEPS, y / STEPS])) };
  });
  const largest = Math.max(...loops.map(({ area }) => area));
  const enclosed = loops
    .filter(({ area }) => area >= Math.min(smallestLoop, largest))
    .map(({ path }) => path);
  return {
    cutout: toRegion(clip(ClipType.Intersection, subject, enclosed, FillRule.EvenOdd)),
    scrap: toRegion(clip(ClipType.Difference, subject, enclosed, FillRule.EvenOdd)),
  };
}

/** The share of the picture that is visible, from 0 to 1. */
export function regionArea(region: MultiPolygon | null): number {
  return (region ?? WHOLE).reduce((sum, polygon) => sum + polygonArea(polygon), 0);
}

/** Leaves out pieces smaller than a share of the picture, which are too small to see. */
export function withoutSpecks(region: MultiPolygon, smallest: number): MultiPolygon {
  return region.filter((polygon) => polygonArea(polygon) >= smallest);
}

/** The smallest upright box around the visible part. */
export function regionBounds(region: MultiPolygon | null): Rect {
  // Holes are always inside the first ring.
  const points = (region ?? WHOLE).flatMap(([outer]) => outer);
  if (points.length === 0) {
    return { x: 0, y: 0, width: 1, height: 1 };
  }
  let [left, top] = points[0];
  let [right, bottom] = points[0];
  for (const [x, y] of points) {
    left = Math.min(left, x);
    right = Math.max(right, x);
    top = Math.min(top, y);
    bottom = Math.max(bottom, y);
  }
  return { x: left, y: top, width: right - left, height: bottom - top };
}

function polygonArea([outer, ...holes]: Ring[]): number {
  return holes.reduce((left, hole) => left - ringArea(hole), ringArea(outer));
}

function ringArea(ring: Ring): number {
  const twice = ring.reduce((sum, [x, y], i) => {
    const [nextX, nextY] = ring[(i + 1) % ring.length];
    return sum + x * nextY - nextX * y;
  }, 0);
  return Math.abs(twice) / 2;
}

function clip(type: ClipType, subject: Path64[], by: Path64[], rule: FillRule): PolyTree64 {
  const tree = new PolyTree64();
  booleanOpWithPolyTree(type, subject, by, tree, rule);
  return tree;
}

const toStep = (x: number, y: number) => ({ x: Math.round(x * STEPS), y: Math.round(y * STEPS) });

function toPaths(region: MultiPolygon): Path64[] {
  return region.flat().map((ring) => ring.map(([x, y]) => toStep(x, y)));
}

/** Clipper nests rings: pieces, the holes in them, pieces lying in those holes, and so on. */
function toRegion(parent: PolyPath64): MultiPolygon {
  return piecesOf(parent).flatMap((piece) => {
    const holes = piecesOf(piece);
    return [[piece, ...holes].map(toRing), ...holes.flatMap(toRegion)];
  });
}

function piecesOf(parent: PolyPath64): PolyPath64[] {
  return Array.from({ length: parent.count }, (_, i) => parent.child(i));
}

function toRing({ poly }: PolyPath64): Ring {
  return (poly ?? []).map(({ x, y }) => [x / STEPS, y / STEPS]);
}
