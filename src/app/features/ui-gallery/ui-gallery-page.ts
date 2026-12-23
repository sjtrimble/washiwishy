import { Component, inject, signal } from '@angular/core';

import { Toaster } from '../../core/services/toaster';
import { Button } from '../../shared/ui/button/button';
import { Dialog } from '../../shared/ui/dialog/dialog';
import { IconButton } from '../../shared/ui/icon-button/icon-button';
import { Menu } from '../../shared/ui/menu/menu';
import { MenuItem } from '../../shared/ui/menu/menu-item';
import { Panel } from '../../shared/ui/panel/panel';
import { TextField } from '../../shared/ui/text-field/text-field';

/** Development-only page showing every shared component. */
@Component({
  selector: 'app-ui-gallery-page',
  imports: [Button, Dialog, IconButton, Menu, MenuItem, Panel, TextField],
  templateUrl: './ui-gallery-page.html',
})
export class UiGalleryPage {
  protected readonly toaster = inject(Toaster);
  protected readonly dialogOpen = signal(false);
  protected readonly starred = signal(true);
  protected readonly menuAt = signal<{ x: number; y: number } | null>(null);

  protected openMenu(event: Event): void {
    const { left, bottom } = (event.currentTarget as HTMLElement).getBoundingClientRect();
    this.menuAt.set({ x: left, y: bottom });
  }
}
