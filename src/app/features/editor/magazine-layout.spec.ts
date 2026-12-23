import { rotated } from './items';
import { Scrap, magazineLayout } from './magazine-layout';
import { MAGAZINE_PAPERS, NOTE_INK, NOTE_PAPERS, TEXT_STYLES } from './text-styles';

/** Every letter is a bit wider than half its height. */
const rulerFor = () => (text: string) => text.length * 0.6;
const layout = (text: string, width = 8, seed = 7) => magazineLayout(text, width, seed, rulerFor);
const lettersOf = (scraps: readonly Scrap[]) => scraps.map(({ character }) => character).join('');
/** Everything but the place on the board. */
const look = ({ character, fontId, paper, ink, size, rotation, outline }: Scrap) => ({
  character,
  fontId,
  paper,
  ink,
  size,
  rotation,
  outline,
});
/** Letters grouped by line. Lines are much farther apart than letters in a line are uneven. */
const rowsOf = (scraps: readonly Scrap[]) => {
  const rows: Scrap[][] = [];
  scraps.forEach((scrap, i) => {
    if (i === 0 || scrap.y - scraps[i - 1].y > 1) {
      rows.push([]);
    }
    rows.at(-1)!.push(scrap);
  });
  return rows;
};

describe('magazineLayout', () => {
  it('gives the same result every time, and another one for another seed', () => {
    expect(layout('Dream big')).toEqual(layout('Dream big'));
    expect(layout('Dream big', 8, 8).scraps.map(look)).not.toEqual(
      layout('Dream big').scraps.map(look),
    );
  });

  it('keeps letters in order, left to right and line by line', () => {
    const { scraps } = layout('Plot twist pending\nsoon', 8);
    expect(lettersOf(scraps)).toBe('Plottwistpendingsoon');
    const rows = rowsOf(scraps);
    expect(rows.map(lettersOf)).toEqual(['Plot', 'twist', 'pending', 'soon']);
    for (const row of rows) {
      row.slice(1).forEach((scrap, i) => expect(scrap.x).toBeGreaterThan(row[i].x));
    }
  });

  it('stays inside the width and breaks words that are too long', () => {
    const { scraps } = layout('extraordinary', 4);
    expect(lettersOf(scraps)).toBe('extraordinary');
    expect(rowsOf(scraps).length).toBeGreaterThan(1);
    for (const { x, width } of scraps) {
      expect(x - width / 2).toBeGreaterThanOrEqual(-0.01);
      expect(x + width / 2).toBeLessThanOrEqual(4.01);
    }
  });

  it('never covers a letter with the scrap next to it', () => {
    for (let seed = 0; seed < 200; seed++) {
      const { scraps } = layout('minimum', 50, seed);
      scraps.slice(1).forEach((scrap, i) => {
        const before = scraps[i];
        const paperStart =
          scrap.x + Math.min(...scrap.outline.map((corner) => rotated(corner, scrap.rotation).x));
        const letterEnd = before.x + (0.6 * before.size) / 2;
        expect(paperStart).toBeGreaterThan(letterEnd);
      });
    }
  });

  it('keeps the look of letters when the text is edited or wraps differently', () => {
    const before = layout('Dream').scraps.map(look);
    expect(layout('Dream big').scraps.slice(0, 5).map(look)).toEqual(before);
    expect(layout('Dram').scraps.map(look)).toEqual(before.filter((_, i) => i !== 2));
    expect(layout('Dream', 2).scraps.map(look)).toEqual(before);
  });

  it('gives repeated letters different looks', () => {
    const [first, second] = layout('oo').scraps.map(look);
    expect(first).not.toEqual(second);
  });

  it('keeps accents with their letter, and makes empty text one line high', () => {
    expect(layout('e\u0301a').scraps.map(({ character }) => character)).toEqual(['e\u0301', 'a']);
    expect(layout('').scraps).toEqual([]);
    expect(layout('').height).toBe(layout('a').height);
    expect(layout('a\n\nb').height).toBeCloseTo(3 * layout('a').height);
  });
});

describe('paper colors', () => {
  const luminance = (hex: string) => {
    const [r, g, b] = [1, 3, 5]
      .map((i) => parseInt(hex.slice(i, i + 2), 16) / 255)
      .map((value) => (value <= 0.04045 ? value / 12.92 : ((value + 0.055) / 1.055) ** 2.4));
    return 0.2126 * r + 0.7152 * g + 0.0722 * b;
  };

  it('are easy to read letters on', () => {
    const pairs = [
      ...MAGAZINE_PAPERS,
      ...NOTE_PAPERS.map(({ value }) => ({ paper: value, ink: NOTE_INK })),
    ];
    for (const { paper, ink } of pairs) {
      const [dark, light] = [luminance(paper), luminance(ink)].sort((a, b) => a - b);
      expect((light + 0.05) / (dark + 0.05)).toBeGreaterThanOrEqual(4.5);
    }
  });

  it('start a note on one of its papers', () => {
    expect(NOTE_PAPERS.map(({ value }) => value)).toContain(TEXT_STYLES.note.color);
  });
});
