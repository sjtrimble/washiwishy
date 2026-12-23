/** Polygons, each a list of rings, each a list of [x, y]. After the first ring, the rest are holes. */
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
  /** A white edge, like a magazine clipping. Only for cut pictures that are not scraps. */
  paperBorder: boolean;
}

export interface TapeItem extends BaseItem {
  kind: 'tape';
  /** A design in the tape registry. */
  tapeId: string;
}

export type TextStyle = 'plain' | 'note' | 'magazine';

export interface TextItem extends BaseItem {
  kind: 'text';
  text: string;
  style: TextStyle;
  /** A font in the registry, text-styles.ts. Only plain text shows it. */
  font: string;
  /** Of the letters in plain text, and of the paper in a note. Magazine cutouts mix their own. */
  color: string;
  /** Fills the box behind plain text. Left out when there is none. */
  backgroundColor?: string;
  /** Board units. The width decides where lines break, and the height follows from both. */
  fontSize: number;
  /** Picks the random look of a magazine cutout. */
  seed: number;
}

export type BoardItem = ImageItem | TapeItem | TextItem;
