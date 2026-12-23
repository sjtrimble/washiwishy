import { Component, signal } from '@angular/core';
import { TestBed } from '@angular/core/testing';

import { IconButton } from './icon-button';

@Component({
  imports: [IconButton],
  template: `<button appIconButton type="button" label="Undo">↶</button>
    <button appIconButton type="button" label="Lasso" [pressed]="on()">L</button>`,
})
class Host {
  readonly on = signal(false);
}

describe('IconButton', () => {
  it('exposes its label and toggle state', async () => {
    const fixture = TestBed.createComponent(Host);
    await fixture.whenStable();
    const [undo, lasso] = fixture.nativeElement.querySelectorAll('button');
    expect(undo.getAttribute('aria-label')).toBe('Undo');
    expect(undo.hasAttribute('aria-pressed')).toBe(false);
    expect(lasso.getAttribute('aria-pressed')).toBe('false');

    fixture.componentInstance.on.set(true);
    await fixture.whenStable();
    expect(lasso.getAttribute('aria-pressed')).toBe('true');
  });
});
