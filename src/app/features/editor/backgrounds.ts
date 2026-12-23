/** Board backgrounds. These colors are board content, not interface colors, so they are not tokens. */

export interface BackgroundColor {
  name: string;
  value: string;
}

export interface BackgroundPattern {
  id: string;
  name: string;
  /** Shown until the tile image is ready. */
  baseColor: string;
  /** Side of the square tile, in board units. */
  tileSize: number;
  /** A complete SVG document whose opposite edges match. */
  svg: string;
}

export const BACKGROUND_COLORS: readonly BackgroundColor[] = [
  { name: 'White', value: '#ffffff' },
  { name: 'Cream', value: '#fbf3e0' },
  { name: 'Blush', value: '#f8d9dc' },
  { name: 'Butter', value: '#fbe9a9' },
  { name: 'Sage', value: '#cddfc6' },
  { name: 'Sky', value: '#cbe2f3' },
  { name: 'Lilac', value: '#ddd2f2' },
  { name: 'Charcoal', value: '#3b3a40' },
];

/** Repeatable random numbers, so a pattern looks the same every time. */
export function seededRandom(seed: number): (min: number, max: number) => number {
  let state = seed;
  return (min, max) => {
    state = (state + 0x6d2b79f5) | 0;
    let t = Math.imul(state ^ (state >>> 15), 1 | state);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return min + (((t ^ (t >>> 14)) >>> 0) / 2 ** 32) * (max - min);
  };
}

/**
 * Draws a shape at (x, y), and again on the opposite side wherever it crosses a tile edge.
 * That is what makes the tiles seamless. `reach` is the farthest the shape extends from (x, y).
 */
export function wrapped(
  x: number,
  y: number,
  reach: number,
  tileSize: number,
  draw: (x: number, y: number) => string,
): string {
  const copies = (position: number) =>
    [position - tileSize, position, position + tileSize].filter(
      (p) => p + reach > 0 && p - reach < tileSize,
    );
  return copies(x)
    .flatMap((cx) => copies(y).map((cy) => draw(cx, cy)))
    .join('');
}

const round = (value: number) => Number(value.toFixed(2));

function tile(size: number, baseColor: string, content: string): string {
  return (
    `<svg xmlns="http://www.w3.org/2000/svg" width="${size}" height="${size}" ` +
    `viewBox="0 0 ${size} ${size}">` +
    `<rect width="${size}" height="${size}" fill="${baseColor}"/>${content}</svg>`
  );
}

function pick<T>(options: readonly T[], random: (min: number, max: number) => number): T {
  return options[Math.floor(random(0, options.length))];
}

function cork(size: number, baseColor: string): string {
  const random = seededRandom(11);
  let content = '';
  const grains = (count: number, minR: number, maxR: number, colors: string[]) => {
    for (let i = 0; i < count; i++) {
      const color = pick(colors, random);
      const corners = Array.from({ length: 6 }, (_, corner) => {
        const angle = ((corner + random(-0.3, 0.3)) / 6) * Math.PI * 2;
        const radius = random(minR, maxR);
        return [Math.cos(angle) * radius, Math.sin(angle) * radius * 0.8];
      });
      content += wrapped(random(0, size), random(0, size), maxR, size, (x, y) => {
        const points = corners.map(([cx, cy]) => `${round(x + cx)},${round(y + cy)}`).join(' ');
        return `<polygon points="${points}" fill="${color}"/>`;
      });
    }
  };
  grains(680, 5, 12, ['#d9ae7c', '#cb9a66', '#d2a470', '#dfb789']);
  grains(1040, 1.5, 4, ['#bd8a55', '#e4c096', '#c79460']);
  grains(320, 1, 2.8, ['#8f6237', '#a27345']);
  return tile(size, baseColor, content);
}

