import { moveTo, pickUp } from './pile';

describe('pile', () => {
  it('brings the picture picked up last to the front', () => {
    const pile = pickUp(pickUp({}, 'dog'), 'house');
    expect(pile['house'].layer).toBeGreaterThan(pile['dog'].layer);
    const again = pickUp(pile, 'dog');
    expect(again['dog'].layer).toBeGreaterThan(again['house'].layer);
  });

  it('keeps a picture where it was left when it is picked up again', () => {
    const moved = moveTo(pickUp({}, 'dog'), 'dog', { x: 40, y: -10 });
    expect(pickUp(moved, 'dog')['dog']).toMatchObject({ x: 40, y: -10 });
  });

  it('leaves the other pictures alone', () => {
    const before = pickUp(pickUp({}, 'dog'), 'house');
    expect(moveTo(before, 'dog', { x: 5, y: 5 })['house']).toEqual(before['house']);
  });
});
