import { ImageItem } from '../../core/models/board';
import { CropResult, cropBetween, cropOutline } from './crop';
import { cornersOf, rotated } from './items';
import { cutWithLasso } from './lasso';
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

function cropped(result: CropResult): ImageItem {
  if (result.problem) {
    throw new Error(result.problem);
  }
  return result.cropped!;
}

describe('crop', () => {
  it.each([0, 37, 90, -140])('trims straight along the picture at %d degrees', (rotation) => {
    const turned = { ...picture, rotation };
    const at = (x: number, y: number): Point => {
      const point = rotated({ x, y }, rotation);
      return { x: turned.x + point.x, y: turned.y + point.y };
    };
    // From a quarter to three quarters of each side, dragged from bottom right to top left.
    const [from, to] = [at(300, 150), at(100, 50)];
    const outline = cropOutline(turned, from, to, 'rectangle');
    [at(100, 50), at(300, 50), at(300, 150), at(100, 150)].forEach((corner, i) => {
      expect(outline[i].x).toBeCloseTo(corner.x);
      expect(outline[i].y).toBeCloseTo(corner.y);
    });

    const result = cropped(cropBetween(turned, from, to, 'rectangle', 1));
    const bounds = regionBounds(result.region);
    expect(bounds.x).toBeCloseTo(0.25);
    expect(bounds.y).toBeCloseTo(0.25);
    expect(regionArea(result.region)).toBeCloseTo(0.25);
    expect(result).toEqual({ ...turned, region: result.region });
  });

  it('keeps only what is on the picture when dragged past its edge', () => {
    const { region } = cropped(
      cropBetween(picture, { x: 900, y: 0 }, { x: 5000, y: 5000 }, 'rectangle', 1),
    );
    expect(regionBounds(region)).toEqual({ x: 0.5, y: 0, width: 0.5, height: 1 });
  });

  it('trims a picture that was already cut, and rescues a scrap', () => {
    const hole = cornersOf({ x: 850, y: 350, width: 100, height: 100, rotation: 0 });
    const { scrap } = cutWithLasso(picture, hole, 1, 'scrap') as { scrap: ImageItem };
    const result = cropped(
      cropBetween(scrap, { x: 700, y: 300 }, { x: 900, y: 500 }, 'rectangle', 1),
    );
    expect(result.isScrap).toBe(false);
    expect(regionArea(result.region)).toBeCloseTo(regionArea(scrap.region) / 2, 2);
  });

  it.each([0, 37, 90, -140])('trims to a true circle at %d degrees', (rotation) => {
    // Stretched, so a circle on the board is not one in image coordinates.
    const turned = { ...picture, rotation, width: 600 };
    const at = (x: number, y: number): Point => {
      const point = rotated({ x, y }, rotation);
      return { x: turned.x + point.x, y: turned.y + point.y };
    };
    // Up and to the left. The longer side of the drag, 120, is the width of the circle.
    const [from, to] = [at(400, 170), at(280, 100)];
    const center = at(340, 110);
    for (const point of cropOutline(turned, from, to, 'circle')) {
      expect(Math.hypot(point.x - center.x, point.y - center.y)).toBeCloseTo(60);
    }
    const { region } = cropped(cropBetween(turned, from, to, 'circle', 1));
    expect(regionArea(region) * 600 * 200).toBeCloseTo(Math.PI * 60 ** 2, -1);
    const bounds = regionBounds(region);
    expect(bounds.width * 600).toBeCloseTo(120, 0);
    expect(bounds.height * 200).toBeCloseTo(120, 0);
  });

  it('flattens a circle where it leaves the picture', () => {
    const { region } = cropped(
      cropBetween(picture, { x: 600, y: 300 }, { x: 800, y: 500 }, 'circle', 1),
    );
    expect(regionArea(region) * 400 * 200).toBeCloseTo((Math.PI * 100 ** 2) / 2, -1);
  });

  it('says why nothing was cropped', () => {
    const problem = (from: Point, to: Point) =>
      cropBetween(picture, from, to, 'rectangle', 1).problem;
    expect(problem({ x: 0, y: 0 }, { x: 100, y: 100 })).toBe('missed');
    expect(problem({ x: 800, y: 400 }, { x: 900, y: 400 })).toBe('missed');
    expect(problem({ x: 800, y: 400 }, { x: 805, y: 405 })).toBe('tiny');
    expect(problem({ x: 0, y: 0 }, { x: 2000, y: 2000 })).toBe('nothing-left');
  });
});
