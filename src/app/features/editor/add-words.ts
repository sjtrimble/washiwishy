import { Component, inject } from '@angular/core';

import { Button } from '../../shared/ui/button/button';
import { EditorStore } from './editor-store';
import { TextFonts } from './text-fonts';

/** Button that puts new words on the board, ready to type. */
@Component({
  selector: 'app-add-words',
  imports: [Button],
  templateUrl: './add-words.html',
})
export class AddWords {
  private readonly store = inject(EditorStore);
  private readonly fonts = inject(TextFonts);

  async add(): Promise<void> {
    // First, so the letters never change shape while someone types.
    await this.fonts.load();
    this.store.addText();
  }
}
