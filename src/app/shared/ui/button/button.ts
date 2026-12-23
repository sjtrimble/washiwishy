import { Component, input } from '@angular/core';

export type ButtonVariant = 'primary' | 'secondary' | 'ghost' | 'danger';

/** Styles a native button, so type, disabled and form behavior stay native. */
@Component({
  selector: 'button[appButton]',
  templateUrl: './button.html',
  styleUrl: './button.scss',
  host: { '[attr.data-variant]': 'variant()' },
})
export class Button {
  readonly variant = input<ButtonVariant>('secondary');
}
