import { Component, inject } from '@angular/core';

import { Button } from '../../shared/ui/button/button';
import { EditorStore } from './editor-store';

/** Deletes every scrap at once. Only there while the board has scraps. */
@Component({
  selector: 'app-clear-scraps',
  imports: [Button],
  templateUrl: './clear-scraps.html',
})
export class ClearScraps {
  protected readonly store = inject(EditorStore);
}
