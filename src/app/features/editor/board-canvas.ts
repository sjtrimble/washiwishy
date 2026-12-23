import { DestroyRef, Injectable, Injector, effect, inject, signal } from '@angular/core';
import Konva from 'konva';

import { BACKGROUND_PATTERNS, findPattern, patternUrl, tileResolution } from './backgrounds';
import { EditorStore } from './editor-store';

/**
 * The only file that may import Konva (enforced by ESLint). It draws what EditorStore says and
 * never holds board state of its own. Provided by EditorPage, so it is destroyed with the page.
 */
@Injectable()
export class BoardCanvas {
  private readonly store = inject(EditorStore);
  private readonly injector = inject(Injector);
  private readonly destroyRef = inject(DestroyRef);

  private readonly tileImages = signal<ReadonlyMap<string, HTMLImageElement>>(new Map());
  private readonly tiles = new Map<string, HTMLCanvasElement>();

  /** Call once, with an empty element. Everything is removed when the page is left. */
  mount(container: HTMLDivElement): void {
    const stage = new Konva.Stage({ container });
    const layer = new Konva.Layer({ listening: false });
    const background = new Konva.Rect({
      shadowColor: getComputedStyle(container).getPropertyValue('--color-ink').trim() || 'black',
      shadowOpacity: 0.25,
      shadowBlur: 24,
      shadowOffsetY: 6,
    });
    layer.add(background);
    stage.add(layer);
    this.loadTileImages();

    const viewEffect = effect(
      () => {
        const { scale, x, y } = this.store.view();
        stage.size(this.store.viewport());
        stage.scale({ x: scale, y: scale });
        stage.position({ x, y });
      },
      { injector: this.injector },
    );
    const backgroundEffect = effect(() => this.drawBackground(background), {
      injector: this.injector,
    });

    this.destroyRef.onDestroy(() => {
      viewEffect.destroy();
      backgroundEffect.destroy();
      stage.destroy();
      this.tiles.clear();
    });
  }

  private drawBackground(rect: Konva.Rect): void {
    const { width, height, background } = this.store.board();
    rect.size({ width, height });

    if (background.kind === 'color') {
      rect.setAttrs({ fill: background.value, fillPriority: 'color' });
      return;
    }

    const pattern = findPattern(background.patternId);
    const image = this.tileImages().get(background.patternId);
    rect.setAttrs({ fill: pattern?.baseColor ?? 'white', fillPriority: 'color' });
    if (!pattern || !image) {
      return;
    }
    const resolution = tileResolution(this.store.view().scale * window.devicePixelRatio);
    const tile = this.tile(pattern.id, image, pattern.tileSize * resolution);
    rect.setAttrs({
      // Konva types this as an image, but draws any canvas source.
      fillPatternImage: tile as CanvasImageSource as HTMLImageElement,
      fillPatternScale: { x: 1 / resolution, y: 1 / resolution },
      fillPriority: 'pattern',
    });
  }

  /** The tile drawn at a whole number of pixels, so no edge is blurred into a visible seam. */
  private tile(id: string, image: HTMLImageElement, pixels: number): HTMLCanvasElement {
    const key = `${id}@${pixels}`;
    let canvas = this.tiles.get(key);
    if (!canvas) {
      canvas = document.createElement('canvas');
      canvas.width = pixels;
      canvas.height = pixels;
      canvas.getContext('2d')?.drawImage(image, 0, 0, pixels, pixels);
      this.tiles.set(key, canvas);
    }
    return canvas;
  }

  /** Loads every tile up front, so switching backgrounds is instant. */
  private loadTileImages(): void {
    for (const pattern of BACKGROUND_PATTERNS) {
      const image = new Image();
      image.onload = () =>
        this.tileImages.update((images) => new Map(images).set(pattern.id, image));
      image.src = patternUrl(pattern);
    }
  }
}
