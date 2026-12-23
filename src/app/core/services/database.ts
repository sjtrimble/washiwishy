import { Injectable } from '@angular/core';

const NAME = 'washiwishy';
const VERSION = 2;

export type StoreName = 'assets' | 'asset-files' | 'boards' | 'board-thumbnails';

/** Everything saved in this browser, in IndexedDB. Other services decide what goes in it. */
@Injectable({ providedIn: 'root' })
export class Database {
  private connection: Promise<IDBDatabase> | null = null;

  /**
   * Runs work in one transaction, so all of it is saved or none. Resolves once it is saved, with
   * the result of the request that the work returns.
   */
  async run<T>(
    stores: StoreName[],
    mode: IDBTransactionMode,
    work: (store: (name: StoreName) => IDBObjectStore) => IDBRequest<T>,
  ): Promise<T> {
    const database = await this.open();
    return new Promise<T>((resolve, reject) => {
      const transaction = database.transaction(stores, mode);
      const request = work((name) => transaction.objectStore(name));
      transaction.oncomplete = () => resolve(request.result);
      transaction.onabort = () => reject(transaction.error);
    });
  }

  private open(): Promise<IDBDatabase> {
    this.connection ??= new Promise<IDBDatabase>((resolve, reject) => {
      const request = indexedDB.open(NAME, VERSION);
      request.onupgradeneeded = ({ oldVersion }) => {
        const database = request.result;
        if (oldVersion < 1) {
          database.createObjectStore('assets', { keyPath: 'id' });
          database.createObjectStore('asset-files');
        }
        if (oldVersion < 2) {
          database.createObjectStore('boards', { keyPath: 'id' });
          database.createObjectStore('board-thumbnails');
        }
      };
      request.onerror = () => reject(request.error);
      request.onsuccess = () => {
        const database = request.result;
        // Browsers can close a database, for example when storage is cleared. Reopen next time.
        database.onclose = () => (this.connection = null);
        // Lets another tab upgrade to a newer version.
        database.onversionchange = () => {
          database.close();
          this.connection = null;
        };
        resolve(database);
      };
    }).catch((error: unknown) => {
      this.connection = null;
      throw error;
    });
    return this.connection;
  }
}
