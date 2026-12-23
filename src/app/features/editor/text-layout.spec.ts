import { TextItem } from '../../core/models/board';
import { centerOf } from './items';
import { charactersOf, linesOf, textHeight, withBackground, wrapText } from './text-layout';
import { LINE_HEIGHT } from './text-styles';

/** Every character is as wide as the font is high. */
const widthOf = (text: string) => charactersOf(text).length;

describe('wrapText', () => {
  it('breaks at spaces, and keeps the line breaks people type', () => {
    expect(wrapText('one two three', 7, widthOf)).toEqual(['one two', 'three']);
    expect(wrapText('a\n\nb', 7, widthOf)).toEqual(['a', '', 'b']);
    expect(wrapText('', 7, widthOf)).toEqual(['']);
  });

  it('does not count the space at the end of a line', () => {
    expect(wrapText('abc def', 3, widthOf)).toEqual(['abc', 'def']);
  });

  it('breaks after a hyphen between letters only', () => {
    expect(wrapText('well-made', 5, widthOf)).toEqual(['well-', 'made']);
    expect(wrapText('x -5', 3, widthOf)).toEqual(['x', '-5']);
  });

  it('breaks words that are too long, without splitting accents or emoji', () => {
    expect(wrapText('a abcdef', 4, widthOf)).toEqual(['a', 'abcd', 'ef']);
    const accented = 'e\u0301';
    expect(wrapText(accented.repeat(3), 2, widthOf)).toEqual([accented.repeat(2), accented]);
    expect(wrapText('👩‍👧👩‍👧', 1, widthOf)).toEqual(['👩‍👧', '👩‍👧']);
  });

  it('puts one character on each line when nothing fits', () => {
    expect(wrapText('abc', 0.5, widthOf)).toEqual(['a', 'b', 'c']);
  });
});

describe('textHeight', () => {
  it('grows with the lines, and with everything else when scaled', () => {
    const item = { text: 'one two three', style: 'plain', width: 70, fontSize: 10 } as const;
    expect(textHeight(item, widthOf)).toBeCloseTo(2 * LINE_HEIGHT * 10);
    expect(textHeight({ ...item, width: 210, fontSize: 30 }, widthOf)).toBeCloseTo(
      2 * LINE_HEIGHT * 30,
    );
    expect(textHeight({ ...item, width: 130 }, widthOf)).toBeCloseTo(LINE_HEIGHT * 10);
  });
});

describe('withBackground', () => {
  const item: TextItem = {
    kind: 'text',
    id: 'a',
    text: 'one two three',
    style: 'plain',
    font: 'fredoka',
    color: '#000000',
    fontSize: 10,
    seed: 1,
    x: 100,
    y: 50,
    width: 70,
    height: 2 * LINE_HEIGHT * 10,
    rotation: 30,
  };

  it('adds room around the words without moving or rewrapping them', () => {
    const filled = withBackground(item, '#ffffff');
    expect(filled.width).toBeCloseTo(76);
    expect(filled.height).toBeCloseTo(textHeight(filled, widthOf));
    expect(linesOf(filled, widthOf)).toEqual(linesOf(item, widthOf));
    expect(centerOf(filled).x).toBeCloseTo(centerOf(item).x);
    expect(centerOf(filled).y).toBeCloseTo(centerOf(item).y);
  });

  it('keeps the box when the color changes, and gives the room back without one', () => {
    const filled = withBackground(item, '#ffffff');
    expect(withBackground(filled, '#000000')).toEqual({ ...filled, backgroundColor: '#000000' });
    const cleared = withBackground(filled, undefined);
    expect(cleared.backgroundColor).toBeUndefined();
    expect(cleared.x).toBeCloseTo(item.x);
    expect(cleared.y).toBeCloseTo(item.y);
    expect(cleared.width).toBeCloseTo(item.width);
  });
});
