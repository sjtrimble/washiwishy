import { Component } from '@angular/core';

/** Placeholder. The real boards page arrives in PLAN.md Step 9. */
@Component({
  selector: 'app-boards-page',
  template: `
    <h1>Your boards</h1>
    <p>Boards will live here soon.</p>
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
export class BoardsPage {}
