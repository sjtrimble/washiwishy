import { Component, inject } from '@angular/core';

import { Button } from '../../shared/ui/button/button';
import { BoardSaver } from './board-saver';

/** Says whether the latest changes are saved. Failures are also announced with a toast. */
@Component({
  selector: 'app-save-status',
  imports: [Button],
  templateUrl: './save-status.html',
})
export class SaveStatus {
  protected readonly saver = inject(BoardSaver);
}
