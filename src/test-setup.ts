/** Stand-ins for browser features jsdom lacks. Only what the board canvas needs. */

// Accepts every drawing call, draws nothing and reads back blank pixels.
const blankPixels = (_x: number, _y: number, width: number, height: number) => ({
  data: new Uint8ClampedArray(width * height * 4),
});
// Every character is half as wide as the font is high, at the size that words are measured in.
const measureText = (text: string) => ({
  width: text.length * 50,
  fontBoundingBoxAscent: 90,
  fontBoundingBoxDescent: 30,
});
const context = new Proxy(
  { getImageData: blankPixels, measureText } as Record<PropertyKey, unknown>,
  {
    get: (target, key) => (key in target ? target[key] : () => undefined),
  },
);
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

globalThis.FontFace ??= class {
  async load() {
    return this;
  }
} as unknown as typeof FontFace;
Object.defineProperty(document, 'fonts', { configurable: true, value: { add: () => undefined } });

Element.prototype.setPointerCapture ??= () => undefined;

// Real layout has a size. jsdom reports 0, which would leave no room for the board.
Object.defineProperties(HTMLElement.prototype, {
  clientWidth: { configurable: true, get: () => 1000 },
  clientHeight: { configurable: true, get: () => 864 },
});
