import { Component, ElementRef, afterRenderEffect, input, model, viewChild } from '@angular/core';

import { IconButton } from '../icon-button/icon-button';

let nextId = 0;

/**
 * Modal built on the native dialog element, which handles focus trapping and Escape.
 * The first text field gets the focus, if there is one.
 * Put footer buttons in an element with the dialogActions attribute.
 */
@Component({
  selector: 'app-dialog',
  imports: [IconButton],
  templateUrl: './dialog.html',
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
        // The browser starts at the close button. In a form, typing can start right away.
        const field = element.querySelector<HTMLInputElement>('input[type=text]');
        field?.focus();
        field?.select();
      } else if (!this.open() && element.open) {
        element.close();
      }
    });
  }
}
