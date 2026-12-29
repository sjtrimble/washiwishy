import { patternUrl } from '../../core/services/pattern-url';

/** Browsers may ignore cursors larger than this. */
const SIZE = 32;
/** The loose end of the tape, where a strip starts. */
const TIP = { x: 3, y: 29 };

/** A CSS cursor image of a tape roll in the given color, without the fallback CSS requires. */
export function tapeCursor(color: string): string {
  const shapes =
    `<path d="M8.6 9L1.5 27.5l2 .3 1 2 2-.2L18 23z"/>` + `<circle cx="19" cy="13" r="11"/>`;
  const svg =
    `<svg xmlns="http://www.w3.org/2000/svg" width="${SIZE}" height="${SIZE}" ` +
    `viewBox="0 0 ${SIZE} ${SIZE}" stroke-linejoin="round">` +
    // A white edge around a dark one, so it shows on any board and with any tape.
    `<g fill="#fff" stroke="#fff" stroke-width="3.5">${shapes}</g>` +
    `<g fill="${color}" stroke="#3a332c" stroke-width="1.5">${shapes}</g>` +
    `<circle cx="19" cy="13" r="8" fill="none" stroke="#3a332c" stroke-opacity="0.25"/>` +
    `<circle cx="19" cy="13" r="5" fill="#fffdf9" stroke="#c9a374" stroke-width="2.5"/>` +
    `<circle cx="19" cy="13" r="6.2" fill="none" stroke="#3a332c"/></svg>`;
  return `url("${patternUrl({ svg })}") ${TIP.x} ${TIP.y}`;
}
