import { MultiPolygon } from '../../core/models/board';
import { seededRandom } from '../../core/services/seeded-random';
import { regionArea, regionBounds, splitRegion, withoutSpecks } from './regions';
import { Point } from './viewport';

const box = (left: number, top: number, right: number, bottom: number): Point[] => [
  { x: left, y: top },
  { x: right, y: top },
  { x: right, y: bottom },
  { x: left, y: bottom },
];

describe('regions', () => {
  it('splits a whole picture in two', () => {
    const { cutout, scrap } = splitRegion(null, box(0, 0, 0.25, 1));
    expect(regionArea(cutout)).toBeCloseTo(0.25);
    expect(regionArea(scrap)).toBeCloseTo(0.75);
    expect(regionBounds(scrap)).toEqual({ x: 0.25, y: 0, width: 0.75, height: 1 });
  });

  it('leaves a hole in the scrap', () => {
    const { scrap } = splitRegion(null, box(0.25, 0.25, 0.75, 0.75));
    expect(scrap).toHaveLength(1);
    expect(scrap[0]).toHaveLength(2);
    expect(regionArea(scrap)).toBeCloseTo(0.75);
    expect(regionBounds(scrap)).toEqual({ x: 0, y: 0, width: 1, height: 1 });
  });

  it('keeps a scrap in several pieces together', () => {
    const { scrap } = splitRegion(null, box(0.4, -1, 0.6, 2));
    expect(scrap).toHaveLength(2);
    expect(regionArea(scrap)).toBeCloseTo(0.8);
  });

  it('cuts across a hole, and keeps a piece that lies inside one', () => {
    const { scrap: ring } = splitRegion(null, box(0.2, 0.2, 0.8, 0.8));
    expect(regionArea(splitRegion(ring, box(0, 0, 0.5, 1)).cutout)).toBeCloseTo(0.5 - 0.18);

    const island = splitRegion(null, box(0.4, 0.4, 0.6, 0.6)).cutout;
    const { cutout } = splitRegion([...ring, ...island], box(-1, -1, 2, 2));
    expect(cutout).toHaveLength(2);
    expect(regionArea(cutout)).toBeCloseTo(0.64 + 0.04);
  });

  it('takes only what lies on the picture, or nothing', () => {
    expect(regionArea(splitRegion(null, box(0.5, 0.5, 9, 9)).cutout)).toBeCloseTo(0.25);
    const { cutout, scrap } = splitRegion(null, box(2, 2, 3, 3));
    expect(cutout).toEqual([]);
    expect(regionArea(scrap)).toBe(1);
    expect(splitRegion(null, [{ x: 0.5, y: 0.5 }]).cutout).toEqual([]);
  });

  it('keeps both loops of a figure eight', () => {
    const eight = [box(0, 0, 0.5, 0.5)[0], { x: 0.5, y: 0.5 }, { x: 0.5, y: 0 }, { x: 0, y: 0.5 }];
    expect(regionArea(splitRegion(null, eight).cutout)).toBeCloseTo(0.125);
  });

  it('leaves no hole where the line circles inside itself, in either direction', () => {
    const outer = box(0.1, 0.1, 0.9, 0.9);
    const inner = box(0.3, 0.3, 0.7, 0.7);
    for (const loop of [inner, [inner[0], ...inner.slice(1).reverse()]]) {
      const line = [...outer, outer[0], ...loop, loop[0]];
      const { cutout } = splitRegion(null, line);
      expect(cutout.every((polygon) => polygon.length === 1)).toBe(true);
      expect(regionArea(cutout)).toBeCloseTo(0.64);
    }
  });

  it('never gains or loses area, however often wobbly lines cut the same picture', () => {
    const random = seededRandom(7);
    for (let picture = 0; picture < 40; picture++) {
      let region: MultiPolygon | null = null;
      for (let cut = 0; cut < 8; cut++) {
        const center = { x: random(0, 1), y: random(0, 1) };
        const radius = random(0.05, 0.5);
        const turns = cut % 3 === 0 ? 2 : 1;
        const line = Array.from({ length: 80 }, (_, i) => {
          const angle = (i / 80) * 2 * Math.PI * turns;
          const reach = radius * (1 + 0.4 * Math.sin(3 * angle) + random(-0.1, 0.1));
          return {
            x: center.x + reach * Math.cos(angle),
            y: center.y + reach * Math.sin(angle),
          };
        });
        const { cutout, scrap } = splitRegion(region, line);
        expect(regionArea(cutout) + regionArea(scrap)).toBeCloseTo(regionArea(region), 4);
        region = cut % 2 === 0 || regionArea(cutout) < 0.05 ? scrap : cutout;
      }
    }
  });

  it('drops specks', () => {
    const big = splitRegion(null, box(0, 0, 0.5, 0.5)).cutout;
    const speck = splitRegion(null, box(0.9, 0.9, 0.901, 0.901)).cutout;
    expect(withoutSpecks([...big, ...speck], 0.0001)).toEqual(big);
  });
});
