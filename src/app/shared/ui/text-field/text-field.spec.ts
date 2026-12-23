import { Component, signal } from '@angular/core';
import { TestBed } from '@angular/core/testing';

import { TextField } from './text-field';

@Component({
  imports: [TextField],
  template: `<app-text-field label="Name" [maxLength]="80" [(value)]="name" />`,
})
class Host {
  readonly name = signal('Trip');
}

describe('TextField', () => {
  it('shows and updates its value', async () => {
    const fixture = TestBed.createComponent(Host);
    await fixture.whenStable();
    const input: HTMLInputElement = fixture.nativeElement.querySelector('label input');
    expect(input.value).toBe('Trip');
    expect(input.maxLength).toBe(80);

    input.value = 'Road trip';
    input.dispatchEvent(new Event('input'));
    expect(fixture.componentInstance.name()).toBe('Road trip');
  });
});
