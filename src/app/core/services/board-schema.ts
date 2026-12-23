import { Board } from '../models/board';

/** Goes up whenever saved boards change shape. Add a migration from the old version with it. */
export const SCHEMA_VERSION = 2;

type SavedBoard = Record<string, unknown> & { schemaVersion: number };
type Migration = (board: SavedBoard) => Record<string, unknown>;

/** Each entry turns a board of that version into the next version. */
const MIGRATIONS: Readonly<Record<number, Migration>> = {
  // Version 2 added words. The new number keeps older versions of the app from opening them.
  1: (board) => board,
};

/** The board was saved by a newer version of the app, for example in another tab. */
export class NewerBoardError extends Error {}

/** Brings a saved board up to date, one version at a time. Never changes the saved value. */
export function migrateBoard(saved: unknown, migrations = MIGRATIONS, latest = SCHEMA_VERSION) {
  let board = saved as SavedBoard;
  if (board.schemaVersion > latest) {
    throw new NewerBoardError(`Board has schema version ${board.schemaVersion}`);
  }
  while (board.schemaVersion < latest) {
    const from = board.schemaVersion;
    const migrate = migrations[from];
    if (!migrate) {
      throw new Error(`No migration from schema version ${from}`);
    }
    board = { ...migrate(board), schemaVersion: from + 1 };
  }
  return board as unknown as Board;
}
