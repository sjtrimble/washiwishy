import { MAX_STEPS, record, redo, startHistory, undo } from './history';

describe('history', () => {
  const abc = record(record(startHistory('a'), 'b'), 'c');

  it('undoes and redoes in order', () => {
    const b = undo(abc);
    const a = undo(b);
    expect([b.present, a.present]).toEqual(['b', 'a']);
    expect(redo(a).present).toBe('b');
    expect(redo(redo(a)).present).toBe('c');
  });

  it('stays put at either end', () => {
    const start = startHistory('a');
    expect(undo(start)).toBe(start);
    expect(redo(abc)).toBe(abc);
  });

  it('drops the redo steps after a new change', () => {
    const changed = record(undo(abc), 'd');
    expect(changed.future).toEqual([]);
    expect(undo(changed).present).toBe('b');
  });

  it('keeps only the latest steps', () => {
    let history = startHistory(0);
    for (let i = 1; i <= MAX_STEPS + 5; i++) {
      history = record(history, i);
    }
    expect(history.past).toHaveLength(MAX_STEPS);
    expect(history.past[0]).toBe(5);
  });

  it('joins changes in a row from one gesture', () => {
    const gesture = Symbol();
    const joined = record(record(startHistory('a'), 'b', gesture), 'c', gesture);
    expect(joined.present).toBe('c');
    expect(undo(joined).present).toBe('a');
  });

  it('starts a new step when something came between, or the gesture is another one', () => {
    const gesture = Symbol();
    const first = record(startHistory('a'), 'b', gesture);
    expect(undo(record(first, 'c', Symbol())).present).toBe('b');
    expect(undo(record(record(first, 'c'), 'd', gesture)).present).toBe('c');
    expect(undo(record(redo(undo(first)), 'c', gesture)).present).toBe('b');
  });
});
