import { Component, ElementRef, OnInit, inject, input, signal, viewChild } from '@angular/core';
import { RouterLink } from '@angular/router';

import { Board } from '../../core/models/board';
import { newId } from '../../core/services/new-id';
import { Toaster } from '../../core/services/toaster';
import { AddPictures } from './add-pictures';
import { AddWords } from './add-words';
import { BackgroundPicker } from './background-picker';
import { BoardCanvas } from './board-canvas';
import { BoardSaver } from './board-saver';
import { BoardView } from './board-view';
import { ClearScraps } from './clear-scraps';
import { CutBar } from './cut-bar';
import { Cutter, WORDS_MESSAGE } from './cut-pictures';
import { CutTools } from './cut-tools';
import { DownloadBoard } from './download-board';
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
import { TextBar } from './text-bar';
import { ZoomControls } from './zoom-controls';

/** Marks the clipboard as holding board items. The items themselves stay in the store. */
const COPIED_ITEMS = 'application/x-washiwishy-items';

/** The editor for one board. Also takes dropped and pasted pictures, and keyboard shortcuts. */
@Component({
  selector: 'app-editor-page',
  imports: [
    AddPictures,
    AddWords,
    BackgroundPicker,
    BoardView,
    ClearScraps,
    CutBar,
    CutTools,
    DownloadBoard,
    HistoryControls,
    LayerMenu,
    RouterLink,
    SaveStatus,
    ShortcutsDialog,
    TapeTray,
    TextBar,
    ZoomControls,
  ],
  providers: [EditorStore, BoardCanvas, BoardSaver, PictureImporter],
  templateUrl: './editor-page.html',
  host: {
    '(window:dragenter)': 'dragEnter($event)',
    '(window:dragleave)': 'dragLeave($event)',
    '(window:dragover)': 'dragOver($event)',
    '(window:drop)': 'drop($event)',
    '(window:copy)': 'copy($event)',
    '(window:cut)': 'copy($event)',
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
  private readonly words = viewChild.required(AddWords);
  private readonly downloads = viewChild.required(DownloadBoard);

  protected readonly filesOver = signal(false);
  protected readonly helpOpen = signal(false);
  /** Tells our latest copy apart from an older one, or one from another tab. */
  private copyId: string | null = null;
  private lastEntered: EventTarget | null = null;
  /** Holding an arrow or layer key is one undo step, however far it goes. */
  private held: Gesture = Symbol();

  ngOnInit(): void {
    this.store.open(this.board());
    this.saver.start();
  }

  /** Saves everything now. False when that fails. */
  save(): Promise<boolean> {
    this.store.finishText();
    return this.saver.flush();
  }

  protected warnUnsaved(event: Event): void {
    this.store.finishText();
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

  /** Copy and cut. With nothing selected on the board, the browser copies text as usual. */
  protected copy(event: ClipboardEvent): void {
    if (
      !event.clipboardData ||
      !this.boardHasKeys(event) ||
      this.canvas.isItemInHand() ||
      this.store.selection().length === 0
    ) {
      return;
    }
    event.preventDefault();
    // Replaces whatever was on the clipboard, so a paste always gives what was copied last.
    this.copyId = newId();
    event.clipboardData.setData(COPIED_ITEMS, this.copyId);
    this.store.copySelected();
    if (event.type === 'cut') {
      this.store.removeSelected();
    }
  }

  protected paste(event: ClipboardEvent): void {
    const files = [...(event.clipboardData?.files ?? [])];
    if (files.length > 0 && !isTextEntry(event.target)) {
      event.preventDefault();
      void this.importer.addFiles(files, 'paste', this.boardView().hoveredPoint() ?? undefined);
      return;
    }
    const ours = this.copyId !== null && event.clipboardData?.getData(COPIED_ITEMS) === this.copyId;
    if (ours && this.boardHasKeys(event) && !this.canvas.isItemInHand()) {
      event.preventDefault();
      this.store.pasteCopied(this.boardView().hoveredPoint() ?? undefined);
    }
  }

  protected pressKey(event: KeyboardEvent): void {
    const shortcut = shortcutFor(event);
    // Everywhere, even in a text field or a dialog, because Cmd+[ is "go back" in Mac browsers.
    if (shortcut?.action === 'layer' && (event.metaKey || event.ctrlKey)) {
      event.preventDefault();
    }
    if (this.store.editedText() && shortcut?.action === 'deselect' && !event.isComposing) {
      event.preventDefault();
      return this.store.finishText();
    }
    if (!shortcut || !this.boardHasKeys(event)) {
      return;
    }
    // The board must not change under an item that is still being dragged, resized or rotated.
    if (this.canvas.isItemInHand()) {
      event.preventDefault();
      return;
    }
    switch (shortcut.action) {
      case 'help':
        event.preventDefault();
        return this.helpOpen.set(true);
      case 'undo':
      case 'redo':
      case 'zoomIn':
      case 'zoomOut':
      case 'zoomToFullSize':
      case 'fit':
      case 'selectAll':
        event.preventDefault();
        return this.store[shortcut.action]();
      case 'selectTool':
        event.preventDefault();
        return this.store.putToolsAway();
      case 'lasso':
      case 'crop':
        event.preventDefault();
        return event.repeat ? undefined : this.toggleCutter(shortcut.action);
      case 'words':
        event.preventDefault();
        return event.repeat ? undefined : this.words().choose();
      case 'duplicate':
        // Always, because the browser would bookmark the page.
        event.preventDefault();
        // Holding the keys down should not fill the board with copies.
        return event.repeat ? undefined : this.store.duplicateSelected();
      case 'deselect':
        return this.deselect(event);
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
      case 'nudge':
        return this.store.moveSelected(shortcut.dx, shortcut.dy, this.held);
      case 'layer':
        return this.store.layerSelected(shortcut.move, this.held);
    }
  }

  /** Each press goes one step back: the line being drawn, then the tool, then the selection. */
  private deselect(event: KeyboardEvent): void {
    if (this.store.cutter() !== null) {
      event.preventDefault();
      if (!this.canvas.cancelDrawing()) {
        this.store.pickCutter(null);
      }
    } else if (this.store.tape() !== null) {
      event.preventDefault();
      this.store.pickTape(null);
    } else if (this.store.selection().length > 0) {
      event.preventDefault();
      this.store.select([]);
    }
  }

  /** False while someone is typing or editing words, or a dialog or menu is open. */
  private boardHasKeys(event: Event): boolean {
    return (
      !isTextEntry(event.target) &&
      !this.store.editedText() &&
      !this.helpOpen() &&
      !this.downloads().open() &&
      this.canvas.menuAt() === null &&
      this.words().menuAt() === null
    );
  }

  private toggleCutter(cutter: Cutter): void {
    if (this.store.cuttable()) {
      this.store.pickCutter(this.store.cutter() === cutter ? null : cutter);
    } else if (this.store.hasWordsSelected()) {
      this.toaster.show(WORDS_MESSAGE);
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
