import { Injectable, inject } from '@angular/core';

import { Board } from '../models/board';
import { BoardRepository, BoardSummary, assetIdsOf, byLatestChange } from './board-repository';
import { migrateBoard } from './board-schema';
import { Database } from './database';

/** Saves boards in this browser. */
@Injectable({ providedIn: 'root' })
export class LocalBoardRepository implements BoardRepository {
  private readonly database = inject(Database);

  async list(): Promise<BoardSummary[]> {
    const thumbnails = new Map<IDBValidKey, Blob>();
    const boards = await this.database.run<Board[]>(
      ['boards', 'board-thumbnails'],
      'readonly',
      (store) => {
        const cursors = store('board-thumbnails').openCursor();
        cursors.onsuccess = () => {
          const cursor = cursors.result;
          if (cursor) {
            thumbnails.set(cursor.key, cursor.value as Blob);
            cursor.continue();
          }
        };
        return store('boards').getAll();
      },
    );
    // Not migrated, so one unreadable board cannot hide the others. These fields have to keep
    // their meaning in every schema version.
    return boards
      .map(({ id, name, width, height, updatedAt }) => ({
        id,
        name,
        width,
        height,
        updatedAt,
        thumbnail: thumbnails.get(id) ?? null,
      }))
      .sort(byLatestChange);
  }

  async load(id: string): Promise<Board | null> {
    const saved = await this.database.run<unknown>(['boards'], 'readonly', (store) =>
      store('boards').get(id),
    );
    return saved ? migrateBoard(saved) : null;
  }

  async save(board: Board): Promise<void> {
    await this.database.run(['boards'], 'readwrite', (store) => store('boards').put(board));
  }

  async saveThumbnail(id: string, thumbnail: Blob): Promise<void> {
    await this.database.run(['board-thumbnails'], 'readwrite', (store) =>
      store('board-thumbnails').put(thumbnail, id),
    );
  }

  async delete(id: string): Promise<void> {
    await this.database.run(['boards', 'board-thumbnails'], 'readwrite', (store) => {
      store('board-thumbnails').delete(id);
      return store('boards').delete(id);
    });
  }

  async usedAssetIds(): Promise<ReadonlySet<string>> {
    const saved = await this.database.run<unknown[]>(['boards'], 'readonly', (store) =>
      store('boards').getAll(),
    );
    return assetIdsOf(saved.map((board) => migrateBoard(board)));
  }
}
