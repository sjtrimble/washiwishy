import { TestBed } from '@angular/core/testing';

import { AssetLibrary } from '../../core/services/asset-library';
import { Toaster } from '../../core/services/toaster';
import { EditorStore } from './editor-store';
import { centerOf } from './items';
import { PictureError, pictureMessages } from './picture-files';
import { PictureImporter } from './picture-importer';
import { PictureReader } from './picture-reader';

describe('PictureImporter', () => {
  const save = vi.fn();
  /** File names like "300x200" set the size. Names starting with "bad" fail. */
  const read = vi.fn(async ({ name }: File) => {
    if (name.startsWith('bad')) {
      throw new PictureError(pictureMessages.damaged(name));
    }
    const [pixelWidth, pixelHeight] = name.split('x').map(Number);
    return { pixelWidth, pixelHeight, screen: new Blob() };
  });
  let store: EditorStore;
  let importer: PictureImporter;
  let messages: () => string[];

  beforeEach(() => {
    save.mockReset().mockResolvedValue(undefined);
    TestBed.configureTestingModule({
      providers: [
        EditorStore,
        PictureImporter,
        { provide: AssetLibrary, useValue: { save } },
        { provide: PictureReader, useValue: { read } },
      ],
    });
    store = TestBed.inject(EditorStore);
    importer = TestBed.inject(PictureImporter);
    const toaster = TestBed.inject(Toaster);
    messages = () => toaster.toasts().map(({ message }) => message);
    store.setViewport({ width: 1000, height: 864 });
  });

  const files = (...names: string[]) => names.map((name) => new File(['x'], name));

  it('shows a placeholder per file, then adds all pictures in one board change', async () => {
    const before = store.board();
    const adding = importer.addFiles(files('300x200', '4000x3000', '300x200'), 'upload');
    expect(store.placeholders()).toHaveLength(3);
    expect(store.board()).toBe(before);
    await adding;
    expect(store.placeholders()).toHaveLength(0);
    expect(store.board().items).toHaveLength(3);
    expect(store.selection()).toEqual(store.board().items.map(({ id }) => id));
  });

  it('puts the largest at the back so none is hidden', async () => {
    await importer.addFiles(files('100x100', '4000x3000', '300x200'), 'upload');
    expect(store.board().items.map(({ width }) => width)).toEqual([800, 300, 100]);
  });

  it('adds the others when some fail, centering a lone survivor on the point', async () => {
    const point = { x: 200, y: 300 };
    await importer.addFiles(files('bad1', '300x200', 'bad2'), 'upload', point);
    expect(store.board().items.map(centerOf)).toEqual([point]);
    expect(messages()).toEqual([pictureMessages.damaged('bad1'), pictureMessages.damaged('bad2')]);
  });

  it('sums up a long list of problems', async () => {
    const before = store.board();
    await importer.addFiles(files('bad1', 'bad2', 'bad3', 'bad4', 'bad5'), 'upload');
    expect(messages()).toHaveLength(4);
    expect(messages()[3]).toBe("2 more files couldn't be added.");
    expect(store.board()).toBe(before);
  });

  it('keeps the original file and its true size', async () => {
    const [file] = files('4000x3000');
    await importer.addFiles([file], 'paste');
    const [asset, saved] = save.mock.calls[0];
    expect(asset).toMatchObject({ source: 'paste', pixelWidth: 4000, pixelHeight: 3000 });
    expect(saved.original).toBe(file);
  });

  it('explains when the browser is full', async () => {
    save.mockRejectedValue(new DOMException('full', 'QuotaExceededError'));
    await importer.addFiles(files('300x200'), 'upload');
    expect(messages()).toEqual([pictureMessages.noRoom('300x200')]);
    expect(store.board().items).toHaveLength(0);
  });
});
