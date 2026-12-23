import { TestBed } from '@angular/core/testing';

import { Toaster } from './toaster';

describe('Toaster', () => {
  beforeEach(() => vi.useFakeTimers());
  afterEach(() => vi.useRealTimers());

  it('removes ordinary messages after a while but keeps errors', () => {
    const toaster = TestBed.inject(Toaster);
    toaster.show('Saved', 'success');
    toaster.show('Upload failed', 'error');
    expect(toaster.toasts().map((t) => t.message)).toEqual(['Saved', 'Upload failed']);

    vi.advanceTimersByTime(5000);
    expect(toaster.toasts().map((t) => t.message)).toEqual(['Upload failed']);

    toaster.dismiss(toaster.toasts()[0].id);
    expect(toaster.toasts()).toEqual([]);
  });
});
