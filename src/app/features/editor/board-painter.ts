/**
 * How everything on a board looks, as Konva shapes. The editor and downloads share these rules, so
 * a downloaded board matches the screen.
 */

import Konva from 'konva';

import {
  Board,
  BoardItem,
  ImageItem,
  MultiPolygon,
  TapeItem,
  TextItem,
} from '../../core/models/board';
import { patternUrl } from '../../core/services/pattern-url';
import { TAPE_WIDTH, findTape } from '../../core/services/tape-designs';
import { tornOutline } from '../../core/services/torn-outline';
import { findPattern, tileResolution } from './backgrounds';
import { canHaveBorder } from './cut-pictures';
import { regionBounds } from './regions';
import { paintText } from './text-painter';
import { Size } from './viewport';

/** Shown on any background until a picture is ready. */
const LOADING_FILL = 'rgb(128 128 128 / 30%)';
/** Line and gap of the outline around scraps, in screen pixels. */
const SCRAP_DASH = [5, 4];
/** Part of the finished board, so not one of the app's own colors. */
const PAPER = 'white';
/** Width of the white edge around cutouts, in board units. */
const PAPER_BORDER = 10;

/** Keeps tape and background images apart, whatever their ids are. */
export const tapeKey = (tapeId: string) => `tape:${tapeId}`;

export interface Look {
  shadowColor: string;
  /** Pixels to draw for each board unit of a pattern. See tileResolution. */
  resolution: () => number;
  /** A pattern at this size in pixels, or null while it is loading. */
  tile: (key: string, width: number, height: number) => HTMLCanvasElement | null;
  opacity: number;
  /** Colors of the outline around scraps, which only helps while editing. null leaves it out. */
  scrapOutline: { light: string; dark: string } | null;
}

/** Shadows are the color of ink. */
export function shadowColorOn(element: Element): string {
  return getComputedStyle(element).getPropertyValue('--color-ink').trim() || 'black';
}

export function loadTileImage(pattern: { svg: string }): Promise<HTMLImageElement> {
  return new Promise((resolve, reject) => {
    const image = new Image();
    image.onload = () => resolve(image);
    image.onerror = () => reject(new Error('Could not load a pattern'));
    image.src = patternUrl(pattern);
  });
}

/** Tiles drawn at a whole number of pixels, so no edge is blurred into a visible seam. */
export class TileCache {
  private readonly tiles = new Map<string, HTMLCanvasElement>();

  get(id: string, image: HTMLImageElement, width: number, height: number): HTMLCanvasElement {
    const key = `${id}@${width}`;
    let canvas = this.tiles.get(key);
    if (!canvas) {
      canvas = document.createElement('canvas');
      canvas.width = width;
      canvas.height = height;
      canvas.getContext('2d')?.drawImage(image, 0, 0, width, height);
      this.tiles.set(key, canvas);
    }
    return canvas;
  }

  clear(): void {
    // Safari holds on to canvas memory until the canvas is emptied.
    this.tiles.forEach((canvas) => (canvas.width = 0));
    this.tiles.clear();
  }
}

export function dressBackground(rect: Konva.Rect, board: Board, look: Look): void {
  const { width, height, background } = board;
  rect.size({ width, height });
  rect.opacity(look.opacity);

  if (background.kind === 'color') {
    rect.setAttrs({ fill: background.value, fillPriority: 'color' });
    return;
  }

  const pattern = findPattern(background.patternId);
  rect.setAttrs({ fill: pattern?.baseColor ?? 'white', fillPriority: 'color' });
  if (!pattern) {
    return;
  }
  const resolution = look.resolution();
  const side = pattern.tileSize * resolution;
  const tile = look.tile(pattern.id, side, side);
  if (tile) {
    fillWithTile(rect, tile, 1 / resolution);
  }
}

/** An empty shape for an item. Dress it before drawing. */
export function makeNode(item: BoardItem): Konva.Shape {
  switch (item.kind) {
    case 'image':
      return new Konva.Image({ image: undefined });
    case 'tape':
      return new Konva.Shape({
        name: 'tape',
        sceneFunc: (context, shape) => {
          context.beginPath();
          tornOutline(shape.size(), item.id).forEach(({ x, y }) => context.lineTo(x, y));
          context.closePath();
          context.fillStrokeShape(shape);
        },
      });
    case 'text':
      return new Konva.Shape({
        name: 'text',
        // Reads the width from the shape, which changes while a side is dragged.
        sceneFunc: ({ _context }, shape) =>
          paintText(_context, { ...shape.getAttr('item'), ...shape.size() }),
        // The whole box, because thin letters are hard to press.
        hitFunc: (context, shape) => {
          context.beginPath();
          context.rect(0, 0, shape.width(), shape.height());
          context.closePath();
          context.fillStrokeShape(shape);
        },
        // Never painted, but without a fill the item would ignore the pointer.
        fill: 'black',
      });
  }
}

