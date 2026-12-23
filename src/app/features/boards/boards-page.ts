import { Component, inject, signal } from '@angular/core';
import { Router, RouterLink } from '@angular/router';

import { Toaster } from '../../core/services/toaster';
import { Button } from '../../shared/ui/button/button';
import { Dialog } from '../../shared/ui/dialog/dialog';
import { IconButton } from '../../shared/ui/icon-button/icon-button';
import { Menu } from '../../shared/ui/menu/menu';
import { MenuItem } from '../../shared/ui/menu/menu-item';
import { BoardCard, BoardsStore } from './boards-store';
import { NewBoardChoice, NewBoardDialog } from './new-board-dialog';
import { RenameBoardDialog } from './rename-board-dialog';

/** Every saved board, with actions to create, open, rename, duplicate and delete. */
@Component({
  selector: 'app-boards-page',
  imports: [
    Button,
    Dialog,
    IconButton,
    Menu,
    MenuItem,
    NewBoardDialog,
    RenameBoardDialog,
    RouterLink,
  ],
  providers: [BoardsStore],
  templateUrl: './boards-page.html',
})
export class BoardsPage {
  protected readonly store = inject(BoardsStore);
  private readonly router = inject(Router);
  private readonly toaster = inject(Toaster);

  protected readonly loadFailed = signal(false);
  protected readonly menuAt = signal<{ x: number; y: number } | null>(null);
  /** The board that the menu, or the dialog opened from it, is about. */
  protected readonly chosen = signal<BoardCard | null>(null);
  protected readonly creating = signal(false);
  protected readonly renaming = signal(false);
  protected readonly deleting = signal(false);

  constructor() {
    void this.load();
  }

  protected async load(): Promise<void> {
    this.loadFailed.set(false);
    try {
      await this.store.load();
    } catch {
      this.loadFailed.set(true);
    }
  }

  protected openMenu(event: Event, board: BoardCard): void {
    const { left, bottom } = (event.currentTarget as HTMLElement).getBoundingClientRect();
    this.chosen.set(board);
    this.menuAt.set({ x: left, y: bottom });
  }

  protected create({ name, preset }: NewBoardChoice): Promise<void> {
    return this.attempt("The board couldn't be created.", async () => {
      const id = await this.store.create(name, preset);
      await this.router.navigate(['/boards', id]);
    });
  }

  protected rename(board: BoardCard, name: string): Promise<void> {
    return this.attempt("The board couldn't be renamed.", () => this.store.rename(board.id, name));
  }

  protected duplicate(board: BoardCard): Promise<void> {
    return this.attempt("The board couldn't be duplicated.", () => this.store.duplicate(board));
  }

  protected delete(board: BoardCard): Promise<void> {
    this.deleting.set(false);
    return this.attempt("The board couldn't be deleted.", () => this.store.delete(board.id));
  }

  private async attempt(problem: string, action: () => Promise<void>): Promise<void> {
    try {
      await action();
    } catch {
      this.toaster.show(problem, 'error');
    }
  }
}
