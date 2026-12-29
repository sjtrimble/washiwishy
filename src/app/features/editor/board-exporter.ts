import { DOCUMENT, Injectable, inject } from '@angular/core';
import Konva from 'konva';

import { Board, BoardItem } from '../../core/models/board';
import { AssetLibrary } from '../../core/services/asset-library';
import { findTape } from '../../core/services/tape-designs';
import { findPattern, tileResolution } from './backgrounds';
import {
  Look,
  TileCache,
  dressBackground,
  dressImage,
  dressTape,
  dressText,
  loadTileImage,
  makeNode,
  shadowColorOn,
  tapeKey,
} from './board-painter';
import { ExportFormat, exportSize, itemsToExport, placeOnPage } from './export-rules';
import { pdfWithPicture } from './pdf-page';
import { TextFonts } from './text-fonts';

/** High enough that the paper of a home printer hides the difference. */
const JPEG_QUALITY = 0.95;

export interface ExportOptions {
  /** Pixels. The other side follows from the shape of the board. */
  longSide: number;
  withScraps: boolean;
  /** Stops the work early. The promise then fails. */
  signal: AbortSignal;
}

/** The original of one picture, ready to draw. */
interface OpenPicture {
  assetId: string;
  image: HTMLImageElement;
  close: () => void;
}

/**
 * Turns a board into a file. Everything happens in this browser, on a canvas of its own, so the
 * editor never notices. Fails rather than leaving something out.
 */
@Injectable({ providedIn: 'root' })
export class BoardExporter {
  private readonly library = inject(AssetLibrary);
  private readonly fonts = inject(TextFonts);
  private readonly document = inject(DOCUMENT);

  async export(board: Board, format: ExportFormat, options: ExportOptions): Promise<Blob> {
    // Never on screen. It only provides a canvas that Konva can draw on.
    const layer = new Konva.Layer({ listening: false });
    try {
      await this.draw(board, options, layer.getCanvas());
      const canvas = layer.getNativeCanvasElement();
      const file = await (format === 'png' ? toBlob(canvas, 'image/png') : toPdf(canvas, board));
      options.signal.throwIfAborted();
      return file;
    } finally {
      // Also gives the memory of the canvas back.
      layer.destroy();
    }
  }

  private async draw(
    board: Board,
    { longSide, withScraps, signal }: ExportOptions,
    canvas: ReturnType<Konva.Layer['getCanvas']>,
  ): Promise<void> {
    const items = itemsToExport(board.items, withScraps);
    const size = exportSize(board, longSide);
    const scale = longSide / Math.max(board.width, board.height);
    const tiles = new TileCache();
    const root = new Konva.Group({ scaleX: scale, scaleY: scale });
    let picture: OpenPicture | null = null;
    try {
      const tileImages = await loadTiles(board, items);
      if (items.some(({ kind }) => kind === 'text')) {
        await this.fonts.load();
      }
      signal.throwIfAborted();

      const look: Look = {
        shadowColor: shadowColorOn(this.document.documentElement),
        resolution: () => tileResolution(scale),
        tile: (key, width, height) => {
          const image = tileImages.get(key);
          return image ? tiles.get(key, image, width, height) : null;
        },
        opacity: 1,
        scrapOutline: null,
      };
      canvas.setPixelRatio(1);
      canvas.setSize(size.width, size.height);
      const context = canvas.getContext()._context;
      // Originals are often much larger than they are on the board.
      context.imageSmoothingQuality = 'high';
      const paint = (node: Konva.Shape) => {
        root.add(node);
        node.drawScene(canvas);
        node.destroy();
      };

      const background = new Konva.Rect();
      dressBackground(background, board, look);
      paint(background);

      for (const item of items) {
        const node = makeNode(item);
        const { x, y, width, height, rotation } = item;
        node.setAttrs({ x, y, width, height, rotation });
        if (item.kind === 'image') {
          // One at a time, because large photos use a lot of memory. The pieces of a cut picture
          // are often next to each other, and share it.
          if (picture?.assetId !== item.assetId) {
            picture?.close();
            picture = null;
            picture = await this.openPicture(item.assetId);
            signal.throwIfAborted();
          }
          dressImage(node, item, picture.image, look);
        } else if (item.kind === 'text') {
          dressText(node, item, look);
        } else {
          dressTape(node, item, look);
        }
        paint(node);
      }

      // A browser that is out of memory draws nothing, without an error. The background fills the
      // whole board, so the last pixel is never see-through otherwise.
      const [, , , alpha] = context.getImageData(size.width - 1, size.height - 1, 1, 1).data;
      if (!alpha) {
        throw new Error('The browser drew nothing');
      }
    } finally {
      picture?.close();
      root.destroy();
      tiles.clear();
    }
  }

  private async openPicture(assetId: string): Promise<OpenPicture> {
    const url = URL.createObjectURL(await this.library.original(assetId));
    // Turns photos upright, as PictureReader did for the copy on the screen.
    const image = new Image();
    const close = () => {
      image.src = '';
      URL.revokeObjectURL(url);
    };
    try {
      image.src = url;
      await image.decode();
      return { assetId, image, close };
    } catch (error) {
      close();
      throw error;
    }
  }
}

/** Loads the patterns this board uses. */
async function loadTiles(
  { background }: Board,
  items: readonly BoardItem[],
): Promise<ReadonlyMap<string, HTMLImageElement>> {
  const patterns = new Map<string, { svg: string }>();
  const pattern = background.kind === 'pattern' && findPattern(background.patternId);
  if (pattern) {
    patterns.set(pattern.id, pattern);
  }
  for (const item of items) {
    const design = item.kind === 'tape' && findTape(item.tapeId);
    if (design) {
      patterns.set(tapeKey(design.id), design);
    }
  }
  return new Map(
    await Promise.all(
      [...patterns].map(async ([key, svg]) => [key, await loadTileImage(svg)] as const),
    ),
  );
}

async function toPdf(canvas: HTMLCanvasElement, board: Board): Promise<Blob> {
  const { width, height } = canvas;
  const jpeg = await toBlob(canvas, 'image/jpeg', JPEG_QUALITY);
  return pdfWithPicture(
    new Uint8Array(await jpeg.arrayBuffer()),
    { width, height },
    placeOnPage(board),
  );
}

function toBlob(canvas: HTMLCanvasElement, type: string, quality?: number): Promise<Blob> {
  return new Promise((resolve, reject) =>
    canvas.toBlob(
      (blob) => (blob?.size ? resolve(blob) : reject(new Error('Could not make a file'))),
      type,
      quality,
    ),
  );
}
