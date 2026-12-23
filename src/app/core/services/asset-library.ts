import { Injectable } from '@angular/core';

import { Asset } from '../models/asset';

export interface AssetFiles {
  /** Exactly the file the person added. Prints are made from this. */
  original: Blob;
  /** Smaller upright copy for the screen. */
  screen: Blob;
}

const DATABASE = 'washiwishy';
const VERSION = 1;
const ASSETS = 'assets';
const FILES = 'asset-files';

/**
 * Keeps pictures in this browser, in IndexedDB. Files stay when their picture leaves the board,
 * because undo can bring it back. Anything that deletes files must check the undo history too.
 */
@Injectable({ providedIn: 'root' })
export class AssetLibrary {
  private database: Promise<IDBDatabase> | null = null;

  async save(asset: Asset, files: AssetFiles): Promise<void> {
    const database = await this.open();
    await new Promise<void>((resolve, reject) => {
      const transaction = database.transaction([ASSETS, FILES], 'readwrite');
      transaction.oncomplete = () => resolve();
      transaction.onabort = () => reject(transaction.error);
      transaction.objectStore(ASSETS).put(asset);
      transaction.objectStore(FILES).put(files, asset.id);
    });
  }

  async screenCopy(assetId: string): Promise<Blob> {
    const database = await this.open();
    return new Promise((resolve, reject) => {
      const request = database.transaction(FILES).objectStore(FILES).get(assetId);
      request.onerror = () => reject(request.error);
      request.onsuccess = () => {
        const files = request.result as AssetFiles | undefined;
        if (files) {
          resolve(files.screen);
        } else {
          reject(new Error(`No files saved for asset ${assetId}`));
        }
      };
    });
  }

  private open(): Promise<IDBDatabase> {
    this.database ??= new Promise<IDBDatabase>((resolve, reject) => {
      const request = indexedDB.open(DATABASE, VERSION);
      request.onupgradeneeded = () => {
        request.result.createObjectStore(ASSETS, { keyPath: 'id' });
        request.result.createObjectStore(FILES);
      };
      request.onerror = () => reject(request.error);
      request.onsuccess = () => {
        const database = request.result;
        // Browsers can close a database, for example when storage is cleared. Reopen next time.
        database.onclose = () => (this.database = null);
        // Lets another tab upgrade to a newer version.
        database.onversionchange = () => {
          database.close();
          this.database = null;
        };
        resolve(database);
      };
    }).catch((error: unknown) => {
      this.database = null;
      throw error;
    });
    return this.database;
  }
}
