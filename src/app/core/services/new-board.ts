import { Board, BoardPreset } from '../models/board';
import { SCHEMA_VERSION } from './board-schema';
import { newId } from './new-id';

export interface PresetShape {
  preset: BoardPreset;
  label: string;
  /** Board units. 100 for each inch of the smaller print. */
  width: number;
  height: number;
}

/** The default comes first. The ratios match the print sizes, so finished boards never get cropped. */
export const PRESET_SHAPES: readonly PresetShape[] = [
  { preset: 'landscape', label: 'Landscape', width: 1600, height: 1200 },
  { preset: 'portrait', label: 'Portrait', width: 1200, height: 1600 },
  { preset: 'square', label: 'Square', width: 1200, height: 1200 },
];

export function newBoard(name: string, preset: BoardPreset): Board {
  const { width, height } = PRESET_SHAPES.find((shape) => shape.preset === preset)!;
  const now = new Date().toISOString();
  return {
    id: newId(),
    schemaVersion: SCHEMA_VERSION,
    name,
    preset,
    width,
    height,
    background: { kind: 'pattern', patternId: 'cork' },
    items: [],
    createdAt: now,
    updatedAt: now,
  };
}
