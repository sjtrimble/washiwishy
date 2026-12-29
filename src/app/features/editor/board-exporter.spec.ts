import { TestBed } from '@angular/core/testing';
import Konva from 'konva';

import { Board, ImageItem, TapeItem, TextItem } from '../../core/models/board';
import { AssetLibrary } from '../../core/services/asset-library';
import { newBoard } from '../../core/services/new-board';
import { BoardExporter } from './board-exporter';
import { TextFonts } from './text-fonts';

const box = { x: 100, y: 100, width: 400, height: 300, rotation: 10 };
const picture = (id: string, more: Partial<ImageItem> = {}): ImageItem => ({
  ...box,
  id,
  kind: 'image',
  assetId: id,
  region: [
    [
      [
        [0, 0],
        [1, 0],
        [1, 1],
      ],
    ],
  ],
  isScrap: false,
  paperBorder: false,
  ...more,
});
const tape: TapeItem = { ...box, height: 56, id: 'tape', kind: 'tape', tapeId: 'gray-check' };
const words: TextItem = {
  ...box,
  id: 'words',
  kind: 'text',
  text: 'Hello',
  style: 'plain',
  font: 'fredoka',
  color: '#000000',
  fontSize: 40,
  seed: 1,
};

describe('BoardExporter', () => {
  const original = vi.fn();
  const loadFonts = vi.fn();
  const openUrls = new Set<string>();
  /** Names of the drawing calls, with the values that were set. */
  let calls: { name: string; args: unknown[] }[];
  let blob: Blob | null;
  let alpha: number;
  let decode: () => Promise<void>;

  beforeEach(() => {
    calls = [];
    blob = new Blob(['file']);
    alpha = 255;
    decode = async () => undefined;
    openUrls.clear();
    original.mockReset().mockImplementation(async () => new Blob(['original']));
    loadFonts.mockReset().mockResolvedValue(undefined);
    let urls = 0;
    URL.createObjectURL = () => {
      const url = `blob:${urls++}`;
      openUrls.add(url);
      return url;
    };
    URL.revokeObjectURL = (url) => void openUrls.delete(url);
    vi.stubGlobal(
      'Image',
      class {
        onload?: () => void;
        set src(url: string) {
          if (url) {
            queueMicrotask(() => this.onload?.());
          }
        }
        decode = () => decode();
      },
    );
    const real = HTMLCanvasElement.prototype.getContext;
    vi.spyOn(HTMLCanvasElement.prototype, 'getContext').mockImplementation(function (
      this: HTMLCanvasElement,
    ) {
      const context = real.call(this, '2d') as unknown as Record<PropertyKey, unknown>;
      return new Proxy(context, {
        get: (target, name) =>
          name === 'getImageData'
            ? () => ({ data: [0, 0, 0, alpha] })
            : name === 'measureText'
              ? target[name]
              : (...args: unknown[]) => void calls.push({ name: String(name), args }),
        set: () => true,
      }) as never;
    });
    vi.spyOn(HTMLCanvasElement.prototype, 'toBlob').mockImplementation((done) => done(blob));
    TestBed.configureTestingModule({
      providers: [
        { provide: AssetLibrary, useValue: { original } },
        { provide: TextFonts, useValue: { load: loadFonts } },
      ],
    });
  });

  afterEach(() => {
    vi.restoreAllMocks();
    vi.unstubAllGlobals();
  });

  const run = (
    items: Board['items'],
    { withScraps = false, signal = new AbortController().signal } = {},
  ) =>
    TestBed.inject(BoardExporter).export({ ...newBoard('Trip', 'landscape'), items }, 'png', {
      longSide: 3000,
      withScraps,
      signal,
    });

  it('draws the original pictures, and loads fonts before words', async () => {
    expect(await run([picture('a'), tape, words])).toBe(blob);
    expect(original.mock.calls).toEqual([['a']]);
    expect(loadFonts).toHaveBeenCalled();
    expect(calls.some(({ name, args }) => name === 'fillText' && args[0] === 'Hello')).toBe(true);
  });

  it('leaves scraps out unless asked, and never outlines them', async () => {
    const items = [picture('scrap', { isScrap: true }), picture('cutout')];
    await run(items);
    expect(original.mock.calls).toEqual([['cutout']]);

    original.mockClear();
    await run(items, { withScraps: true });
    expect(original.mock.calls).toEqual([['scrap'], ['cutout']]);
    expect(calls.some(({ name }) => name === 'stroke' || name === 'setLineDash')).toBe(false);
  });

  it('opens a picture once for pieces that are next to each other', async () => {
    await run([picture('a'), tape, picture('b', { assetId: 'a' }), picture('c')]);
    expect(original.mock.calls).toEqual([['a'], ['c']]);
  });

  it.each([
    ['a picture is missing', () => original.mockRejectedValue(new Error('gone'))],
    ['a picture is damaged', () => (decode = () => Promise.reject(new Error('damaged')))],
    ['the canvas stays blank', () => (alpha = 0)],
    ['no file can be made', () => (blob = null)],
  ])('fails when %s, and cleans up', async (_, sabotage) => {
    sabotage();
    await expect(run([picture('a')])).rejects.toThrow();
    expect(openUrls.size).toBe(0);
  });

  it('stops when it is no longer wanted', async () => {
    const work = new AbortController();
    work.abort();
    await expect(run([picture('a')], { signal: work.signal })).rejects.toThrow();
    expect(original).not.toHaveBeenCalled();
  });

  it('leaves no pictures or stages behind', async () => {
    const release = vi.spyOn(Konva.Layer.prototype, 'destroy');
    await run([picture('a'), picture('b')]);
    expect(openUrls.size).toBe(0);
    expect(release).toHaveBeenCalledTimes(1);
    expect(Konva.stages).toHaveLength(0);
  });
});
