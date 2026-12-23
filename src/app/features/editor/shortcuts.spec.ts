import { comboLabel, shortcutFor } from './shortcuts';

const press = (init: KeyboardEventInit) => shortcutFor(new KeyboardEvent('keydown', init));

describe('shortcuts', () => {
  it.each([
    ['BracketRight', 'forward', 'front'],
    ['BracketLeft', 'backward', 'back'],
  ])('maps every way to press %s', (code, one, all) => {
    // The character is deliberately not a bracket, as with Shift, Alt or another keyboard layout.
    const move = (init: KeyboardEventInit) => press({ key: '“', code, ...init });
    for (const command of [{ metaKey: true }, { ctrlKey: true }]) {
      expect(move(command)).toEqual({ action: 'layer', move: one });
      expect(move({ ...command, shiftKey: true })).toEqual({ action: 'layer', move: all });
      expect(move({ ...command, altKey: true })).toEqual({ action: 'layer', move: all });
    }
    expect(move({})).toEqual({ action: 'layer', move: all });
    expect(move({ shiftKey: true })).toBeNull();
    expect(move({ altKey: true })).toBeNull();
  });

  it('opens help with a question mark', () => {
    expect(press({ key: '?', code: 'Slash', shiftKey: true })).toEqual({ action: 'help' });
  });

  it('picks up the lasso with L alone', () => {
    expect(press({ key: 'l' })).toEqual({ action: 'lasso' });
    expect(press({ key: 'L' })).toEqual({ action: 'lasso' });
    expect(press({ key: 'L', shiftKey: true })).toBeNull();
    expect(press({ key: 'l', metaKey: true })).toBeNull();
  });

  it('picks up the crop tool with C alone, leaving copy to the browser', () => {
    expect(press({ key: 'c' })).toEqual({ action: 'crop' });
    expect(press({ key: 'C' })).toEqual({ action: 'crop' });
    expect(press({ key: 'C', shiftKey: true })).toBeNull();
    expect(press({ key: 'c', metaKey: true })).toBeNull();
    expect(press({ key: 'c', ctrlKey: true })).toBeNull();
  });

  it('writes keys the way each system does', () => {
    expect(comboLabel(['Mod', 'Shift', ']'], true)).toBe('⌘ ⇧ ]');
    expect(comboLabel(['Mod', 'Shift', ']'], false)).toBe('Ctrl + Shift + ]');
  });
});
