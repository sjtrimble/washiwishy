import { Component, input } from '@angular/core';

export type ButtonVariant = 'primary' | 'secondary' | 'ghost' | 'danger' | 'sunny';

export type ButtonSize = 'medium' | 'large';

/** Styles a native button, so type, disabled and form behavior stay native. */
@Component({
  selector: 'button[appButton]',
  templateUrl: './button.html',
  styleUrl: './button.scss',
  host: { '[attr.data-variant]': 'variant()', '[attr.data-size]': 'size()' },
})
export class Button {
  readonly variant = input<ButtonVariant>('secondary');
  /** Large is for the one thing a welcoming page asks people to do. */
  readonly size = input<ButtonSize>('medium');
}
