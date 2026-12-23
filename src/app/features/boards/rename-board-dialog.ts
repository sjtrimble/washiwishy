import { Component, input, linkedSignal, model, output } from '@angular/core';

import { Button } from '../../shared/ui/button/button';
import { Dialog } from '../../shared/ui/dialog/dialog';
import { TextField } from '../../shared/ui/text-field/text-field';
import { MAX_NAME_LENGTH } from './board-names';

/** Asks for another name. */
@Component({
  selector: 'app-rename-board-dialog',
  imports: [Button, Dialog, TextField],
  templateUrl: './rename-board-dialog.html',
})
export class RenameBoardDialog {
  readonly open = model(false);
  readonly current = input.required<string>();
  /** The new name. Can be blank. */
  readonly rename = output<string>();

  protected readonly maxLength = MAX_NAME_LENGTH;
  /** Starts over every time the dialog opens. */
  protected readonly name = linkedSignal({
    source: () => ({ open: this.open(), current: this.current() }),
    computation: ({ current }) => current,
  });

  protected submit(event: Event): void {
    event.preventDefault();
    this.rename.emit(this.name());
    this.open.set(false);
  }
}
