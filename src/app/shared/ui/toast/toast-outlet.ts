import { Component, inject } from '@angular/core';

import { Toaster } from '../../../core/services/toaster';
import { IconButton } from '../icon-button/icon-button';

/** Renders messages from Toaster. Placed once, in the app shell. */
@Component({
  selector: 'app-toast-outlet',
  imports: [IconButton],
  template: `
    @for (toast of toaster.toasts(); track toast.id) {
      <div class="toast" [attr.data-kind]="toast.kind">
        <p>{{ toast.message }}</p>
        <button appIconButton type="button" label="Dismiss" (click)="toaster.dismiss(toast.id)">
          <svg viewBox="0 0 20 20" width="16" height="16" aria-hidden="true">
            <path
              d="M5 5l10 10M15 5L5 15"
              stroke="currentColor"
              stroke-width="2"
              stroke-linecap="round"
            />
          </svg>
        </button>
      </div>
    }
  `,
  styleUrl: './toast-outlet.scss',
  host: { role: 'status' },
})
export class ToastOutlet {
  protected readonly toaster = inject(Toaster);
}