function linen(size: number, baseColor: string): string {
  const random = seededRandom(23);
  const spacing = 4;
  let content = '';
  const thread = (path: string, width: number, color: string, opacity: number) =>
    `<path d="${path}" stroke="${color}" stroke-width="${round(width)}" ` +
    `stroke-opacity="${round(opacity)}" fill="none"/>`;
  // Full-length threads run straight through the tile, so both ends always meet.
  for (let at = spacing / 2; at < size; at += spacing) {
    content += thread(`M0 ${at}H${size}`, random(1.1, 1.9), '#b9a88a', random(0.25, 0.42));
    content += thread(`M${at} 0V${size}`, random(1.1, 1.9), '#fffaf0', random(0.4, 0.6));
  }
  // Short thicker slubs, as in real linen.
  for (let i = 0; i < 150; i++) {
    const half = random(8, 26);
    const horizontal = random(0, 1) < 0.5;
    const line = spacing / 2 + spacing * Math.floor(random(0, size / spacing));
    const along = random(0, size);
    const width = random(1.4, 2.2);
    const color = pick(['#a99776', '#fffaf0'], random);
    const [startX, startY] = horizontal ? [along, line] : [line, along];
    content += wrapped(startX, startY, half + width, size, (x, y) =>
      thread(
        horizontal
          ? `M${round(x - half)} ${round(y)}H${round(x + half)}`
          : `M${round(x)} ${round(y - half)}V${round(y + half)}`,
        width,
        color,
        0.22,
      ),
    );
  }
  return tile(size, baseColor, content);
}

function dotGrid(size: number, baseColor: string): string {
  return tile(
    size,
    baseColor,
    `<circle cx="${size / 2}" cy="${size / 2}" r="2.5" fill="#b9b0a2"/>`,
  );
}

function kraft(size: number, baseColor: string): string {
  const random = seededRandom(37);
  let content = '';
  for (let i = 0; i < 1680; i++) {
    const length = random(4, 20);
    const angle = random(0, Math.PI * 2);
    const dx = Math.cos(angle) * length;
    const dy = Math.sin(angle) * length;
    const bendX = dx / 2 + random(-3, 3);
    const bendY = dy / 2 + random(-3, 3);
    const color = pick(['#a47c4e', '#e3c69d', '#b88f60', '#8d6a42'], random);
    const width = round(random(0.4, 1.1));
    const opacity = round(random(0.2, 0.55));
    content += wrapped(
      random(0, size),
      random(0, size),
      length + 5,
      size,
      (x, y) =>
        `<path d="M${round(x)} ${round(y)}Q${round(x + bendX)} ${round(y + bendY)} ` +
        `${round(x + dx)} ${round(y + dy)}" stroke="${color}" stroke-width="${width}" ` +
        `stroke-opacity="${opacity}" stroke-linecap="round" fill="none"/>`,
    );
  }
  return tile(size, baseColor, content);
}

function pattern(
  id: string,
  name: string,
  tileSize: number,
  baseColor: string,
  draw: (size: number, baseColor: string) => string,
): BackgroundPattern {
  return { id, name, tileSize, baseColor, svg: draw(tileSize, baseColor) };
}

export const BACKGROUND_PATTERNS: readonly BackgroundPattern[] = [
  pattern('cork', 'Cork', 480, '#d0a06c', cork),
  pattern('linen', 'Linen', 480, '#e6dcc8', linen),
  pattern('dot-grid', 'Dot grid', 40, '#fffdf8', dotGrid),
  pattern('kraft', 'Kraft paper', 480, '#c9a374', kraft),
];

export function findPattern(id: string): BackgroundPattern | undefined {
  return BACKGROUND_PATTERNS.find((candidate) => candidate.id === id);
}

export function patternUrl({ svg }: { svg: string }): string {
  return `data:image/svg+xml,${encodeURIComponent(svg)}`;
}

/**
 * Tile pixels to render per board unit. Steps in powers of two, so tiles stay sharp when zoomed
 * and are not redrawn for every small zoom change. The lower limit keeps tile sides whole pixels.
 */
export function tileResolution(pixelsPerUnit: number): number {
  return Math.min(Math.max(2 ** Math.ceil(Math.log2(pixelsPerUnit)), 0.25), 4);
}
