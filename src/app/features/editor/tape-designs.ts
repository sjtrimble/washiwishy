/**
 * Every washi tape design. To add one, add an entry to TAPE_DESIGNS.
 * These colors are board content, not interface colors, so they are not tokens.
 */

/** Width of new tape, in board units. Also the height of every design. */
export const TAPE_WIDTH = 56;

export interface TapeDesign {
  /** Saved with boards, so never change it. */
  id: string;
  name: string;
  /** Shown until the pattern is ready. */
  baseColor: string;
  opacity: number;
  /** Length of one repeat along the tape, in board units. */
  tileLength: number;
  /** A complete SVG document, tileLength by TAPE_WIDTH, whose left and right edges match. */
  svg: string;
}

/**
 * `art` is SVG for one repeat. It is drawn again one repeat to each side, so whatever crosses the
 * left or right edge continues on the other. It may not reach further than one repeat.
 * Use a multiple of 4 for `tileLength`, which keeps small renderings at whole pixels.
 */
function design(
  id: string,
  name: string,
  tileLength: number,
  baseColor: string,
  art: string,
  opacity = 0.88,
): TapeDesign {
  const copies = [-tileLength, 0, tileLength]
    .map((x) => `<g transform="translate(${x} 0)">${art}</g>`)
    .join('');
  const svg =
    `<svg xmlns="http://www.w3.org/2000/svg" width="${tileLength}" height="${TAPE_WIDTH}" ` +
    `viewBox="0 0 ${tileLength} ${TAPE_WIDTH}">` +
    `<rect width="${tileLength}" height="${TAPE_WIDTH}" fill="${baseColor}"/>${copies}</svg>`;
  return { id, name, tileLength, baseColor, opacity, svg };
}

const squiggles =
  `<g fill="none" stroke="#fff" stroke-width="3" stroke-linecap="round" stroke-linejoin="round">` +
  `<path d="M8 17c4-9 8-10 11-3s7 8 11 0 8-9 12-1 7 7 11-1"/>` +
  `<path d="M74 12c5-7 9-6 11 1s6 9 11 2 9-8 12 0 8 6 10 1"/>` +
  `<path d="M36 42c3-8 8-9 11-2s8 8 12 1 7-10 12-2 8 8 12 0"/>` +
  `<path d="M104 40c4-8 9-8 12-1s6 9 11 1 8-8 11-1 8 7 12-1"/>` +
  `<path d="M138 15c3-6 7-7 10-1s6 6 9 1"/>` +
  `<path d="M3 44c4-6 7-6 9-1s5 6 8 1"/>` +
  `</g>`;

/** A grid of thin lines. They are see-through, so they are darker where they cross. */
const checks =
  `<g stroke="#8b8a91" stroke-width="1.5" stroke-opacity="0.6">` +
  `<path d="M0 7h28M0 21h28M0 35h28M0 49h28"/><path d="M7 0v56M21 0v56"/></g>`;

function flower(x: number, y: number, size: number, turn: number, petal: string): string {
  const petals = [0, 72, 144, 216, 288]
    .map((angle) => `<ellipse cy="-4.6" rx="3.1" ry="4.2" transform="rotate(${angle})"/>`)
    .join('');
  return (
    `<g transform="translate(${x} ${y}) rotate(${turn}) scale(${size})">` +
    `<g fill="${petal}">${petals}</g><circle r="2.3" fill="#f0bd55"/></g>`
  );
}

function sprig(x: number, y: number, turn: number): string {
  return (
    `<g transform="translate(${x} ${y}) rotate(${turn})" fill="#93b48b">` +
    `<path d="M-7 0Q0-2 7 0" fill="none" stroke="#93b48b" stroke-width="1.1"/>` +
    `<ellipse cx="-2" cy="-3" rx="1.5" ry="3" transform="rotate(35 -2 -3)"/>` +
    `<ellipse cx="3" cy="2.2" rx="1.5" ry="3" transform="rotate(35 3 2.2)"/></g>`
  );
}

const flowers =
  flower(20, 17, 1.15, 10, '#ffffff') +
  flower(58, 38, 1.25, 40, '#e88fa6') +
  flower(94, 15, 0.95, 25, '#e88fa6') +
  flower(122, 40, 1.15, 0, '#ffffff') +
  flower(156, 20, 1.05, 55, '#e88fa6') +
  flower(22, 45, 0.7, 30, '#e88fa6') +
  flower(88, 45, 0.7, 15, '#ffffff') +
  flower(57, 11, 0.7, 60, '#ffffff') +
  sprig(38, 27, -35) +
  sprig(76, 25, 30) +
  sprig(106, 28, -50) +
  sprig(140, 27, 25) +
  sprig(158, 44, -15) +
  sprig(2, 31, 50);

function cloud(x: number, y: number, size: number): string {
  const puffs =
    `<circle cx="-13" cy="0" r="6"/><circle cx="-5" cy="-5" r="8"/>` +
    `<circle cx="6" cy="-3" r="7"/><circle cx="14" cy="1" r="5"/>` +
    `<rect x="-19" y="-2" width="38" height="8" rx="4"/>`;
  return (
    `<g transform="translate(${x} ${y}) scale(${size})">` +
    `<g fill="#9ccbea" transform="translate(0 1.8)">${puffs}</g><g fill="#fff">${puffs}</g></g>`
  );
}

const clouds =
  cloud(30, 21, 1.05) +
  cloud(82, 40, 0.95) +
  cloud(124, 18, 0.8) +
  cloud(168, 38, 1.1) +
  cloud(78, 12, 0.5) +
  cloud(126, 46, 0.5) +
  cloud(26, 46, 0.5);

export const TAPE_DESIGNS: readonly TapeDesign[] = [
  design('violet-squiggle', 'Violet squiggle', 160, '#8d6fd1', squiggles),
  design('gray-check', 'Gray check', 28, '#ffffff', checks),
  design('pink-floral', 'Pink floral', 172, '#fadbe2', flowers),
  design('black', 'Black', 56, '#201e23', '', 1),
  design('blue-clouds', 'Blue clouds', 196, '#bcdff5', clouds),
];

export function findTape(id: string): TapeDesign | undefined {
  return TAPE_DESIGNS.find((candidate) => candidate.id === id);
}
