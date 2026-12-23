import { Component, ElementRef, inject, signal } from '@angular/core';

import { TextStyle } from '../../core/models/board';
import { Button } from '../../shared/ui/button/button';
import { Menu } from '../../shared/ui/menu/menu';
import { MenuItem } from '../../shared/ui/menu/menu-item';
import { EditorStore } from './editor-store';
import { TextFonts } from './text-fonts';
import { STYLE_CHOICES } from './text-styles';
import { Point } from './viewport';

/** Button that offers the styles of words, and puts new words on the board, ready to type. */
@Component({
  selector: 'app-add-words',
  imports: [Button, Menu, MenuItem],
  templateUrl: './add-words.html',
})
export class AddWords {
  private readonly store = inject(EditorStore);
  private readonly fonts = inject(TextFonts);
  private readonly host = inject<ElementRef<HTMLElement>>(ElementRef).nativeElement;

  protected readonly styles = STYLE_CHOICES;
  /** Where the styles are offered, in window pixels. null means closed. */
  readonly menuAt = signal<Point | null>(null);

  choose(): void {
    // Early, so the letters are ready by the time a style is picked.
    void this.fonts.load();
    const { left, bottom } = this.host.getBoundingClientRect();
    this.menuAt.set({ x: left, y: bottom });
  }

  protected async add(style: TextStyle): Promise<void> {
    // First, so the letters never change shape while someone types.
    await this.fonts.load();
    this.store.addText(style);
  }
}