export function dressImage(
  node: Konva.Shape,
  item: ImageItem,
  image: CanvasImageSource | undefined,
  look: Look,
): void {
  const { region, isScrap } = item;
  const bordered = canHaveBorder(item) && item.paperBorder;
  const outline = isScrap ? look.scrapOutline : null;
  node.setAttrs({
    image,
    // Clears the fill once the picture is there. Turning fillEnabled off instead would also make
    // the item ignore the pointer.
    fill: image ? undefined : LOADING_FILL,
    opacity: look.opacity,
    region: region ?? undefined,
    fillRule: 'evenodd',
    // Without these Konva draws the whole picture, which is quicker.
    sceneFunc: region
      ? (context: Konva.Context, shape: Konva.Shape) =>
          paintRegion(context, shape, region, image, { bordered, outline })
      : undefined,
    // Only the visible part can be pressed. The rest lets the pointer through.
    hitFunc: region
      ? (context: Konva.Context, shape: Konva.Shape) => {
          traceRegion(context, region, shape.size());
          context.fillStrokeShape(shape);
          if (bordered) {
            context.setAttr('strokeStyle', shape.colorKey);
            strokeBorder(context, shape);
          }
        }
      : undefined,
    // Konva casts it from the first thing painted, which is the paper.
    shadowEnabled: bordered,
    ...itemShadow(look),
    // Puts the handles around the visible part.
    selfRectFunc: region
      ? (shape: Konva.Shape) => {
          const { x, y, width, height } = regionBounds(region);
          return {
            x: x * shape.width(),
            y: y * shape.height(),
            width: width * shape.width(),
            height: height * shape.height(),
          };
        }
      : undefined,
  });
}

export function dressTape(node: Konva.Shape, item: TapeItem, look: Look): void {
  const design = findTape(item.tapeId);
  node.setAttrs({
    fill: design?.baseColor ?? LOADING_FILL,
    fillPriority: 'color',
    opacity: (design?.opacity ?? 1) * look.opacity,
    ...itemShadow(look),
  });
  if (!design) {
    return;
  }
  // Tape resized together with other items gets wider, and its pattern grows with it.
  const size = item.height / TAPE_WIDTH;
  const resolution = tileResolution(look.resolution() * size);
  const tile = look.tile(
    tapeKey(design.id),
    design.tileLength * resolution,
    TAPE_WIDTH * resolution,
  );
  if (tile) {
    fillWithTile(node, tile, size / resolution);
  }
}

/** Only right once the fonts are loaded. See TextFonts. */
export function dressText(node: Konva.Shape, item: TextItem, look: Look): void {
  node.setAttrs({
    item,
    opacity: look.opacity,
    shadowEnabled: item.style !== 'plain',
    ...itemShadow(look),
  });
}

const itemShadow = ({ shadowColor }: Look) => ({
  shadowColor,
  shadowOpacity: 0.3,
  shadowBlur: 6,
  shadowOffsetY: 2,
});

function fillWithTile(node: Konva.Shape, tile: HTMLCanvasElement, scale: number): void {
  node.setAttrs({
    // Konva types this as an image, but draws any canvas source.
    fillPatternImage: tile as CanvasImageSource as HTMLImageElement,
    fillPatternScale: { x: scale, y: scale },
    fillPriority: 'pattern',
  });
}

function paintRegion(
  context: Konva.Context,
  shape: Konva.Shape,
  region: MultiPolygon,
  image: CanvasImageSource | undefined,
  { bordered, outline }: { bordered: boolean; outline: Look['scrapOutline'] },
): void {
  const { width, height } = shape.size();
  if (bordered) {
    paintPaper(context, shape, region);
  }
  context.save();
  traceRegion(context, region, { width, height });
  context.clip('evenodd');
  if (image) {
    context.drawImage(image, 0, 0, width, height);
  } else {
    context.setAttr('fillStyle', LOADING_FILL);
    context.fillRect(0, 0, width, height);
  }
  context.restore();
  if (!outline) {
    return;
  }
  // A light line under dark dashes, so it shows on any picture.
  const pixel = 1 / shape.getAbsoluteScale().x;
  traceRegion(context, region, { width, height });
  context.setAttr('lineWidth', pixel);
  context.setAttr('strokeStyle', outline.light);
  context.stroke();
  context.setLineDash(SCRAP_DASH.map((length) => length * pixel));
  context.setAttr('strokeStyle', outline.dark);
  context.stroke();
}

/** White paper under the picture that sticks out all around it, with a soft shadow. */
function paintPaper(context: Konva.Context, shape: Konva.Shape, region: MultiPolygon): void {
  traceRegion(context, region, shape.size());
  context.setAttr('strokeStyle', PAPER);
  strokeBorder(context, shape);
  // Only the paper casts a shadow, not the picture on it.
  context.setAttr('shadowColor', 'transparent');
  // Shows through see-through parts of the picture.
  context.setAttr('fillStyle', PAPER);
  context.fill('evenodd');
}

/** Makes a region the current path, scaled from 0-1 to the size of the picture. */
function traceRegion(context: Konva.Context, region: MultiPolygon, { width, height }: Size): void {
  context.beginPath();
  for (const ring of region.flat()) {
    ring.forEach(([x, y], i) =>
      i === 0 ? context.moveTo(x * width, y * height) : context.lineTo(x * width, y * height),
    );
    context.closePath();
  }
}

/** Strokes the current path so that half of the line, the border, lies outside it. */
function strokeBorder(context: Konva.Context, shape: Konva.Shape): void {
  // Undoes the stretch while the picture is being resized, so the border keeps its width.
  context.setAttr('lineWidth', (2 * PAPER_BORDER) / shape.scaleX());
  context.setAttr('lineJoin', 'round');
  context.stroke();
}
