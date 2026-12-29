import { TAPE_DESIGNS, TAPE_WIDTH, findTape } from './tape-designs';

describe('tape designs', () => {
  it('offers the five designs', () => {
    expect(TAPE_DESIGNS.map(({ id }) => id)).toEqual([
      'violet-squiggle',
      'gray-check',
      'pink-floral',
      'black',
      'blue-clouds',
    ]);
    expect(findTape('black')?.name).toBe('Black');
    expect(findTape('nope')).toBeUndefined();
  });

  it('is slightly see-through, except black', () => {
    for (const { id, opacity } of TAPE_DESIGNS) {
      expect(opacity < 1).toBe(id !== 'black');
    }
  });

  it.each(TAPE_DESIGNS.map((design) => [design.id, design] as const))(
    'draws %s as valid SVG that keeps whole pixels',
    (_, { svg, tileLength }) => {
      const root = new DOMParser().parseFromString(svg, 'image/svg+xml').documentElement;
      expect(root.tagName).toBe('svg');
      expect(root.getAttribute('width')).toBe(String(tileLength));
      expect(root.getAttribute('height')).toBe(String(TAPE_WIDTH));
      expect(tileLength % 4).toBe(0);
    },
  );
});
