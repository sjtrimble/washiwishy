import {
  View,
  fitView,
  panView,
  resizeView,
  toBoardPoint,
  visibleBoard,
  wheelZoomFactor,
  zoomView,
} from './viewport';

const board = { width: 1200, height: 1600 };
const viewport = { width: 1000, height: 912 };

const boardPointAt = (view: View, x: number, y: number) => ({
  x: (x - view.x) / view.scale,
  y: (y - view.y) / view.scale,
});

describe('viewport', () => {
  it('fits the whole board in the middle', () => {
    expect(fitView(board, viewport)).toEqual({ scale: 0.5, x: 200, y: 32 });
  });

  it('still gives a usable view when there is no room', () => {
    expect(fitView(board, { width: 0, height: 0 }).scale).toBeGreaterThan(0);
  });

  it('keeps the middle of the viewport still while zooming', () => {
    const before = fitView(board, viewport);
    const after = zoomView(before, 1.25, board, viewport);
    expect(after.scale).toBeCloseTo(0.625);
    const was = boardPointAt(before, 500, 456);
    const is = boardPointAt(after, 500, 456);
    expect(is.x).toBeCloseTo(was.x);
    expect(is.y).toBeCloseTo(was.y);
  });

  it('keeps the point under the pointer still while zooming', () => {
    const before = fitView(board, viewport);
    const after = zoomView(before, 1.25, board, viewport, { x: 300, y: 200 });
    const was = boardPointAt(before, 300, 200);
    const is = boardPointAt(after, 300, 200);
    expect(is.x).toBeCloseTo(was.x);
    expect(is.y).toBeCloseTo(was.y);
  });

  it('zooms in when scrolling up, without jumping for a whole notch', () => {
    const factor = (deltaY: number, deltaMode = 0) => wheelZoomFactor({ deltaY, deltaMode });
    expect(factor(-5)).toBeGreaterThan(1);
    expect(factor(5)).toBeLessThan(1);
    expect(factor(-5) * factor(5)).toBeCloseTo(1);
    expect(factor(-1000)).toBeLessThan(1.25);
    expect(factor(-1, 1)).toBeGreaterThan(factor(-1));
  });

  it('limits zoom in both directions', () => {
    const view = fitView(board, viewport);
    expect(zoomView(view, 1000, board, viewport).scale).toBe(4);
    expect(zoomView(view, 0.0001, board, viewport).scale).toBe(0.1);
  });

  it('never zooms in when asked to zoom out of a tiny window', () => {
    const tiny = { width: 100, height: 100 };
    const view = fitView(board, tiny);
    expect(zoomView(view, 0.8, board, tiny).scale).toBeLessThanOrEqual(view.scale);
  });

  it('pans, but never loses the board', () => {
    const view = fitView(board, viewport);
    expect(panView(view, 10, -20, board, viewport)).toEqual({ scale: 0.5, x: 210, y: 12 });
    expect(panView(view, 9999, 9999, board, viewport)).toEqual({ scale: 0.5, x: 936, y: 848 });
    expect(panView(view, -9999, -9999, board, viewport)).toEqual({
      scale: 0.5,
      x: -536,
      y: -736,
    });
  });

  it('keeps the same board point in the middle when the window resizes', () => {
    const view = { scale: 1, x: -100, y: -300 };
    const to = { width: 700, height: 500 };
    const resized = resizeView(view, viewport, to, board);
    expect(resized.scale).toBe(1);
    expect(boardPointAt(resized, 350, 250)).toEqual(boardPointAt(view, 500, 456));
  });

  it('finds the board point under a position', () => {
    expect(toBoardPoint({ scale: 0.5, x: 200, y: 32 }, { x: 300, y: 82 })).toEqual({
      x: 200,
      y: 100,
    });
  });

  it('finds the part of the board that is on screen', () => {
    expect(visibleBoard({ scale: 0.5, x: 200, y: 32 }, board, viewport)).toEqual({
      x: 200,
      y: 32,
      width: 600,
      height: 800,
    });
    expect(visibleBoard({ scale: 1, x: -400, y: 500 }, board, viewport)).toEqual({
      x: 0,
      y: 500,
      width: 800,
      height: 412,
    });
  });
});
