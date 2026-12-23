import { BoardItem, ImageItem, MultiPolygon, TapeItem } from '../../core/models/board';
import { restoreOriginals, withPaperBorder, withoutScraps } from './cut-pictures';
import { centerOf } from './items';

const board = { width: 1600, height: 1200 };
const place = { x: 100, y: 100, width: 400, height: 200, rotation: 0 };
const rightEdge: MultiPolygon = [
  [
    [
      [0.8, 0],
      [1, 0],
      [1, 1],
      [0.8, 1],
    ],
  ],
];
const whole: ImageItem = {
  ...place,
  id: 'whole',
  kind: 'image',
  assetId: 'asset',
  region: null,
  isScrap: false,
  paperBorder: false,
};
const cutout: ImageItem = { ...whole, id: 'cutout', region: rightEdge };
const scrap: ImageItem = { ...cutout, id: 'scrap', isScrap: true };
const tape: TapeItem = { ...place, id: 'tape', kind: 'tape', tapeId: 'black' };
const items: BoardItem[] = [whole, cutout, scrap, tape];
const all = items.map(({ id }) => id);

describe('cut pictures', () => {
  it('makes only the chosen cut pictures whole', () => {
    const bordered = { ...cutout, paperBorder: true };
    const restored = restoreOriginals([whole, bordered, scrap, tape], ['whole', 'cutout'], board);
    expect(restored).toEqual([whole, { ...whole, id: 'cutout' }, scrap, tape]);
    expect(restored[0]).toBe(whole);
    expect(restoreOriginals([scrap], ['scrap'], board)).toEqual([{ ...whole, id: 'scrap' }]);
  });

  it('keeps a restored picture where it can be grabbed', () => {
    const [restored] = restoreOriginals([{ ...cutout, x: -350 }], ['cutout'], board);
    expect(centerOf(restored).x).toBe(0);
  });

  it('puts a paper border on cutouts, not on whole pictures, scraps or tape', () => {
    const bordered = withPaperBorder(items, all, true);
    expect(bordered).toEqual([whole, { ...cutout, paperBorder: true }, scrap, tape]);
    expect(withPaperBorder(bordered, all, true)[1]).toBe(bordered[1]);
    expect(withPaperBorder(bordered, all, false)).toEqual(items);
  });

  it('drops scraps and nothing else', () => {
    expect(withoutScraps(items)).toEqual([whole, cutout, tape]);
  });
});
