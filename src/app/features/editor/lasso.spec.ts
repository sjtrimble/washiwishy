import { ImageItem } from '../../core/models/board';
import { seededRandom } from '../../core/services/seeded-random';
import { cornersOf } from './items';
import { CutResult, cutWithLasso, tidyLine, toImagePoint } from './lasso';
import { regionArea, regionBounds } from './regions';
import { Point } from './viewport';

const picture: ImageItem = {
  id: 'a',
  kind: 'image',
  assetId: 'asset',
  x: 700,
  y: 300,
  width: 400,
  height: 200,
  rotation: 0,
  region: null,
  isScrap: false,
  paperBorder: false,
};

const circle = (center: Point, radius: number, count = 120): Point[] =>
  Array.from({ length: count }, (_, i) => {
    const angle = (i / (count - 1)) * 2 * Math.PI;
    return { x: center.x + radius * Math.cos(angle), y: center.y + radius * Math.sin(angle) };
  });

function parts(result: CutResult) {
  if (result.problem) {
    throw new Error(result.problem);
  }
  return result;
}

const areaOnBoard = (item: ImageItem) => regionArea(item.region) * item.width * item.height;

describe('lasso', () => {
  it('finds image coordinates on a rotated and resized picture', () => {
    const turned = { ...picture, width: 900, height: 120, rotation: 211 };
    const [topLeft, topRight, bottomRight] = cornersOf(turned).map((p) => toImagePoint(turned, p));
    expect(topLeft.x).toBeCloseTo(0);
    expect(topLeft.y).toBeCloseTo(0);
    expect(topRight.x).toBeCloseTo(1);
    expect(topRight.y).toBeCloseTo(0);
    expect(bottomRight.x).toBeCloseTo(1);
    expect(bottomRight.y).toBeCloseTo(1);
  });

  it.each([0, 37, 90, -140])('cuts where the line was drawn at %d degrees', (rotation) => {
    const turned = { ...picture, rotation };
    const [a, , c] = cornersOf(turned);
    const center = { x: (a.x + c.x) / 2, y: (a.y + c.y) / 2 };
    const { cutout, scrap } = parts(cutWithLasso(turned, circle(center, 50), 1, 'scrap'));
    expect(areaOnBoard(cutout) / (Math.PI * 50 ** 2)).toBeCloseTo(1, 1);
    expect(areaOnBoard(cutout) + areaOnBoard(scrap)).toBeCloseTo(400 * 200, 0);
    const { x, y, width, height } = regionBounds(cutout.region);
    expect(x + width / 2).toBeCloseTo(0.5, 2);
    expect(y + height / 2).toBeCloseTo(0.5, 2);
    expect(cutout).toMatchObject({ id: 'a', x: 700, y: 300, rotation, isScrap: false });
    expect(scrap).toMatchObject({ id: 'scrap', x: 700, y: 300, rotation, isScrap: true });
  });

  it('cuts a scrap again', () => {
    const first = parts(cutWithLasso(picture, circle({ x: 800, y: 400 }, 60), 1, 'one'));
    const second = parts(cutWithLasso(first.scrap, circle({ x: 860, y: 400 }, 60), 1, 'two'));
    expect(second.cutout).toMatchObject({ id: 'one', isScrap: false });
    expect(areaOnBoard(second.cutout)).toBeLessThan(Math.PI * 60 ** 2 * 0.95);
    expect(areaOnBoard(second.cutout) + areaOnBoard(second.scrap)).toBeCloseTo(
      areaOnBoard(first.scrap),
      0,
    );
  });

  it('cuts one clean piece when the line runs past its start', () => {
    // A flower shape, drawn a little further than once around.
    const line = Array.from({ length: 61 }, (_, i) => {
      const angle = (i / 60) * 6.4;
      const reach = 80 * (1 + 0.12 * Math.sin(5 * angle));
      return { x: 900 + reach * Math.cos(angle), y: 400 + reach * Math.sin(angle) };
    });
    const { cutout, scrap } = parts(cutWithLasso(picture, line, 0.6, 'scrap'));
    expect(cutout.region).toHaveLength(1);
    expect(scrap.region).toHaveLength(1);
    expect(scrap.region![0]).toHaveLength(2);
    expect(areaOnBoard(cutout) + areaOnBoard(scrap)).toBeCloseTo(400 * 200, 0);
  });

  it('says why nothing was cut', () => {
    const problem = (line: Point[], scale = 1) => cutWithLasso(picture, line, scale, 's').problem;
    const middle = { x: 900, y: 400 };
    expect(problem(circle({ x: 100, y: 100 }, 50))).toBe('missed');
    expect(problem([middle, { x: 950, y: 420 }])).toBe('missed');
    expect(problem(circle(middle, 5))).toBe('tiny');
    expect(problem(circle(middle, 5), 4)).toBeUndefined();
    expect(problem(circle(middle, 900))).toBe('nothing-left');
  });

  describe('tidyLine', () => {
    const distance = (point: Point, line: Point[]) =>
      Math.min(
        ...line.slice(1).map((to, i) => {
          const from = line[i];
          const [dx, dy] = [to.x - from.x, to.y - from.y];
          const along = ((point.x - from.x) * dx + (point.y - from.y) * dy) / (dx * dx + dy * dy);
          const t = Math.min(Math.max(along || 0, 0), 1);
          return Math.hypot(point.x - from.x - t * dx, point.y - from.y - t * dy);
        }),
      );

    it.each([0.5, 1, 4])('drops most points but stays within 2 pixels (pixel = %d)', (pixel) => {
      const random = seededRandom(3);
      const shaky = circle({ x: 0, y: 0 }, 200 * pixel, 600).map(({ x, y }) => ({
        x: x + random(-0.5, 0.5) * pixel,
        y: y + random(-0.5, 0.5) * pixel,
      }));
      const tidy = tidyLine(shaky, pixel);
      expect(tidy.length).toBeLessThan(200);
      expect(Math.max(...shaky.map((point) => distance(point, tidy)))).toBeLessThan(2 * pixel);
    });

    it('keeps sharp corners and a line that ends where it began', () => {
      const square = [
        { x: 0, y: 0 },
        { x: 100, y: 0 },
        { x: 100, y: 100 },
        { x: 0, y: 100 },
        { x: 0, y: 0 },
      ];
      const tidy = tidyLine(square, 1);
      expect(tidy).toHaveLength(5);
      tidy.forEach((point, i) =>
        expect(Math.hypot(point.x - square[i].x, point.y - square[i].y)).toBeLessThanOrEqual(1.001),
      );
    });
  });
});
