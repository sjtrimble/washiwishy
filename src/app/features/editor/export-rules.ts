/** Pure rules for downloads: what is in them, what they are called, and where they go on paper. */

import { Asset } from '../../core/models/asset';
import { BoardItem } from '../../core/models/board';
import { withoutScraps } from './cut-pictures';
import { Rect, Size } from './viewport';

export type ExportFormat = 'png' | 'pdf';

const MAX_NAME_LENGTH = 80;

/** PDF measures in points. */
const INCH = 72;
const LETTER = { short: 8.5 * INCH, long: 11 * INCH };
const MARGIN = INCH / 2;

export interface PagePlacement {
  page: Size;
  /** Where the board goes, in points from the bottom left. */
  board: Rect;
}

/** Scraps are leftovers, so they are only in the picture when someone asks for them. */
export function itemsToExport(items: readonly BoardItem[], withScraps: boolean): BoardItem[] {
  return withScraps ? [...items] : withoutScraps(items);
}

/** The pixels of a picture of the whole board. */
export function exportSize({ width, height }: Size, longSide: number): Size {
  const scale = longSide / Math.max(width, height);
  return { width: Math.round(width * scale), height: Math.round(height * scale) };
}

/** Keeps letters and numbers of every language. Everything else could be unsafe in a file name. */
export function exportFileName(boardName: string, format: ExportFormat): string {
  const words = boardName
    .normalize('NFC')
    .toLowerCase()
    .replace(/['’]/g, '')
    .replace(/[^\p{L}\p{M}\p{N}]+/gu, '-');
  const name = [...words].slice(0, MAX_NAME_LENGTH).join('').replace(/^-|-$/g, '');
  return `${name || 'board'}.${format}`;
}

/** The whole board, as large as fits inside the margins of one US Letter page. */
export function placeOnPage(board: Size): PagePlacement {
  const page =
    board.width > board.height
      ? { width: LETTER.long, height: LETTER.short }
      : { width: LETTER.short, height: LETTER.long };
  const scale = Math.min(
    (page.width - 2 * MARGIN) / board.width,
    (page.height - 2 * MARGIN) / board.height,
  );
  const [width, height] = [board.width * scale, board.height * scale];
  return {
    page,
    board: { x: (page.width - width) / 2, y: (page.height - height) / 2, width, height },
  };
}

/** Only pictures from the person's own files are surely theirs. */
export function mayBelongToOthers({ source }: Asset): boolean {
  return source !== 'upload';
}
