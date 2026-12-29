import { TestBed } from '@angular/core/testing';

import { findTape } from '../../../core/services/tape-designs';
import { TapeStrip } from './tape-strip';

describe('TapeStrip', () => {
  it('draws the design, hidden from screen readers', async () => {
    const fixture = TestBed.createComponent(TapeStrip);
    const tape = findTape('pink-floral')!;
    fixture.componentRef.setInput('tape', tape);
    await fixture.whenStable();
    const element: HTMLElement = fixture.nativeElement;
    expect(element.getAttribute('aria-hidden')).toBe('true');
    const strip = element.querySelector('span')!;
    expect(strip.style.backgroundImage).toContain(encodeURIComponent('#fadbe2'));
    expect(strip.style.opacity).toBe(String(tape.opacity));
  });
});
