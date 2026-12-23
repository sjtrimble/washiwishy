import { NewerBoardError, SCHEMA_VERSION, migrateBoard } from './board-schema';
import { newBoard } from './new-board';

describe('migrateBoard', () => {
  it('leaves an up-to-date board alone', () => {
    const board = newBoard('Trip', 'square');
    expect(board.schemaVersion).toBe(SCHEMA_VERSION);
    expect(migrateBoard(board)).toBe(board);
  });

  it('opens boards from before words were added', () => {
    const { schemaVersion, ...board } = newBoard('Trip', 'square');
    expect(migrateBoard({ ...board, schemaVersion: 1 })).toEqual({ ...board, schemaVersion });
  });

  it('runs every migration in order, without changing the saved board', () => {
    const saved = { schemaVersion: 1, title: 'Trip' };
    const migrations = {
      1: ({ title }: Record<string, unknown>) => ({ name: title }),
      2: (board: Record<string, unknown>) => ({ ...board, name: `${board['name']}!` }),
    };
    expect(migrateBoard(saved, migrations, 3)).toEqual({ schemaVersion: 3, name: 'Trip!' });
    expect(saved).toEqual({ schemaVersion: 1, title: 'Trip' });
  });

  it('refuses boards it does not understand', () => {
    const newer = { schemaVersion: SCHEMA_VERSION + 1 };
    expect(() => migrateBoard(newer)).toThrow(NewerBoardError);
    expect(() => migrateBoard({ schemaVersion: 1 }, {}, 2)).toThrow('No migration');
  });
});
