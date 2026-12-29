import { seededRandom } from './seeded-random';

/** How far the torn ends cut into the strip, as a share of its width. */
const TEAR_DEPTH = 0.09;
/** Points along one torn end. */
const TEAR_POINTS = 11;

/**
 * The outline of a strip with torn ends, inside a box at (0, 0). The seed picks the tear, so a
 * strip keeps its shape however long it gets.
 */
export function tornOutline(
  { width, height }: { width: number; height: number },
  seed: string,
): { x: number; y: number }[] {
  const random = seededRandom(hash(seed));
  const depth = height * TEAR_DEPTH;
  const tear = () =>
    Array.from({ length: TEAR_POINTS }, (_, i) => {
      const inner = i > 0 && i < TEAR_POINTS - 1;
      return {
        inset: random(0, depth),
        y: (height * (i + (inner ? random(-0.35, 0.35) : 0))) / (TEAR_POINTS - 1),
      };
    });
  const right = tear().map(({ inset, y }) => ({ x: width - inset, y }));
  const left = tear().map(({ inset, y }) => ({ x: inset, y }));
  return [...right, ...left.reverse()];
}

function hash(text: string): number {
  let value = 0;
  for (let i = 0; i < text.length; i++) {
    value = (Math.imul(value, 31) + text.charCodeAt(i)) | 0;
  }
  return value;
}
