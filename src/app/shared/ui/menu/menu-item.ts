import { Component, input } from '@angular/core';

/** One action in an app-menu. */
@Component({
  selector: 'button[appMenuItem]',
  templateUrl: './menu-item.html',
  styleUrl: './menu-item.scss',
  host: { role: 'menuitem', tabindex: '-1' },
})
export class MenuItem {
  /** Keyboard shortcut to show beside the label. */
  readonly hint = input<string>();
}
