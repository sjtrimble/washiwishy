import { Injectable, signal } from '@angular/core';

export type ToastKind = 'info' | 'success' | 'error';

export interface Toast {
  id: number;
  kind: ToastKind;
  message: string;
}

const VISIBLE_MS = 5000;

/** Shows short messages. Errors stay until dismissed, everything else leaves on its own. */
@Injectable({ providedIn: 'root' })
export class Toaster {
  private readonly items = signal<readonly Toast[]>([]);
  private nextId = 0;

  readonly toasts = this.items.asReadonly();

  show(message: string, kind: ToastKind = 'info'): void {
    const id = this.nextId++;
    this.items.update((toasts) => [...toasts, { id, kind, message }]);
    if (kind !== 'error') {
      setTimeout(() => this.dismiss(id), VISIBLE_MS);
    }
  }

  dismiss(id: number): void {
    this.items.update((toasts) => toasts.filter((toast) => toast.id !== id));
  }
}
