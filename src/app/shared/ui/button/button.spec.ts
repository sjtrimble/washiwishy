import { Component } from '@angular/core';
import { TestBed } from '@angular/core/testing';

import { Button } from './button';

@Component({
  imports: [Button],
  template: `<button appButton type="button">Plain</button>
    <button appButton type="button" variant="danger" size="large" disabled>Delete</button>`,
})
class Host {}

describe('Button', () => {
  it('keeps the native button and applies its variant', async () => {
    const fixture = TestBed.createComponent(Host);
    await fixture.whenStable();
    const [plain, danger] = fixture.nativeElement.querySelectorAll('button');
    expect(plain.textContent).toBe('Plain');
    expect(plain.dataset['variant']).toBe('secondary');
    expect(danger.dataset['variant']).toBe('danger');
    expect(plain.dataset['size']).toBe('medium');
    expect(danger.dataset['size']).toBe('large');
    expect(danger.disabled).toBe(true);
  });
});
