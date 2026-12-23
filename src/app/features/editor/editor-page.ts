import { Component, ElementRef, OnInit, inject, input, signal, viewChild } from '@angular/core';
import { RouterLink } from '@angular/router';

import { Board } from '../../core/models/board';
import { Toaster } from '../../core/services/toaster';
import { AddPictures } from './add-pictures';
import { BackgroundPicker } from './background-picker';
import { BoardCanvas } from './board-canvas';
import { BoardSaver } from './board-saver';
import { BoardView } from './board-view';
import { ClearScraps } from './clear-scraps';
import { CutBar } from './cut-bar';
import { Cutter } from './cut-pictures';
import { CutTools } from './cut-tools';
import { EditorStore } from './editor-store';
import { Gesture } from './history';
import { HistoryControls } from './history-controls';
import { LayerMenu } from './layer-menu';
import { isWebPicture, pictureMessages } from './picture-files';
import { PictureImporter } from './picture-importer';
import { SaveStatus } from './save-status';
import { isTextEntry, shortcutFor } from './shortcuts';
import { ShortcutsDialog } from './shortcuts-dialog';
import { TapeTray } from './tape-tray';
import { ZoomControls } from './zoom-controls';

/** The editor for one board. Also takes dropped and pasted pictures, and keyboard shortcuts. */
@Component({
  selector: 'app-editor-page',
  imports: [
    AddPictures,
    BackgroundPicker,
    BoardView,
    ClearScraps,
    CutBar,
    CutTools,
    HistoryControls,
    LayerMenu,
    RouterLink,
    SaveStatus,
    ShortcutsDialog,
    TapeTray,
    ZoomControls,
  ],
  providers: [EditorStore, BoardCanvas, BoardSaver, PictureImporter],
  templateUrl: './editor-page.html',
  host: {
    '(window:dragenter)': 'dragEnter($event)',
    '(window:dragleave)': 'dragLeave($event)',
    '(window:dragover)': 'dragOver($event)',
    '(window:drop)': 'drop($event)',
    '(window:paste)': 'paste($event)',
    '(window:beforeunload)': 'warnUnsaved($event)',
    '(window:keydown)': 'pressKey($event)',
  },
})
export class EditorPage implements OnInit {
  /** As it was saved. The store owns it from then on. */
  readonly board = input.required<Board>();

  protected readonly store = inject(EditorStore);
  protected readonly canvas = inject(BoardCanvas);
  private readonly saver = inject(BoardSaver);
  private readonly importer = inject(PictureImporter);
  private readonly toaster = inject(Toaster);
  private readonly host = inject<ElementRef<HTMLElement>>(ElementRef).nativeElement;
  private readonly boardView = viewChild.required(BoardView);

  protected readonly filesOver = signal(false);
  protected readonly helpOpen = signal(false);
  private lastEntered: EventTarget | null = null;
  /** Holding an arrow or layer key is one undo step, however far it goes. */
  private held: Gesture = Symbol();

  ngOnInit(): void {
    this.store.open(this.board());
    this.saver.start();
  }

  /** Saves everything now. False when that fails. */
  save(): Promise<boolean> {
    return this.saver.flush();
  }

  protected warnUnsaved(event: Event): void {
    if (this.saver.hasUnsaved()) {
      event.preventDefault();
    }
  }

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
    const shortcut = shortcutFor(event);
    // Everywhere, even in a text field or a dialog, because Cmd+[ is "go back" in Mac browsers.
    if (shortcut?.action === 'layer' && (event.metaKey || event.ctrlKey)) {
      event.preventDefault();
    }
    const boardHasKeys =
      !isTextEntry(event.target) && !this.helpOpen() && this.canvas.menuAt() === null;
    if (!shortcut || !boardHasKeys) {
      return;
    }
    if (shortcut.action === 'help') {
      event.preventDefault();
      this.helpOpen.set(true);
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
    if (shortcut.action === 'lasso' || shortcut.action === 'crop') {
      event.preventDefault();
      if (!event.repeat && !this.canvas.isItemInHand()) {
        this.toggleCutter(shortcut.action);
      }
      return;
    }
    if (shortcut.action === 'deselect' && this.store.cutter() !== null) {
      event.preventDefault();
      // The first press drops the line being drawn, the next one the tool.
      if (!this.canvas.cancelDrawing()) {
        this.store.pickCutter(null);
      }
      return;
    }
    if (shortcut.action === 'deselect' && this.store.tape() !== null) {
      event.preventDefault();
      this.store.pickTape(null);
      return;
    }
    if (this.store.selection().length === 0) {
      return;
    }
    event.preventDefault();
    if (!event.repeat) {
      this.held = Symbol();
    }
    switch (shortcut.action) {
      case 'remove':
        return this.store.removeSelected();
      case 'deselect':
        return this.store.select([]);
      case 'nudge':
        return this.store.moveSelected(shortcut.dx, shortcut.dy, this.held);
      case 'layer':
        return this.store.layerSelected(shortcut.move, this.held);
      case 'duplicate':
        // Holding the keys down should not fill the board with copies.
        return event.repeat ? undefined : this.store.duplicateSelected();
    }
  }

  private toggleCutter(cutter: Cutter): void {
    if (this.store.cuttable()) {
      this.store.pickCutter(this.store.cutter() === cutter ? null : cutter);
    } else {
      this.toaster.show(
        cutter === 'lasso'
          ? 'Select one picture first, then press L to cut it.'
          : 'Select one picture first, then press C to crop it.',
      );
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
