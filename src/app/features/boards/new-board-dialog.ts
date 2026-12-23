import { Component, linkedSignal, model, output } from '@angular/core';

import { BoardPreset } from '../../core/models/board';
import { PRESET_SHAPES } from '../../core/services/new-board';
import { Button } from '../../shared/ui/button/button';
import { Dialog } from '../../shared/ui/dialog/dialog';
import { TextField } from '../../shared/ui/text-field/text-field';
import { MAX_NAME_LENGTH } from './board-names';

export interface NewBoardChoice {
  /** Can be blank. */
  name: string;
  preset: BoardPreset;
}

/** Asks for an optional name and a shape. */
@Component({
  selector: 'app-new-board-dialog',
  imports: [Button, Dialog, TextField],
  templateUrl: './new-board-dialog.html',
})
export class NewBoardDialog {
  readonly open = model(false);
  readonly create = output<NewBoardChoice>();

  protected readonly shapes = PRESET_SHAPES;
  protected readonly maxLength = MAX_NAME_LENGTH;
  // Both start over every time the dialog opens.
  protected readonly name = linkedSignal({ source: this.open, computation: () => '' });
  protected readonly preset = linkedSignal<boolean, BoardPreset>({
    source: this.open,
    computation: () => PRESET_SHAPES[0].preset,
  });

  protected submit(event: Event): void {
    event.preventDefault();
    this.create.emit({ name: this.name(), preset: this.preset() });
    this.open.set(false);
  }
}
