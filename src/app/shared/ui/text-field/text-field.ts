import { Component, input, model } from '@angular/core';

/** One line of text with its label. */
@Component({
  selector: 'app-text-field',
  templateUrl: './text-field.html',
  styleUrl: './text-field.scss',
})
export class TextField {
  readonly label = input.required<string>();
  readonly value = model('');
  readonly placeholder = input('');
  readonly maxLength = input<number>();

  protected type(event: Event): void {
    this.value.set((event.target as HTMLInputElement).value);
  }
}
