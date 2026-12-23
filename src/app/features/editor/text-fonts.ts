import { Injectable, inject, signal } from '@angular/core';

import { Toaster } from '../../core/services/toaster';
import { TEXT_FONTS } from './text-styles';

export const FONTS_FAILED =
  "Some fonts couldn't be loaded, so words may look different. Refresh the page to try again.";

/** Loads the fonts for words, once and only when a board needs them. */
@Injectable({ providedIn: 'root' })
export class TextFonts {
  private readonly toaster = inject(Toaster);
  private readonly readyState = signal(false);
  private loading: Promise<void> | null = null;

  /** Words must not be measured or drawn before this is true. */
  readonly ready = this.readyState.asReadonly();

  load(): Promise<void> {
    this.loading ??= this.loadAll();
    return this.loading;
  }

  /** Never fails, because words in another font are better than none. */
  private async loadAll(): Promise<void> {
    const results = await Promise.allSettled(
      TEXT_FONTS.map(async ({ name, file, weight, weights }) => {
        const face = new FontFace(name, `url(/assets/fonts/${file})`, {
          weight: weights ?? `${weight}`,
        });
        document.fonts.add(await face.load());
      }),
    );
    if (results.some(({ status }) => status === 'rejected')) {
      this.toaster.show(FONTS_FAILED, 'error');
    }
    this.readyState.set(true);
  }
}
