import { DestroyRef, Injectable, computed, inject, signal } from '@angular/core';

import { Board, BoardPreset } from '../../core/models/board';
import { AssetLibrary } from '../../core/services/asset-library';
import {
  BoardRepository,
  BoardSummary,
  byLatestChange,
} from '../../core/services/board-repository';
import { newBoard } from '../../core/services/new-board';
import { newId } from '../../core/services/new-id';
import { copyName, nameOrDefault } from './board-names';

export interface BoardCard extends BoardSummary {
  thumbnailUrl: string | null;
}

/** The saved boards and what can be done with them. Provided by BoardsPage. */
@Injectable()
export class BoardsStore {
  private readonly repository = inject(BoardRepository);
  private readonly library = inject(AssetLibrary);

  private readonly cards = signal<readonly BoardCard[] | null>(null);
  /** Most recently changed first. null until loaded. */
  readonly boards = this.cards.asReadonly();
  private readonly names = computed(() => (this.cards() ?? []).map(({ name }) => name));
  private left = false;

  constructor() {
    inject(DestroyRef).onDestroy(() => {
      this.left = true;
      this.cards()?.forEach(revoke);
    });
  }

  async load(): Promise<void> {
    const boards = await this.repository.list();
    if (!this.left) {
      this.cards.set(boards.map(toCard));
      // Pictures that were deleted from a board, now that undo cannot bring them back.
      this.deleteUnusedFiles();
    }
  }

  /** Returns the id of the new board. */
  async create(name: string, preset: BoardPreset): Promise<string> {
    const board = newBoard(nameOrDefault(name, this.names()), preset);
    await this.repository.save(board);
    return board.id;
  }

  async rename(id: string, typed: string): Promise<void> {
    const others = (this.cards() ?? []).filter((card) => card.id !== id).map((card) => card.name);
    const board = await this.read(id);
    const name = nameOrDefault(typed, others);
    if (name === board.name) {
      return;
    }
    const updatedAt = new Date().toISOString();
    await this.repository.save({ ...board, name, updatedAt });
    this.change((cards) =>
      cards.map((card) => (card.id === id ? { ...card, name, updatedAt } : card)),
    );
  }

  /** The copy shares its picture files with the original. */
  async duplicate({ id, thumbnail }: BoardCard): Promise<void> {
    const original = await this.read(id);
    const now = new Date().toISOString();
    const copy: Board = {
      ...original,
      id: newId(),
      name: copyName(original.name, this.names()),
      createdAt: now,
      updatedAt: now,
    };
    await this.repository.save(copy);
    if (thumbnail) {
      await this.repository.saveThumbnail(copy.id, thumbnail);
    }
    if (!this.left) {
      this.change((cards) => [...cards, toCard({ ...copy, thumbnail })]);
    }
  }

  async delete(id: string): Promise<void> {
    await this.repository.delete(id);
    this.cards()
      ?.filter((card) => card.id === id)
      .forEach(revoke);
    this.change((cards) => cards.filter((card) => card.id !== id));
    this.deleteUnusedFiles();
  }

  private async read(id: string): Promise<Board> {
    const board = await this.repository.load(id);
    if (!board) {
      throw new Error(`No board ${id}`);
    }
    return board;
  }

  private change(update: (cards: readonly BoardCard[]) => BoardCard[]): void {
    this.cards.update((cards) => cards && update(cards).sort(byLatestChange));
  }

  private deleteUnusedFiles(): void {
    // Nobody is waiting for this, and the next visit tries again.
    this.library.deleteUnused(() => this.repository.usedAssetIds()).catch(() => undefined);
  }
}

function toCard(board: BoardSummary): BoardCard {
  const { id, name, width, height, updatedAt, thumbnail } = board;
  const thumbnailUrl = thumbnail && URL.createObjectURL(thumbnail);
  return { id, name, width, height, updatedAt, thumbnail, thumbnailUrl };
}

function revoke({ thumbnailUrl }: BoardCard): void {
  if (thumbnailUrl) {
    URL.revokeObjectURL(thumbnailUrl);
  }
}
