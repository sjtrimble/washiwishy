import { Component, input } from '@angular/core';

/** Square button holding one icon. The label is required because the icon has no text. */
@Component({
  selector: 'button[appIconButton]',
  templateUrl: './icon-button.html',
  styleUrl: './icon-button.scss',
  host: {
    '[attr.aria-label]': 'label()',
    '[attr.title]': 'label()',
    '[attr.aria-pressed]': 'pressed()',
  },
})
export class IconButton {
  readonly label = input.required<string>();
  /** Set only for toggles, such as an active tool. */
  readonly pressed = input<boolean>();
}
