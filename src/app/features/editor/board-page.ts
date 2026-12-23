import { Component, DestroyRef, inject, input, resource, viewChild } from '@angular/core';
import { RouterLink } from '@angular/router';

import { AssetLibrary } from '../../core/services/asset-library';
import { BoardRepository } from '../../core/services/board-repository';
import { NewerBoardError } from '../../core/services/board-schema';
import { EditorPage } from './editor-page';

/** Loads the board in the address, then shows it in a fresh editor. */
@Component({
  selector: 'app-board-page',
  imports: [EditorPage, RouterLink],
  templateUrl: './board-page.html',
})
export class BoardPage {
  /** From the route. */
  readonly id = input.required<string>();

  private readonly repository = inject(BoardRepository);
  private readonly editor = viewChild(EditorPage);
  private readonly filesKept: Promise<void>;

  protected readonly board = resource({
    params: () => this.id(),
    loader: async ({ params: id }) => {
      // First, so no other tab deletes a picture that is added here before it is saved.
      await this.filesKept;
      return this.repository.load(id);
    },
  });

  constructor() {
    const left = new AbortController();
    inject(DestroyRef).onDestroy(() => left.abort());
    this.filesKept = inject(AssetLibrary).keepAll(left.signal);
  }

  /** Finishes saving. Resolves to false when the person would rather stay. */
  async leave(): Promise<boolean> {
    const saved = (await this.editor()?.save()) ?? true;
    return (
      saved || window.confirm("Your latest changes couldn't be saved. Leave and lose them anyway?")
    );
  }

  protected isNewer(): boolean {
    return this.board.error() instanceof NewerBoardError;
  }
}
