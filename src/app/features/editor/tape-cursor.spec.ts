import { tapeCursor } from './tape-cursor';

describe('tapeCursor', () => {
  it('is a valid picture in the color of the tape, with a hotspot inside it', () => {
    const [, encoded, x, y] = /^url\("data:image\/svg\+xml,(.*)"\) (\d+) (\d+)$/.exec(
      tapeCursor('#8d6fd1'),
    )!;
    const svg = decodeURIComponent(encoded);
    const root = new DOMParser().parseFromString(svg, 'image/svg+xml').documentElement;
    expect(root.tagName).toBe('svg');
    expect(svg).toContain('#8d6fd1');
    expect(Math.max(Number(x), Number(y))).toBeLessThan(Number(root.getAttribute('width')));
  });
});
