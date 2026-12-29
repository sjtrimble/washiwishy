import { ImageItem, TapeItem } from '../../core/models/board';
import { exportFileName, exportSize, itemsToExport, placeOnPage } from './export-rules';

describe('exportFileName', () => {
  it.each([
    ['Big plans 2027', 'big-plans-2027.png'],
    ['  Mom’s "best" trip!  ', 'moms-best-trip.png'],
    ['../../etc/passwd', 'etc-passwd.png'],
    ['a/b\\c:d*e?f<g>h|i', 'a-b-c-d-e-f-g-h-i.png'],
    ['Café 東京', 'café-東京.png'],
    ['🎉🎉', 'board.png'],
    ['', 'board.png'],
  ])('turns %j into %s', (name, file) => {
    expect(exportFileName(name, 'png')).toBe(file);
  });

  it('keeps long names short and ends in the format', () => {
    expect(exportFileName('a'.repeat(300), 'pdf')).toBe(`${'a'.repeat(80)}.pdf`);
  });
});

describe('exportSize', () => {
  it('makes the longest side the given length', () => {
    expect(exportSize({ width: 1600, height: 1200 }, 3000)).toEqual({ width: 3000, height: 2250 });
    expect(exportSize({ width: 1200, height: 1600 }, 3000)).toEqual({ width: 2250, height: 3000 });
    expect(exportSize({ width: 1200, height: 1200 }, 600)).toEqual({ width: 600, height: 600 });
  });
});

describe('placeOnPage', () => {
  it.each([
    ['landscape', { width: 1600, height: 1200 }, { width: 792, height: 612 }],
    ['portrait', { width: 1200, height: 1600 }, { width: 612, height: 792 }],
    ['square', { width: 1200, height: 1200 }, { width: 612, height: 792 }],
  ])('fits a %s board inside the margins, centered and in shape', (_, size, page) => {
    const { page: actual, board } = placeOnPage(size);
    expect(actual).toEqual(page);
    expect(board.width / board.height).toBeCloseTo(size.width / size.height);
    expect(board.x + board.width / 2).toBeCloseTo(page.width / 2);
    expect(board.y + board.height / 2).toBeCloseTo(page.height / 2);
    // As large as possible: one side touches its half-inch margins, neither goes past them.
    expect(Math.min(board.x, board.y)).toBeCloseTo(36);
  });
});

describe('itemsToExport', () => {
  const box = { x: 0, y: 0, width: 1, height: 1, rotation: 0 };
  const picture = (id: string, isScrap: boolean): ImageItem => ({
    ...box,
    id,
    kind: 'image',
    assetId: 'a',
    region: null,
    isScrap,
    paperBorder: false,
  });
  const tape: TapeItem = { ...box, id: 'tape', kind: 'tape', tapeId: 'black' };
  const items = [picture('scrap', true), tape, picture('cutout', false)];

  it('leaves scraps out unless asked, and keeps the layer order', () => {
    expect(itemsToExport(items, false).map(({ id }) => id)).toEqual(['tape', 'cutout']);
    expect(itemsToExport(items, true)).toEqual(items);
  });
});
