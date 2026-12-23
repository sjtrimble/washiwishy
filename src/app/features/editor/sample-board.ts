import { Board } from '../../core/models/board';

/** The only board until PLAN.md Step 9 adds creating and saving boards. */
export const SAMPLE_BOARD: Board = {
  id: 'sample',
  schemaVersion: 1,
  name: 'Sample board',
  preset: 'landscape',
  width: 1600,
  height: 1200,
  background: { kind: 'pattern', patternId: 'cork' },
  items: [],
  createdAt: '2026-12-23T00:00:00.000Z',
  updatedAt: '2026-12-23T00:00:00.000Z',
};
