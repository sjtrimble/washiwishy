import { BoardItem, MultiPolygon } from '../../core/models/board';
import { newId } from '../../core/services/new-id';
import {
  centerOf,
  cornersOf,
  duplicatesOf,
  fanCenters,
  freeSpot,
  idsTouching,
  moveItems,
  pictureSize,
  placeItems,
  rectBetween,
  straightened,
} from './items';

const board = { width: 1600, height: 1200 };

function item(id: string, x: number, y: number, more: Partial<BoardItem> = {}): BoardItem {
  const base = { id, x, y, width: 100, height: 50, rotation: 0 };
  return {
    ...base,
    kind: 'image',
    assetId: 'a',
    region: null,
    isScrap: false,
    paperBorder: false,
    ...more,
  } as BoardItem;
}

describe('items', () => {
  it('makes different ids', () => {
    expect(newId()).toMatch(/^[0-9a-f]{32}$/);
    expect(newId()).not.toBe(newId());
  });

  it('finds corners and center of a rotated item', () => {
    const turned = item('a', 100, 100, { rotation: 90 });
    const [, topRight, bottomRight] = cornersOf(turned);
    expect(topRight.x).toBeCloseTo(100);
    expect(topRight.y).toBeCloseTo(200);
    expect(bottomRight.x).toBeCloseTo(50);
    expect(centerOf(turned).x).toBeCloseTo(75);
    expect(centerOf(turned).y).toBeCloseTo(150);
  });

  it('straightens a drag along its longer direction', () => {
    const from = { x: 10, y: 10 };
    expect(straightened(from, { x: 40, y: 20 })).toEqual({ x: 40, y: 10 });
    expect(straightened(from, { x: 5, y: -30 })).toEqual({ x: 10, y: -30 });
  });

  it('goes by the visible part of a cut picture', () => {
    const region: MultiPolygon = [
      [
        [
          [0.8, 0],
          [1, 0],
          [1, 0.4],
          [0.8, 0.4],
        ],
      ],
    ];
    const cut = item('a', 100, 100, { region });
    expect(centerOf(cut)).toEqual({ x: 190, y: 110 });
    expect(idsTouching([cut], { x: 100, y: 100, width: 50, height: 50 }, board)).toEqual([]);
    expect(idsTouching([cut], { x: 170, y: 100, width: 50, height: 5 }, board)).toEqual(['a']);
    // The part that shows reaches the left edge, though the picture's own corner is beyond it.
    const [moved] = moveItems([cut], ['a'], -9999, 0, board);
    expect(moved.x).toBe(-90);
    expect(centerOf(moved).x).toBe(0);
  });

  it('scales large pictures down and tiny ones up, keeping their shape', () => {
    expect(pictureSize({ width: 4000, height: 3000 }, board)).toEqual({ width: 800, height: 600 });
    expect(pictureSize({ width: 300, height: 200 }, board)).toEqual({ width: 300, height: 200 });
    expect(pictureSize({ width: 16, height: 8 }, board)).toEqual({ width: 80, height: 40 });
  });

  describe('fanCenters', () => {
    it('puts one picture exactly on the point', () => {
      expect(fanCenters({ x: 10, y: 1190 }, 1, board)).toEqual([{ x: 10, y: 1190 }]);
    });

    it('spreads several around the point', () => {
      const centers = fanCenters({ x: 800, y: 600 }, 5, board);
      expect(centers[2]).toEqual({ x: 800, y: 600 });
      expect(new Set(centers.map(({ x }) => x)).size).toBe(5);
    });

    it('stays spread and on the board in a corner, however many there are', () => {
      const centers = fanCenters({ x: 1600, y: 1200 }, 60, board);
      expect(new Set(centers.map(({ x }) => x)).size).toBe(60);
      expect(centers.every(({ x, y }) => x >= 0 && x <= 1600.001 && y >= 0 && y <= 1200.001)).toBe(
        true,
      );
    });
  });

  it('steps away from spots that are taken', () => {
    const start = { x: 800, y: 600 };
    expect(freeSpot(start, [], board)).toEqual(start);
    expect(freeSpot(start, [start, { x: 840, y: 640 }], board)).toEqual({ x: 880, y: 680 });
  });

  describe('moveItems', () => {
    const items = [item('a', 0, 0), item('b', 500, 500), item('c', 900, 900)];

    it('moves only the given items', () => {
      const moved = moveItems(items, ['a', 'b'], 10, 20, board);
      expect(moved.map(({ x, y }) => [x, y])).toEqual([
        [10, 20],
        [510, 520],
        [900, 900],
      ]);
      expect(moved[2]).toBe(items[2]);
    });

    it('stops the whole group when one center reaches the edge', () => {
      const moved = moveItems(items, ['a', 'b'], -9999, 0, board);
      expect(moved.map(({ x }) => x)).toEqual([-50, 450, 900]);
    });
  });

  it('returns the same items when nothing moves or changes', () => {
    const turned = item('a', 300, 200, { rotation: 33 });
    const [atEdge] = moveItems([turned], ['a'], -9999, 0, board);
    expect(moveItems([atEdge], ['a'], -1, 0, board)[0]).toBe(atEdge);
    const { id, x, y, width, height, rotation } = atEdge;
    expect(placeItems([atEdge], [{ id, x, y, width, height, rotation }], board)[0]).toBe(atEdge);
  });

  it('applies a new size and keeps the center on the board', () => {
    const placement = { id: 'a', x: 1590, y: 0, width: 200, height: 100, rotation: 0 };
    const [placed] = placeItems([item('a', 0, 0)], [placement], board);
    expect(placed).toEqual(item('a', 1500, 0, { width: 200, height: 100 }));
  });

  it('duplicates in order with new ids, always visibly offset', () => {
    const items = [item('a', 0, 0), item('b', 10, 10), item('corner', 1550, 1175)];
    const copies = duplicatesOf(items, ['b', 'a'], board);
    expect(copies.map(({ x }) => x)).toEqual([24, 34]);
    expect(copies.map(({ id }) => id)).not.toContain('a');
    const [corner] = duplicatesOf(items, ['corner'], board);
    expect([corner.x, corner.y]).toEqual([1526, 1151]);
    expect(duplicatesOf(items, [], board)).toEqual([]);
  });

  describe('idsTouching', () => {
    const touching = (items: BoardItem[], ax: number, ay: number, bx: number, by: number) =>
      idsTouching(items, rectBetween({ x: ax, y: ay }, { x: bx, y: by }), board);

    it('finds items partly or wholly inside, drawn in any direction', () => {
      const items = [item('a', 0, 0), item('b', 500, 500)];
      expect(touching(items, 90, 40, 10, 10)).toEqual(['a']);
      expect(touching(items, 510, 510, 50, 20)).toEqual(['a', 'b']);
      expect(touching(items, 200, 200, 300, 300)).toEqual([]);
    });

    it('uses the real shape of a rotated item, not the box around it', () => {
      const turned = item('a', 500, 500, { width: 200, height: 200, rotation: 45 });
      expect(touching([turned], 365, 505, 390, 530)).toEqual([]);
      expect(touching([turned], 480, 600, 490, 610)).toEqual(['a']);
    });

    it('ignores parts hidden beyond the board edge', () => {
      expect(touching([item('a', -50, 0)], -40, 10, -10, 40)).toEqual([]);
    });
  });
});
