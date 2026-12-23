import { Component, model } from '@angular/core';

import { Dialog } from '../../shared/ui/dialog/dialog';
import { SHORTCUT_GROUPS, comboLabel } from './shortcuts';

/** Lists every keyboard shortcut. */
@Component({
  selector: 'app-shortcuts-dialog',
  imports: [Dialog],
  templateUrl: './shortcuts-dialog.html',
})
export class ShortcutsDialog {
  readonly open = model(false);

  protected readonly groups = SHORTCUT_GROUPS.map(({ heading, shortcuts }) => ({
    heading,
    shortcuts: shortcuts.map(({ label, combos }) => ({
      label,
      keys: combos.map((combo) => comboLabel(combo)),
    })),
  }));
}
