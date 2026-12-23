import { TestBed } from '@angular/core/testing';

import { Toaster } from '../../../core/services/toaster';
import { ToastOutlet } from './toast-outlet';

describe('ToastOutlet', () => {
  it('announces messages and lets people dismiss them', async () => {
    const fixture = TestBed.createComponent(ToastOutlet);
    const element: HTMLElement = fixture.nativeElement;
    TestBed.inject(Toaster).show('Upload failed', 'error');
    await fixture.whenStable();
    expect(element.getAttribute('role')).toBe('status');
    expect(element.querySelector('.toast')?.textContent).toContain('Upload failed');

    element.querySelector<HTMLButtonElement>('[aria-label="Dismiss"]')?.click();
    await fixture.whenStable();
    expect(element.querySelector('.toast')).toBeNull();
  });
});
