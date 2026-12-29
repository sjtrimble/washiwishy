import { Component, DOCUMENT, DestroyRef, inject, signal } from '@angular/core';

import { AssetLibrary } from '../../core/services/asset-library';
import { assetIdsOf } from '../../core/services/board-repository';
import { Button } from '../../shared/ui/button/button';
import { Dialog } from '../../shared/ui/dialog/dialog';
import { BoardExporter } from './board-exporter';
import { EditorStore } from './editor-store';
import { ExportFormat, exportFileName, mayBelongToOthers } from './export-rules';

/** Longer side of every download, in pixels. */
const DOWNLOAD_SIDE = 3000;
/** Browsers do not say when they are done with a file. Safari can take a while to start. */
const FILE_KEPT_MS = 60_000;

/** Button that offers the board as a picture or a page to print. */
@Component({
  selector: 'app-download-board',
  imports: [Button, Dialog],
  templateUrl: './download-board.html',
})
export class DownloadBoard {
  protected readonly store = inject(EditorStore);
  private readonly exporter = inject(BoardExporter);
  private readonly library = inject(AssetLibrary);
  private readonly document = inject(DOCUMENT);

  private readonly openState = signal(false);
  readonly open = this.openState.asReadonly();
  protected readonly state = signal<'choosing' | 'working' | 'failed'>('choosing');
  protected readonly withScraps = signal(false);
  protected readonly hasOthersPictures = signal(false);
  private format: ExportFormat = 'png';
  private work: AbortController | null = null;

  constructor() {
    inject(DestroyRef).onDestroy(() => this.work?.abort());
  }

  protected choose(): void {
    this.state.set('choosing');
    this.withScraps.set(false);
    this.openState.set(true);
    void this.checkSources();
  }

  /** Closing the dialog also stops a download that is not finished. */
  protected openChanged(open: boolean): void {
    this.openState.set(open);
    if (!open) {
      this.work?.abort();
      this.work = null;
    }
  }

  protected async download(format: ExportFormat): Promise<void> {
    if (this.work) {
      return;
    }
    const work = (this.work = new AbortController());
    this.format = format;
    this.state.set('working');
    const board = this.store.board();
    try {
      const file = await this.exporter.export(board, format, {
        longSide: DOWNLOAD_SIDE,
        withScraps: this.withScraps(),
        signal: work.signal,
      });
      // It may have been closed just now, and opened again since.
      if (this.work === work) {
        this.save(file, exportFileName(board.name, format));
        this.work = null;
        this.openState.set(false);
      }
    } catch {
      if (this.work === work) {
        this.work = null;
        this.state.set('failed');
      }
    }
  }

  protected retry(): void {
    void this.download(this.format);
  }

  private async checkSources(): Promise<void> {
    const ids = [...assetIdsOf([this.store.board()])];
    try {
      const assets = await Promise.all(ids.map((id) => this.library.details(id)));
      this.hasOthersPictures.set(assets.some(mayBelongToOthers));
    } catch {
      // Not knowing where a picture came from is a reason to show the note.
      this.hasOthersPictures.set(true);
    }
  }

  private save(file: Blob, name: string): void {
    const url = URL.createObjectURL(file);
    const link = this.document.createElement('a');
    link.href = url;
    link.download = name;
    link.click();
    setTimeout(() => URL.revokeObjectURL(url), FILE_KEPT_MS);
  }
}
