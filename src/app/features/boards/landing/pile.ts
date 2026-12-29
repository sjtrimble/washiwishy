/** Pure logic for the loose pictures in the hero. Distances are in screen pixels. */

export interface Point {
  x: number;
  y: number;
}

/** How far a picture was moved from where it started, and its place in the stack. */
export interface Moved extends Point {
  layer: number;
}

export type Pile = Readonly<Record<string, Moved>>;

/** Above every layer in the stylesheet. */
const FIRST_LAYER = 10;

/** Brings a picture to the front, where it is. */
export function pickUp(pile: Pile, id: string): Pile {
  const top = Math.max(FIRST_LAYER, ...Object.values(pile).map(({ layer }) => layer));
  const { x, y } = pile[id] ?? { x: 0, y: 0 };
  return { ...pile, [id]: { x, y, layer: top + 1 } };
}

/** Moves a picture that was picked up. */
export function moveTo(pile: Pile, id: string, { x, y }: Point): Pile {
  return { ...pile, [id]: { ...pile[id], x, y } };
}
