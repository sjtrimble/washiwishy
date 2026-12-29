import { TestBed } from '@angular/core/testing';

import { LandingWishes } from './landing-wishes';

describe('LandingWishes', () => {
  it('asks three questions, each on a taped note', async () => {
    const fixture = TestBed.createComponent(LandingWishes);
    await fixture.whenStable();
    const element: HTMLElement = fixture.nativeElement;
    const notes = [...element.querySelectorAll('li')];
    expect(notes).toHaveLength(3);
    expect(notes.every((note) => note.textContent?.trim().endsWith('?'))).toBe(true);
    expect(element.querySelectorAll('li app-tape-strip')).toHaveLength(3);
  });
});
