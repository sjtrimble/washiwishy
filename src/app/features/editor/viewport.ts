/** Pure math for looking at the board. Nothing here changes board coordinates. */

export interface Size {
  width: number;
  height: number;
}

export interface Point {
  x: number;
  y: number;
}

export interface Rect extends Point, Size {}

/** Screen position = board position * scale + (x, y). */
export interface View {
  scale: number;
  x: number;
  y: number;
}

/** Empty space kept around a fitted board, in screen pixels. */
export const FIT_MARGIN = 32;
/** Extra room below, so the zoom controls do not cover the board. */
export const FIT_MARGIN_BOTTOM = 80;
export const ZOOM_STEP = 1.25;
const MIN_SCALE = 0.1;
const MAX_SCALE = 4;
/** How much of the board always stays on screen when panning. */
const KEEP_VISIBLE = 64;
/** A mouse wheel jumps far in one notch, a trackpad pinch moves in tiny steps. This evens them out. */
const MAX_WHEEL_STEP = 30;
const WHEEL_LINE = 16;

export const clamp = (value: number, min: number, max: number) =>
  Math.min(Math.max(value, min), max);

/** Shows the whole board, centered in the space above the zoom controls. */
export function fitView(board: Size, viewport: Size): View {
  const roomX = Math.max(viewport.width - 2 * FIT_MARGIN, 1);
  const roomY = Math.max(viewport.height - FIT_MARGIN - FIT_MARGIN_BOTTOM, 1);
  const scale = Math.min(roomX / board.width, roomY / board.height, MAX_SCALE);
  return {
    scale,
    x: (viewport.width - board.width * scale) / 2,
    y: FIT_MARGIN + (roomY - board.height * scale) / 2,
  };
}

/** Zooms while one position in the viewport stays still. That is the middle, unless given. */
export function zoomView(
  view: View,
  factor: number,
  board: Size,
  viewport: Size,
  around: Point = { x: viewport.width / 2, y: viewport.height / 2 },
): View {
  // A fitted board can already be below the usual minimum in a very small window.
  const min = Math.min(MIN_SCALE, fitView(board, viewport).scale);
  const scale = clamp(view.scale * factor, min, MAX_SCALE);
  const ratio = scale / view.scale;
  return keepBoardVisible(
    {
      scale,
      x: around.x - (around.x - view.x) * ratio,
      y: around.y - (around.y - view.y) * ratio,
    },
    board,
    viewport,
  );
}

/** How much a turn of the wheel, or a trackpad pinch, zooms. */
export function wheelZoomFactor({
  deltaY,
  deltaMode,
}: Pick<WheelEvent, 'deltaY' | 'deltaMode'>): number {
  const pixels = deltaMode === 0 ? deltaY : deltaY * WHEEL_LINE;
  return 2 ** (-clamp(pixels, -MAX_WHEEL_STEP, MAX_WHEEL_STEP) / 100);
}

export function panView(view: View, dx: number, dy: number, board: Size, viewport: Size): View {
  return keepBoardVisible({ ...view, x: view.x + dx, y: view.y + dy }, board, viewport);
}

/** Keeps the same board point in the middle when the window changes size. */
export function resizeView(view: View, from: Size, to: Size, board: Size): View {
  return panView(view, (to.width - from.width) / 2, (to.height - from.height) / 2, board, to);
}

/** Turns a position inside the viewport into board coordinates. */
export function toBoardPoint(view: View, { x, y }: Point): Point {
  return { x: (x - view.x) / view.scale, y: (y - view.y) / view.scale };
}

/** The part of the board that is on screen, in viewport pixels. */
export function visibleBoard(view: View, board: Size, viewport: Size): Rect {
  const x = Math.max(view.x, 0);
  const y = Math.max(view.y, 0);
  return {
    x,
    y,
    width: Math.max(Math.min(view.x + board.width * view.scale, viewport.width) - x, 0),
    height: Math.max(Math.min(view.y + board.height * view.scale, viewport.height) - y, 0),
  };
}

function keepBoardVisible(view: View, board: Size, viewport: Size): View {
  const limit = (position: number, boardLength: number, viewportLength: number) => {
    const keep = Math.min(KEEP_VISIBLE, boardLength, viewportLength);
    return clamp(position, keep - boardLength, viewportLength - keep);
  };
  return {
    scale: view.scale,
    x: limit(view.x, board.width * view.scale, viewport.width),
    y: limit(view.y, board.height * view.scale, viewport.height),
  };
}
