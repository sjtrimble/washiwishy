import { centerOf } from './items';
import { TAPE_WIDTH } from './tape-designs';
import { stripBetween, tornOutline } from './tape-strips';
import { Point } from './viewport';

const board = { width: 1600, height: 1200 };
const strip = (from: Point, to: Point) => stripBetween('id', 'black', from, to, board);

describe('stripBetween', () => {
  it('runs between the two points at any angle', () => {
    for (const to of [
      { x: 800, y: 700 },
      { x: 500, y: 900 },
      { x: 200, y: 300 },
      { x: 520, y: 100 },
    ]) {
      const from = { x: 500, y: 500 };
      const laid = strip(from, to);
      expect(laid.width).toBeCloseTo(Math.hypot(to.x - from.x, to.y - from.y));
      expect(laid.height).toBe(TAPE_WIDTH);
      expect(centerOf(laid).x).toBeCloseTo((from.x + to.x) / 2);
      expect(centerOf(laid).y).toBeCloseTo((from.y + to.y) / 2);
    }
  });

  it('keeps the pattern upright when drawn right to left', () => {
    const laid = strip({ x: 900, y: 500 }, { x: 300, y: 500 });
    expect(laid.rotation).toBeCloseTo(0);
    expect(laid.x).toBeCloseTo(300);
  });

  it('makes tiny strips long enough to grab', () => {
    expect(strip({ x: 500, y: 500 }, { x: 503, y: 500 }).width).toBe(TAPE_WIDTH);
    expect(strip({ x: 500, y: 500 }, { x: 500, y: 500 }).width).toBe(TAPE_WIDTH);
  });

  it('keeps the center on the board', () => {
    const center = centerOf(strip({ x: -400, y: 600 }, { x: -100, y: 600 }));
    expect(center.x).toBeCloseTo(0);
    expect(center.y).toBeCloseTo(600);
  });
});

describe('tornOutline', () => {
  it('stays inside the strip, close to its ends', () => {
    for (const { x, y } of tornOutline({ width: 300, height: 56 }, 'a')) {
      expect(Math.min(x, 300 - x)).toBeGreaterThanOrEqual(0);
      expect(Math.min(x, 300 - x)).toBeLessThan(6);
      expect(y).toBeGreaterThanOrEqual(0);
      expect(y).toBeLessThanOrEqual(56);
    }
  });

  it('keeps the same tear at any length, and differs between strips', () => {
    const insets = (width: number, seed: string) =>
      tornOutline({ width, height: 56 }, seed).map(({ x }) => Math.min(x, width - x).toFixed(6));
    expect(insets(900, 'a')).toEqual(insets(200, 'a'));
    expect(insets(200, 'b')).not.toEqual(insets(200, 'a'));
  });
});
