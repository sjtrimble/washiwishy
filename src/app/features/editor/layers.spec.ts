import { BoardItem } from '../../core/models/board';
import {
  bringForward,
  bringToFront,
  canReorder,
  reorder,
  sendBackward,
  sendToBack,
} from './layers';

const items = [...'abcde'].map((id) => ({ id }) as BoardItem);
const order = (list: readonly BoardItem[]) => list.map((item) => item.id).join('');

describe('layers', () => {
  it('moves one item', () => {
    expect(order(bringForward(items, ['b']))).toBe('acbde');
    expect(order(sendBackward(items, ['d']))).toBe('abdce');
    expect(order(bringToFront(items, ['b']))).toBe('acdeb');
    expect(order(sendToBack(items, ['d']))).toBe('dabce');
  });

  it('keeps the order of several items, whatever order they were selected in', () => {
    expect(order(bringForward(items, ['c', 'a']))).toBe('badce');
    expect(order(bringForward(items, ['c', 'b']))).toBe('adbce');
    expect(order(sendBackward(items, ['e', 'c']))).toBe('acbed');
    expect(order(sendBackward(items, ['d', 'c']))).toBe('acdbe');
    expect(order(bringToFront(items, ['d', 'a']))).toBe('bcead');
    expect(order(sendToBack(items, ['e', 'b']))).toBe('beacd');
  });

  it('stops at the ends without swapping the moved items', () => {
    expect(order(bringForward(items, ['d', 'e']))).toBe('abcde');
    expect(order(bringForward(items, ['c', 'e']))).toBe('abdce');
    expect(order(sendBackward(items, ['a', 'b']))).toBe('abcde');
    expect(order(sendBackward(items, ['a', 'c']))).toBe('acbde');
  });

  it('leaves the original list and the items themselves alone', () => {
    const moved = reorder(items, ['a'], 'front');
    expect(order(items)).toBe('abcde');
    expect(moved.at(-1)).toBe(items[0]);
  });

  it('knows when a move would change nothing', () => {
    expect(canReorder(items, ['e'], 'forward')).toBe(false);
    expect(canReorder(items, ['e'], 'front')).toBe(false);
    expect(canReorder(items, ['e'], 'backward')).toBe(true);
    expect(canReorder(items, ['a', 'b'], 'back')).toBe(false);
    expect(canReorder(items, [], 'front')).toBe(false);
  });
});
