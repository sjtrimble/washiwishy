import { Component, inject, signal } from '@angular/core';

import { Toaster } from '../../core/services/toaster';
import { Button } from '../../shared/ui/button/button';
import { Dialog } from '../../shared/ui/dialog/dialog';
import { IconButton } from '../../shared/ui/icon-button/icon-button';
import { Panel } from '../../shared/ui/panel/panel';

/** Development-only page showing every shared component. */
@Component({
  selector: 'app-ui-gallery-page',
  imports: [Button, Dialog, IconButton, Panel],
  templateUrl: './ui-gallery-page.html',
  styleUrl: './ui-gallery-page.scss',
})
export class UiGalleryPage {
  protected readonly toaster = inject(Toaster);
  protected readonly dialogOpen = signal(false);
  protected readonly starred = signal(true);
}
