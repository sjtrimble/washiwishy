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

  it('adds words with T alone, leaving Cmd+T to the browser', () => {
    expect(press({ key: 't' })).toEqual({ action: 'words' });
    expect(press({ key: 'T' })).toEqual({ action: 'words' });
    expect(press({ key: 'T', shiftKey: true })).toBeNull();
    expect(press({ key: 't', metaKey: true })).toBeNull();
    expect(press({ key: 't', ctrlKey: true })).toBeNull();
  });

  it('picks up the crop tool with C alone, leaving copy to the browser', () => {
    expect(press({ key: 'c' })).toEqual({ action: 'crop' });
    expect(press({ key: 'C' })).toEqual({ action: 'crop' });
    expect(press({ key: 'C', shiftKey: true })).toBeNull();
    expect(press({ key: 'c', metaKey: true })).toBeNull();
    expect(press({ key: 'c', ctrlKey: true })).toBeNull();
  });

  it.each([
    [{ key: '=' }, 'zoomIn'],
    [{ key: '+', shiftKey: true }, 'zoomIn'],
    [{ key: '-' }, 'zoomOut'],
    [{ key: '0' }, 'zoomToFullSize'],
    [{ key: 'à', code: 'Digit0' }, 'zoomToFullSize'],
    [{ key: 'a' }, 'selectAll'],
  ])('maps Cmd and Ctrl with %o to %s', (init, action) => {
    expect(press({ ...init, metaKey: true })).toEqual({ action });
    expect(press({ ...init, ctrlKey: true })).toEqual({ action });
    expect(press(init)).toBeNull();
  });

  it('fits with Shift+1 and picks the select tool with V alone', () => {
    expect(press({ key: '!', code: 'Digit1', shiftKey: true })).toEqual({ action: 'fit' });
    expect(press({ key: '1', code: 'Digit1' })).toBeNull();
    expect(press({ key: 'v' })).toEqual({ action: 'selectTool' });
    // Left to the browser, which turns it into a paste event.
    expect(press({ key: 'v', metaKey: true })).toBeNull();
  });

  it('writes keys the way each system does', () => {
    expect(comboLabel(['Mod', 'Shift', ']'], true)).toBe('⌘ ⇧ ]');
    expect(comboLabel(['Mod', 'Shift', ']'], false)).toBe('Ctrl + Shift + ]');
  });
});
