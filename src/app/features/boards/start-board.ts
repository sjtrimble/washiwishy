import { Component, inject, model } from '@angular/core';
import { Router } from '@angular/router';

import { Toaster } from '../../core/services/toaster';
import { BoardsStore } from './boards-store';
import { NewBoardChoice, NewBoardDialog } from './new-board-dialog';

/** Asks about a new board, saves it and opens it. The page around it provides BoardsStore. */
@Component({
  selector: 'app-start-board',
  imports: [NewBoardDialog],
  templateUrl: './start-board.html',
})
export class StartBoard {
  private readonly store = inject(BoardsStore);
  private readonly router = inject(Router);
  private readonly toaster = inject(Toaster);

  readonly open = model(false);

  protected async create({ name, preset }: NewBoardChoice): Promise<void> {
    try {
      const id = await this.store.create(name, preset);
      await this.router.navigate(['/boards', id]);
    } catch {
      this.toaster.show("The board couldn't be created.", 'error');
    }
  }
}
