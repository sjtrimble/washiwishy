import { Component } from '@angular/core';
import { TestBed } from '@angular/core/testing';

import { Panel } from './panel';

@Component({
  imports: [Panel],
  template: `<app-panel heading="Layers">
    <button panelActions type="button">Add</button>
    <p>Body</p>
  </app-panel>`,
})
class Host {}

describe('Panel', () => {
  it('names its section and places actions in the header', async () => {
    const fixture = TestBed.createComponent(Host);
    await fixture.whenStable();
    const section: HTMLElement = fixture.nativeElement.querySelector('section');
    const heading = section.querySelector('h2');
    expect(heading?.textContent).toBe('Layers');
    expect(section.getAttribute('aria-labelledby')).toBe(heading?.id);
    expect(section.querySelector('header button')?.textContent).toBe('Add');
    expect(section.querySelector(':scope > p')?.textContent).toBe('Body');
  });
});
