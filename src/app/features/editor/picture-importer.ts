import { Injectable, inject } from '@angular/core';

import { Asset } from '../../core/models/asset';
import { ImageItem } from '../../core/models/board';
import { AssetLibrary } from '../../core/services/asset-library';
import { newId } from '../../core/services/new-id';
import { Toaster } from '../../core/services/toaster';
import { EditorStore } from './editor-store';
import { centerOf, fanCenters, freeSpot, pictureSize } from './items';
import { PictureError, pictureMessages } from './picture-files';
import { PictureReader } from './picture-reader';
import { Point } from './viewport';

/** Large photos use a lot of memory while they are prepared. */
const AT_ONCE = 2;
const MAX_MESSAGES = 3;

/** Turns files into pictures on the board. */
@Injectable()
export class PictureImporter {
  private readonly store = inject(EditorStore);
  private readonly library = inject(AssetLibrary);
  private readonly reader = inject(PictureReader);
  private readonly toaster = inject(Toaster);

  /**
   * Adds every file that works in one board change, and explains the ones that do not.
   * Without a point, pictures go to the middle of the visible board. Drops land exactly on the
   * point. Pastes step aside when a picture is already there, because the pointer may not move.
   */
  async addFiles(
    files: readonly File[],
    source: 'upload' | 'paste',
    target?: Point,
  ): Promise<void> {
    if (files.length === 0) {
      return;
    }
    const point =
      target && source === 'upload'
        ? target
        : this.freeSpotNear(target ?? this.store.visibleCenter());
    const board = this.store.board();
    const placeholders = fanCenters(point, files.length, board).map((center) => ({
      id: newId(),
      center,
    }));
    this.store.showPlaceholders(placeholders);

    const assets: Asset[] = [];
    const problems: string[] = [];
    const queue = files.values();
    const work = async () => {
      for (const file of queue) {
        try {
          assets.push(await this.saveFile(file, source));
        } catch (error) {
          problems.push(
            error instanceof PictureError ? error.message : pictureMessages.damaged(file.name),
          );
        }
      }
    };
    await Promise.all(Array.from({ length: AT_ONCE }, work));

    this.store.replacePlaceholders(placeholders, this.toItems(assets, point));
    this.report(problems);
  }

  private async saveFile(file: File, source: 'upload' | 'paste'): Promise<Asset> {
    const { pixelWidth, pixelHeight, screen } = await this.reader.read(file);
    const asset: Asset = { id: newId(), source, pixelWidth, pixelHeight };
    try {
      await this.library.save(asset, { original: file, screen });
    } catch (error) {
      const full = error instanceof DOMException && error.name === 'QuotaExceededError';
      throw new PictureError(pictureMessages[full ? 'noRoom' : 'notSaved'](file.name));
    }
    return asset;
  }

  private toItems(assets: readonly Asset[], point: Point): ImageItem[] {
    const board = this.store.board();
    const pictures = assets
      .map((asset) => ({
        asset,
        size: pictureSize({ width: asset.pixelWidth, height: asset.pixelHeight }, board),
      }))
      // Largest at the back, so no picture hides another.
      .sort((a, b) => b.size.width * b.size.height - a.size.width * a.size.height);
    const centers = fanCenters(point, pictures.length, board);
    return pictures.map(({ asset, size }, i) => ({
      id: newId(),
      kind: 'image',
      assetId: asset.id,
      x: centers[i].x - size.width / 2,
      y: centers[i].y - size.height / 2,
      ...size,
      rotation: 0,
      region: null,
      isScrap: false,
      paperBorder: false,
    }));
  }

  private freeSpotNear(start: Point): Point {
    const taken = [
      ...this.store.board().items.map(centerOf),
      ...this.store.placeholders().map(({ center }) => center),
    ];
    return freeSpot(start, taken, this.store.board());
  }

  private report(problems: readonly string[]): void {
    // One extra message would only replace the summary, so show it instead.
    const shown = problems.length === MAX_MESSAGES + 1 ? problems.length : MAX_MESSAGES;
    problems.slice(0, shown).forEach((message) => this.toaster.show(message, 'error'));
    const rest = problems.length - shown;
    if (rest > 0) {
      this.toaster.show(`${rest} more files couldn't be added.`, 'error');
    }
  }
}
