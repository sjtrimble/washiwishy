import { Board } from '../models/board';
import { BoardRepository, BoardSummary, assetIdsOf, byLatestChange } from './board-repository';

/** Keeps boards in memory only. For tests, which have no IndexedDB. */
export class MemoryBoardRepository implements BoardRepository {
  readonly boards = new Map<string, Board>();
  readonly thumbnails = new Map<string, Blob>();

  constructor(boards: readonly Board[] = []) {
    boards.forEach((board) => this.boards.set(board.id, board));
  }

  async list(): Promise<BoardSummary[]> {
    return [...this.boards.values()]
      .map((board) => ({ ...board, thumbnail: this.thumbnails.get(board.id) ?? null }))
      .sort(byLatestChange);
  }

  async load(id: string): Promise<Board | null> {
    return this.boards.get(id) ?? null;
  }

  async save(board: Board): Promise<void> {
    this.boards.set(board.id, board);
  }

  async saveThumbnail(id: string, thumbnail: Blob): Promise<void> {
    this.thumbnails.set(id, thumbnail);
  }

  async delete(id: string): Promise<void> {
    this.boards.delete(id);
    this.thumbnails.delete(id);
  }

  async usedAssetIds(): Promise<ReadonlySet<string>> {
    return assetIdsOf([...this.boards.values()]);
  }
}
