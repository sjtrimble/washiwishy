import { Board } from '../models/board';

/** What the boards page needs to know about a board. */
export interface BoardSummary extends Pick<
  Board,
  'id' | 'name' | 'width' | 'height' | 'updatedAt'
> {
  /** A small picture of the board. null until it has been opened. */
  thumbnail: Blob | null;
}

/**
 * Where boards are saved. An abstract class, because Angular cannot inject an interface.
 * app.config.ts picks the implementation.
 */
export abstract class BoardRepository {
  /** Most recently changed first. */
  abstract list(): Promise<BoardSummary[]>;
  /** The board in the latest schema version, or null when there is none with this id. */
  abstract load(id: string): Promise<Board | null>;
  /** Adds the board, or replaces the one with the same id. */
  abstract save(board: Board): Promise<void>;
  abstract saveThumbnail(id: string, thumbnail: Blob): Promise<void>;
  /** Deletes the board and its thumbnail. Its pictures stay, as other boards may use them. */
  abstract delete(id: string): Promise<void>;
  /** Ids of the assets on any board. Fails if a board cannot be read, so none are missed. */
  abstract usedAssetIds(): Promise<ReadonlySet<string>>;
}

export function byLatestChange(a: { updatedAt: string }, b: { updatedAt: string }): number {
  return b.updatedAt.localeCompare(a.updatedAt);
}

export function assetIdsOf(boards: readonly Board[]): ReadonlySet<string> {
  return new Set(
    boards.flatMap(({ items }) =>
      items.flatMap((item) => (item.kind === 'image' ? item.assetId : [])),
    ),
  );
}
