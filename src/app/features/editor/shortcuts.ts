/** Which keys do what in the editor. */

export type Shortcut =
  { action: 'remove' | 'duplicate' | 'deselect' } | { action: 'nudge'; dx: number; dy: number };

const NUDGE = 1;
const BIG_NUDGE = 10;
const ARROWS = new Map([
  ['ArrowLeft', [-1, 0]],
  ['ArrowRight', [1, 0]],
  ['ArrowUp', [0, -1]],
  ['ArrowDown', [0, 1]],
]);

/** True where keys and paste belong to the field, not the board. */
export function isTextEntry(target: EventTarget | null): boolean {
  return (
    target instanceof Element &&
    target.closest('input:not([type=color]), textarea, select, [contenteditable]') !== null
  );
}

export function shortcutFor(
  event: Pick<KeyboardEvent, 'key' | 'shiftKey' | 'altKey' | 'metaKey' | 'ctrlKey'>,
): Shortcut | null {
  if (event.altKey) {
    return null;
  }
  if (event.metaKey || event.ctrlKey) {
    return event.key.toLowerCase() === 'd' && !event.shiftKey ? { action: 'duplicate' } : null;
  }
  const arrow = ARROWS.get(event.key);
  if (arrow) {
    const distance = event.shiftKey ? BIG_NUDGE : NUDGE;
    return { action: 'nudge', dx: arrow[0] * distance, dy: arrow[1] * distance };
  }
  switch (event.key) {
    case 'Delete':
    case 'Backspace':
      return { action: 'remove' };
    case 'Escape':
      return { action: 'deselect' };
    default:
      return null;
  }
}
