import { Component, ElementRef, inject, signal, viewChild } from '@angular/core';

import { Toaster } from '../../core/services/toaster';
import { AddPictures } from './add-pictures';
import { BackgroundPicker } from './background-picker';
import { BoardCanvas } from './board-canvas';
import { BoardView } from './board-view';
import { EditorStore } from './editor-store';
import { Gesture } from './history';
import { HistoryControls } from './history-controls';
import { isWebPicture, pictureMessages } from './picture-files';
import { PictureImporter } from './picture-importer';
import { isTextEntry, shortcutFor } from './shortcuts';
import { ZoomControls } from './zoom-controls';

/**
 * Shows one sample board for every id until PLAN.md Step 9 adds saved boards.
 * Also takes dropped and pasted pictures, and keyboard shortcuts.
 */
@Component({
  selector: 'app-editor-page',
  imports: [AddPictures, BackgroundPicker, BoardView, HistoryControls, ZoomControls],
  providers: [EditorStore, BoardCanvas, PictureImporter],
  templateUrl: './editor-page.html',
  host: {
    '(window:dragenter)': 'dragEnter($event)',
    '(window:dragleave)': 'dragLeave($event)',
    '(window:dragover)': 'dragOver($event)',
    '(window:drop)': 'drop($event)',
    '(window:paste)': 'paste($event)',
    '(window:keydown)': 'pressKey($event)',
  },
})
export class EditorPage {
  protected readonly store = inject(EditorStore);
  private readonly canvas = inject(BoardCanvas);
  private readonly importer = inject(PictureImporter);
  private readonly toaster = inject(Toaster);
  private readonly host = inject<ElementRef<HTMLElement>>(ElementRef).nativeElement;
  private readonly boardView = viewChild.required(BoardView);

  protected readonly filesOver = signal(false);
  private lastEntered: EventTarget | null = null;
  /** Holding an arrow key is one undo step, however far it goes. */
  private nudge: Gesture = Symbol();

  protected dragEnter(event: DragEvent): void {
    this.lastEntered = event.target;
    this.filesOver.set(this.isInside(event) && hasType(event, 'Files'));
  }

  protected dragLeave(event: DragEvent): void {
    // Moving between elements enters the new one before leaving the old one, so this is only true
    // when the files leave the window.
    if (event.target === this.lastEntered) {
      this.filesOver.set(false);
    }
  }

  protected dragOver(event: DragEvent): void {
    if (event.dataTransfer && isOpenable(event)) {
      // Without this the browser would open the file and leave the page.
      event.preventDefault();
      event.dataTransfer.dropEffect = this.isInside(event) ? 'copy' : 'none';
    }
  }

  protected drop(event: DragEvent): void {
    this.filesOver.set(false);
    const data = event.dataTransfer;
    if (!data || !isOpenable(event)) {
      return;
    }
    event.preventDefault();
    if (!this.isInside(event)) {
      return;
    }
    if (isWebPicture(data.getData('text/uri-list'), data.getData('text/html'))) {
      this.toaster.show(pictureMessages.webPicture);
      return;
    }
    const point = this.boardView().boardPointAt(event.clientX, event.clientY);
    void this.importer.addFiles([...data.files], 'upload', point ?? undefined);
  }

  protected paste(event: ClipboardEvent): void {
    const files = [...(event.clipboardData?.files ?? [])];
    if (files.length > 0 && !isTextEntry(event.target)) {
      event.preventDefault();
      void this.importer.addFiles(files, 'paste');
    }
  }

  protected pressKey(event: KeyboardEvent): void {
    const shortcut = isTextEntry(event.target) ? null : shortcutFor(event);
    if (!shortcut) {
      return;
    }
    // Always, because the browser would bookmark the page.
    if (shortcut.action === 'duplicate') {
      event.preventDefault();
    }
    if (shortcut.action === 'undo' || shortcut.action === 'redo') {
      event.preventDefault();
      // The board must not change under an item that is still being dragged, resized or rotated.
      if (!this.canvas.isItemInHand()) {
        this.store[shortcut.action]();
      }
      return;
    }
    if (this.store.selection().length === 0) {
      return;
    }
    event.preventDefault();
    switch (shortcut.action) {
      case 'remove':
        return this.store.removeSelected();
      case 'deselect':
        return this.store.select([]);
      case 'nudge':
        if (!event.repeat) {
          this.nudge = Symbol();
        }
        return this.store.moveSelected(shortcut.dx, shortcut.dy, this.nudge);
      case 'duplicate':
        // Holding the keys down should not fill the board with copies.
        return event.repeat ? undefined : this.store.duplicateSelected();
    }
  }

  private isInside(event: Event): boolean {
    return event.target instanceof Node && this.host.contains(event.target);
  }
}

function hasType(event: DragEvent, type: string): boolean {
  return event.dataTransfer?.types.includes(type) ?? false;
}

/** Files and links, which a browser opens when they are dropped on a page. */
function isOpenable(event: DragEvent): boolean {
  return hasType(event, 'Files') || hasType(event, 'text/uri-list');
}
