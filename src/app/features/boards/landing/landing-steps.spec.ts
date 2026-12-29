import { TestBed } from '@angular/core/testing';

import { LandingSteps } from './landing-steps';

describe('LandingSteps', () => {
  it('names the three steps in order, and hides their pictures from screen readers', async () => {
    const fixture = TestBed.createComponent(LandingSteps);
    await fixture.whenStable();
    const element: HTMLElement = fixture.nativeElement;
    const steps = [...element.querySelectorAll('ol h3')].map((step) => step.textContent);
    expect(steps).toEqual(['Drop it', 'Snip it', 'Stick it']);
    const scenes = [...element.querySelectorAll('.scene')];
    expect(scenes.every((scene) => scene.getAttribute('aria-hidden') === 'true')).toBe(true);
    expect(element.querySelectorAll('img:not(.scene img)')).toHaveLength(0);
  });
});
