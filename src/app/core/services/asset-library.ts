import { Injectable, inject } from '@angular/core';

import { Asset } from '../models/asset';
import { Database } from './database';

export interface AssetFiles {
  /** Exactly the file the person added. Downloads and prints are made from this. */
  original: Blob;
  /** Smaller upright copy for the screen. */
  screen: Blob;
}

/** Name of the browser lock that every open board shares, in all tabs. */
const IN_USE = 'washiwishy-assets-in-use';

/**
 * Keeps pictures in this browser. Files stay when their picture leaves an open board, because
 * undo can bring it back. They are only deleted while no board is open.
 */
@Injectable({ providedIn: 'root' })
export class AssetLibrary {
  private readonly database = inject(Database);

  async save(asset: Asset, files: AssetFiles): Promise<void> {
    await this.database.run(['assets', 'asset-files'], 'readwrite', (store) => {
      store('assets').put(asset);
      return store('asset-files').put(files, asset.id);
    });
  }

  /** What is known about a picture, such as where it came from. */
  async details(assetId: string): Promise<Asset> {
    const asset = await this.database.run<Asset | undefined>(['assets'], 'readonly', (store) =>
      store('assets').get(assetId),
    );
    if (!asset) {
      throw new Error(`Nothing saved about asset ${assetId}`);
    }
    return asset;
  }

  async screenCopy(assetId: string): Promise<Blob> {
    return (await this.files(assetId)).screen;
  }

  async original(assetId: string): Promise<Blob> {
    return (await this.files(assetId)).original;
  }

  private async files(assetId: string): Promise<AssetFiles> {
    const files = await this.database.run<AssetFiles | undefined>(
      ['asset-files'],
      'readonly',
      (store) => store('asset-files').get(assetId),
    );
    if (!files) {
      throw new Error(`No files saved for asset ${assetId}`);
    }
    return files;
  }

  /** Stops deleteUnused, in every tab, until the signal aborts. Resolves once that is certain. */
  keepAll(until: AbortSignal): Promise<void> {
    return new Promise((resolve) => {
      if (!canLock()) {
        resolve();
        return;
      }
      navigator.locks
        .request(IN_USE, { mode: 'shared' }, () => {
          resolve();
          return new Promise<void>((release) => {
            if (until.aborted) {
              release();
            }
            until.addEventListener('abort', () => release());
          });
        })
        .catch(() => resolve());
    });
  }

  /** Deletes files that no board uses. Does nothing while a board is open in any tab. */
  async deleteUnused(findUsed: () => Promise<ReadonlySet<string>>): Promise<void> {
    if (!canLock()) {
      return;
    }
    await navigator.locks.request(IN_USE, { ifAvailable: true }, async (lock) => {
      if (!lock) {
        return;
      }
      const used = await findUsed();
      await this.database.run(['assets', 'asset-files'], 'readwrite', (store) => {
        const saved = store('assets').getAllKeys();
        saved.onsuccess = () => {
          for (const id of saved.result.filter((key) => !used.has(String(key)))) {
            store('assets').delete(id);
            store('asset-files').delete(id);
          }
        };
        return saved;
      });
    });
  }
}

/** Browsers leave locks out on plain http, except on localhost. Unused files then just stay. */
function canLock(): boolean {
  return 'locks' in navigator;
}
