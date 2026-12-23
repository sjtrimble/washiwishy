import { DEFAULT_NAMES, copyName, nameOrDefault } from './board-names';

describe('board names', () => {
  it('keeps a typed name, without the spaces around it', () => {
    expect(nameOrDefault('  Trip ', ['Trip'])).toBe('Trip');
  });

  it('gives blank names a different default each time, then adds numbers', () => {
    const taken: string[] = [];
    for (let i = 0; i < DEFAULT_NAMES.length * 2 + 1; i++) {
      taken.push(nameOrDefault('  ', taken));
    }
    expect(new Set(taken).size).toBe(taken.length);
    expect(taken.slice(0, DEFAULT_NAMES.length)).toEqual(DEFAULT_NAMES);
    expect(taken[DEFAULT_NAMES.length]).toBe(`${DEFAULT_NAMES[0]} 2`);
    expect(taken.at(-1)).toBe(`${DEFAULT_NAMES[0]} 3`);
  });

  it('reuses a default that was freed, and ignores case', () => {
    expect(nameOrDefault('', DEFAULT_NAMES.slice(1))).toBe(DEFAULT_NAMES[0]);
    expect(nameOrDefault('', [DEFAULT_NAMES[0].toUpperCase()])).toBe(DEFAULT_NAMES[1]);
  });

  it('numbers copies', () => {
    expect(copyName('Trip', ['Trip'])).toBe('Trip copy');
    expect(copyName('Trip', ['Trip', 'Trip copy'])).toBe('Trip copy 2');
    expect(copyName('Trip copy', ['Trip', 'Trip copy'])).toBe('Trip copy 2');
  });
});
