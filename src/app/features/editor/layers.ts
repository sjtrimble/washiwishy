/** Pure changes to the layer order, which is the order of board.items. The last item is in front. */

import { BoardItem } from '../../core/models/board';

export type LayerMove = 'forward' | 'backward' | 'front' | 'back';

/** Returns the items in their new order. The moved items keep their order among themselves. */
export function reorder(
  items: readonly BoardItem[],
  ids: readonly string[],
  move: LayerMove,
): BoardItem[] {
  switch (move) {
    case 'forward':
      return bringForward(items, ids);
    case 'backward':
      return sendBackward(items, ids);
    case 'front':
      return bringToFront(items, ids);
    case 'back':
      return sendToBack(items, ids);
  }
}

export function canReorder(
  items: readonly BoardItem[],
  ids: readonly string[],
  move: LayerMove,
): boolean {
  return reorder(items, ids, move).some((item, i) => item !== items[i]);
}

/** Moves each item past the next one that is not moving. Items already in front stay there. */
export function bringForward(items: readonly BoardItem[], ids: readonly string[]): BoardItem[] {
  const result = [...items];
  // From the front, so each item has moved out of the way before the one behind it.
  for (let i = result.length - 2; i >= 0; i--) {
    if (ids.includes(result[i].id) && !ids.includes(result[i + 1].id)) {
      [result[i], result[i + 1]] = [result[i + 1], result[i]];
    }
  }
  return result;
}

/** The same as bringing forward, seen from behind. */
export function sendBackward(items: readonly BoardItem[], ids: readonly string[]): BoardItem[] {
  return bringForward([...items].reverse(), ids).reverse();
}

export function bringToFront(items: readonly BoardItem[], ids: readonly string[]): BoardItem[] {
  return [
    ...items.filter((item) => !ids.includes(item.id)),
    ...items.filter((item) => ids.includes(item.id)),
  ];
}

export function sendToBack(items: readonly BoardItem[], ids: readonly string[]): BoardItem[] {
  return [
    ...items.filter((item) => ids.includes(item.id)),
    ...items.filter((item) => !ids.includes(item.id)),
  ];
}
