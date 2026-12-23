/** Undo and redo as plain data. Each step is a whole earlier or later value. */

export const MAX_STEPS = 100;

/**
 * Identifies one continuous action that reports many changes, such as holding an arrow key.
 * Changes in a row with the same gesture become one step.
 */
export type Gesture = symbol;

export interface History<T> {
  /** Oldest first. */
  past: readonly T[];
  present: T;
  /** Next to redo first. */
  future: readonly T[];
  /** The gesture that made the present, while it can still go on. */
  gesture: Gesture | null;
}

export function startHistory<T>(present: T): History<T> {
  return { past: [], present, future: [], gesture: null };
}

export function record<T>(
  history: History<T>,
  present: T,
  gesture: Gesture | null = null,
): History<T> {
  if (gesture !== null && gesture === history.gesture) {
    return { ...history, present };
  }
  const past = [...history.past, history.present].slice(-MAX_STEPS);
  return { past, present, future: [], gesture };
}

export function undo<T>(history: History<T>): History<T> {
  const { past, present, future } = history;
  if (past.length === 0) {
    return history;
  }
  return {
    past: past.slice(0, -1),
    present: past[past.length - 1],
    future: [present, ...future],
    gesture: null,
  };
}

export function redo<T>(history: History<T>): History<T> {
  const { past, present, future } = history;
  if (future.length === 0) {
    return history;
  }
  return {
    past: [...past, present],
    present: future[0],
    future: future.slice(1),
    gesture: null,
  };
}
