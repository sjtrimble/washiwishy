import { Component, ElementRef, afterRenderEffect, input, model, viewChild } from '@angular/core';

import { IconButton } from '../icon-button/icon-button';

let nextId = 0;

/**
 * Modal built on the native dialog element, which handles focus trapping and Escape.
 * Put footer buttons in an element with the dialogActions attribute.
 */
@Component({
  selector: 'app-dialog',
  imports: [IconButton],
  template: `
    <dialog #dialog [attr.aria-labelledby]="headingId" (close)="open.set(false)">
      <header>
        <h2 [id]="headingId">{{ heading() }}</h2>
        <button appIconButton type="button" label="Close" (click)="open.set(false)">
          <svg viewBox="0 0 20 20" width="20" height="20" aria-hidden="true">
            <path
              d="M5 5l10 10M15 5L5 15"
              stroke="currentColor"
              stroke-width="2"
              stroke-linecap="round"
            />
          </svg>
        </button>
      </header>
      <ng-content />
      <ng-content select="[dialogActions]" />
    </dialog>
  `,
  styleUrl: './dialog.scss',
})
export class Dialog {
  readonly heading = input.required<string>();
  readonly open = model(false);

  protected readonly headingId = `dialog-heading-${nextId++}`;
  private readonly dialog = viewChild.required<ElementRef<HTMLDialogElement>>('dialog');

  constructor() {
    afterRenderEffect(() => {
      const element = this.dialog().nativeElement;
      if (this.open() && !element.open) {
        element.showModal();
      } else if (!this.open() && element.open) {
        element.close();
      }
    });
  }
}
