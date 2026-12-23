/** Stand-ins for browser features jsdom lacks. Only what the board canvas needs. */

// Accepts every drawing call, draws nothing and reads back blank pixels.
const blankPixels = (_x: number, _y: number, width: number, height: number) => ({
  data: new Uint8ClampedArray(width * height * 4),
});
const context = new Proxy({ getImageData: blankPixels } as Record<PropertyKey, unknown>, {
  get: (target, key) => (key in target ? target[key] : () => undefined),
});
HTMLCanvasElement.prototype.getContext = (() =>
  context) as unknown as typeof HTMLCanvasElement.prototype.getContext;

globalThis.ResizeObserver ??= class {
  observe(): void {
    // Tests have no layout, so sizes never change.
  }
  unobserve(): void {
    // As above.
  }
  disconnect(): void {
    // As above.
  }
};

Element.prototype.setPointerCapture ??= () => undefined;

// Real layout has a size. jsdom reports 0, which would leave no room for the board.
Object.defineProperties(HTMLElement.prototype, {
  clientWidth: { configurable: true, get: () => 1000 },
  clientHeight: { configurable: true, get: () => 864 },
});
