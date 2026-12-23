import { Component } from '@angular/core';
import { RouterLink } from '@angular/router';

@Component({
  selector: 'app-not-found-page',
  imports: [RouterLink],
  template: `
    <h1>This page came unstuck</h1>
    <p>We couldn't find what you were looking for.</p>
    <a routerLink="/boards">Go to your boards</a>
  `,
  styles: `
    :host {
      display: grid;
      gap: var(--space-3);
      margin: auto;
      padding: var(--space-5);
      text-align: center;
    }

    p {
      color: var(--color-ink-muted);
    }
  `,
})
export class NotFoundPage {}
