import { Component, computed, input } from '@angular/core';

import { patternUrl } from '../../../core/services/pattern-url';
import { TapeDesign } from '../../../core/services/tape-designs';
import { tornOutline } from '../../../core/services/torn-outline';

/** A decorative strip of washi tape. It fills its element, so the page sets the size. */
@Component({
  selector: 'app-tape-strip',
  templateUrl: './tape-strip.html',
  styleUrl: './tape-strip.scss',
  host: { 'aria-hidden': 'true' },
})
export class TapeStrip {
  readonly tape = input.required<TapeDesign>();
  /** Roughly width / height. Only used for the torn ends. */
  readonly ratio = input(3);

  protected readonly image = computed(() => `url("${patternUrl(this.tape())}")`);
  protected readonly outline = computed(() => {
    const size = { width: this.ratio() * 100, height: 100 };
    const points = tornOutline(size, this.tape().id).map(
      ({ x, y }) => `${(x / size.width) * 100}% ${(y / size.height) * 100}%`,
    );
    return `polygon(${points.join(', ')})`;
  });
}
