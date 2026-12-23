/** Which keys do what in the editor, and how they are listed for people. */

import { Cutter } from './cut-pictures';
import { LayerMove } from './layers';

export type Shortcut =
  | { action: 'remove' | 'duplicate' | 'deselect' | 'undo' | 'redo' | Cutter | 'help' }
  | { action: 'layer'; move: LayerMove }
  | { action: 'nudge'; dx: number; dy: number };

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
  event: Pick<KeyboardEvent, 'key' | 'code' | 'shiftKey' | 'altKey' | 'metaKey' | 'ctrlKey'>,
): Shortcut | null {
  const move = layerMoveFor(event);
  if (move) {
    return { action: 'layer', move };
  }
  if (event.altKey) {
    return null;
  }
  if (event.metaKey || event.ctrlKey) {
    switch (event.key.toLowerCase()) {
      case 'd':
        return event.shiftKey ? null : { action: 'duplicate' };
      case 'z':
        return { action: event.shiftKey ? 'redo' : 'undo' };
      case 'y':
        // Cmd+Y opens the history in Mac browsers.
        return event.ctrlKey && !event.metaKey && !event.shiftKey ? { action: 'redo' } : null;
      default:
        return null;
    }
  }
  const arrow = ARROWS.get(event.key);
  if (arrow) {
    const distance = event.shiftKey ? BIG_NUDGE : NUDGE;
    return { action: 'nudge', dx: arrow[0] * distance, dy: arrow[1] * distance };
  }
  switch (event.key) {
    // Capital with Caps Lock on.
    case 'l':
    case 'L':
      return event.shiftKey ? null : { action: 'lasso' };
    case 'c':
    case 'C':
      return event.shiftKey ? null : { action: 'crop' };
    case 'Delete':
    case 'Backspace':
      return { action: 'remove' };
    case 'Escape':
      return { action: 'deselect' };
    case '?':
      return { action: 'help' };
    default:
      return null;
  }
}

/**
 * Goes by the position of the key, because Shift and Alt change the character it types.
 * Some Mac browsers may keep Cmd+Shift+[ and ] for switching tabs, so the page never sees them.
 * Not yet tested with a real keyboard. The other shortcuts do the same.
 */
function layerMoveFor({
  code,
  shiftKey,
  altKey,
  metaKey,
  ctrlKey,
}: Pick<KeyboardEvent, 'code' | 'shiftKey' | 'altKey' | 'metaKey' | 'ctrlKey'>): LayerMove | null {
  if (code !== 'BracketRight' && code !== 'BracketLeft') {
    return null;
  }
  const up = code === 'BracketRight';
  const command = metaKey || ctrlKey;
  const extra = shiftKey || altKey;
  if (command && !extra) {
    return up ? 'forward' : 'backward';
  }
  return command || !extra ? (up ? 'front' : 'back') : null;
}

/** Keys pressed together. Mod is Cmd on a Mac and Ctrl elsewhere. */
export type KeyCombo = readonly string[];

export interface ShortcutHelp {
  label: string;
  /** Different ways to do the same thing. */
  combos: readonly KeyCombo[];
}

export const LAYER_ACTIONS: readonly (ShortcutHelp & { move: LayerMove })[] = [
  { move: 'forward', label: 'Bring forward', combos: [['Mod', ']']] },
  { move: 'backward', label: 'Send backward', combos: [['Mod', '[']] },
  {
    move: 'front',
    label: 'Bring to front',
    combos: [[']'], ['Mod', 'Shift', ']'], ['Mod', 'Alt', ']']],
  },
  {
    move: 'back',
    label: 'Send to back',
    combos: [['['], ['Mod', 'Shift', '['], ['Mod', 'Alt', '[']],
  },
];

export const SHORTCUT_GROUPS: readonly { heading: string; shortcuts: readonly ShortcutHelp[] }[] = [
  {
    heading: 'Edit',
    shortcuts: [
      { label: 'Undo', combos: [['Mod', 'Z']] },
      {
        label: 'Redo',
        combos: [
          ['Mod', 'Shift', 'Z'],
          ['Ctrl', 'Y'],
        ],
      },
      { label: 'Lasso the selected picture', combos: [['L']] },
      { label: 'Crop the selected picture', combos: [['C']] },
      { label: 'Duplicate', combos: [['Mod', 'D']] },
      { label: 'Delete', combos: [['Delete'], ['Backspace']] },
      { label: 'Nudge', combos: [['Arrow keys']] },
      { label: 'Nudge further', combos: [['Shift', 'Arrow keys']] },
      { label: 'Deselect, or put a tool away', combos: [['Esc']] },
    ],
  },
  { heading: 'Layers', shortcuts: LAYER_ACTIONS },
  {
    heading: 'View',
    shortcuts: [
      { label: 'Move around the board', combos: [['Space + drag']] },
      { label: 'Show shortcuts', combos: [['?']] },
    ],
  },
];

const MAC_KEYS = new Map([
  ['Mod', '⌘'],
  ['Shift', '⇧'],
  ['Alt', '⌥'],
  ['Ctrl', '⌃'],
]);

export function comboLabel(combo: KeyCombo, mac = isMac()): string {
  return mac
    ? combo.map((key) => MAC_KEYS.get(key) ?? key).join(' ')
    : combo.map((key) => (key === 'Mod' ? 'Ctrl' : key)).join(' + ');
}

function isMac(): boolean {
  return /Mac|iPhone|iPad/.test(navigator.platform);
}
