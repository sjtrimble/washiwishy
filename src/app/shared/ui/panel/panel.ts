import { Component, input } from '@angular/core';

let nextId = 0;

/** Titled paper surface. Put header controls in an element with the panelActions attribute. */
@Component({
  selector: 'app-panel',
  templateUrl: './panel.html',
  styleUrl: './panel.scss',
})
export class Panel {
  readonly heading = input.required<string>();
  protected readonly headingId = `panel-heading-${nextId++}`;
}
