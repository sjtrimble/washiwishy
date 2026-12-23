import { Component, inject, input, output } from '@angular/core';

import { Menu } from '../../shared/ui/menu/menu';
import { MenuItem } from '../../shared/ui/menu/menu-item';
import { EditorStore } from './editor-store';
import { LAYER_ACTIONS, comboLabel } from './shortcuts';
import { Point } from './viewport';

/** Right-click menu for the selected items. */
@Component({
  selector: 'app-layer-menu',
  imports: [Menu, MenuItem],
  templateUrl: './layer-menu.html',
})
export class LayerMenu {
  /** Position in the window, in pixels. */
  readonly at = input.required<Point>();
  readonly closed = output();

  protected readonly store = inject(EditorStore);
  protected readonly actions = LAYER_ACTIONS.map(({ move, label, combos }) => ({
    move,
    label,
    hint: comboLabel(combos[0]),
  }));
}
