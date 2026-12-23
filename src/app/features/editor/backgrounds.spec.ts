import {
  BACKGROUND_COLORS,
  BACKGROUND_PATTERNS,
  findPattern,
  tileResolution,
  wrapped,
} from './backgrounds';

describe('backgrounds', () => {
  it('offers 8 different colors and 4 patterns', () => {
    expect(new Set(BACKGROUND_COLORS.map((color) => color.value)).size).toBe(8);
    expect(BACKGROUND_PATTERNS.map((pattern) => pattern.id)).toEqual([
      'cork',
      'linen',
      'dot-grid',
      'kraft',
    ]);
  });

  it('writes valid SVG with an explicit size', () => {
    for (const pattern of BACKGROUND_PATTERNS) {
      const root = new DOMParser().parseFromString(pattern.svg, 'image/svg+xml').documentElement;
      expect(root.tagName).toBe('svg');
      expect(root.getAttribute('width')).toBe(String(pattern.tileSize));
      expect(pattern.svg).not.toContain('NaN');
    }
  });

  it('finds patterns by id', () => {
    expect(findPattern('cork')?.name).toBe('Cork');
    expect(findPattern('nope')).toBeUndefined();
  });

  describe('wrapped', () => {
    const copies = (x: number, y: number) => {
      const drawn: [number, number][] = [];
      wrapped(x, y, 10, 100, (cx, cy) => {
        drawn.push([cx, cy]);
        return '';
      });
      return drawn;
    };

    it('draws a shape inside the tile once', () => {
      expect(copies(50, 50)).toEqual([[50, 50]]);
    });

    it('repeats a shape on the opposite edge', () => {
      expect(copies(95, 50)).toEqual([
        [-5, 50],
        [95, 50],
      ]);
    });

    it('repeats a corner shape in all four corners', () => {
      expect(copies(5, 5)).toHaveLength(4);
    });
  });

  it('steps tile resolution in powers of two within limits', () => {
    expect([0.01, 0.4, 0.5, 0.6, 3, 50].map(tileResolution)).toEqual([0.25, 0.5, 0.5, 1, 4, 4]);
    for (const { tileSize } of BACKGROUND_PATTERNS) {
      expect(Number.isInteger(tileSize * tileResolution(0))).toBe(true);
    }
  });
});
