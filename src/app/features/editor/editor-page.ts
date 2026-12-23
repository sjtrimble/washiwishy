import { Component, input } from '@angular/core';

/** Placeholder. The canvas arrives in PLAN.md Step 2. */
@Component({
  selector: 'app-editor-page',
  template: `
    <h1>Board {{ id() }}</h1>
    <p>The editor will live here soon.</p>
  `,
  styles: `
    :host {
      display: grid;
      gap: var(--space-3);
      padding: var(--space-6) var(--space-5);
    }

    p {
      color: var(--color-ink-muted);
    }
  `,
})
export class EditorPage {
  /** Bound from the :id route parameter. */
  readonly id = input.required<string>();
}
