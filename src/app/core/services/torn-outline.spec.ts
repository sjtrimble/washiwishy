import { tornOutline } from './torn-outline';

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
