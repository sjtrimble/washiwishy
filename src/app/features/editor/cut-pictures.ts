/** Pure rules and list changes for pictures that were cut or cropped. */

import { BoardItem, ImageItem } from '../../core/models/board';
import { keepCenterOnBoard } from './items';
import { Size } from './viewport';

/** The tools that cut one selected picture. */
export type Cutter = 'lasso' | 'crop';

/** Shown when someone tries to cut words. */
export const WORDS_MESSAGE = "Words can't be cut or cropped. Select a picture instead.";

/** True when part of the picture is hidden. */
export function isCut(item: BoardItem): item is ImageItem {
  return item.kind === 'image' && item.region !== null;
}

/** Whole pictures and scraps get no paper border. */
export function canHaveBorder(item: BoardItem): item is ImageItem {
  return isCut(item) && !item.isScrap;
}

/** Makes cut pictures whole again, at the size, angle and position they have now. */
export function restoreOriginals(
  items: readonly BoardItem[],
  ids: readonly string[],
  board: Size,
): BoardItem[] {
  return items.map((item) =>
    ids.includes(item.id) && isCut(item)
      ? keepCenterOnBoard({ ...item, region: null, isScrap: false, paperBorder: false }, board)
      : item,
  );
}

/** Items that already have the border, or cannot have one, are returned as they are. */
export function withPaperBorder(
  items: readonly BoardItem[],
  ids: readonly string[],
  paperBorder: boolean,
): BoardItem[] {
  return items.map((item) =>
    ids.includes(item.id) && canHaveBorder(item) && item.paperBorder !== paperBorder
      ? { ...item, paperBorder }
      : item,
  );
}

export function withoutScraps(items: readonly BoardItem[]): BoardItem[] {
  return items.filter((item) => item.kind !== 'image' || !item.isScrap);
}
