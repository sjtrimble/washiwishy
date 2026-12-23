/** Same shape polygon-clipping uses: polygons, each a list of rings, each a list of [x, y]. */
export type MultiPolygon = [number, number][][][];

export type BoardPreset = 'portrait' | 'landscape' | 'square';

export interface Board {
  id: string;
  schemaVersion: number;
  name: string;
  preset: BoardPreset;
  /** Logical board units, not screen pixels. */
  width: number;
  height: number;
  background: Background;
  /** Array order is the layer order. The last item is in front. */
  items: BoardItem[];
  createdAt: string;
  updatedAt: string;
}

export type Background = { kind: 'color'; value: string } | { kind: 'pattern'; patternId: string };

export interface BaseItem {
  id: string;
  /** The corner that is top left before rotating. The item turns around this point. */
  x: number;
  y: number;
  width: number;
  height: number;
  /** Degrees, clockwise. */
  rotation: number;
}

export interface ImageItem extends BaseItem {
  kind: 'image';
  assetId: string;
  /** Visible part in 0-1 image coordinates. null means the whole image. */
  region: MultiPolygon | null;
  isScrap: boolean;
}

export type TapeId = 'violet-squiggle' | 'gray-check' | 'pink-floral' | 'black' | 'blue-clouds';

export interface TapeItem extends BaseItem {
  kind: 'tape';
  tapeId: TapeId;
}

export type BoardItem = ImageItem | TapeItem;
