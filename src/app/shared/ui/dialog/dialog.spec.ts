import { Component, signal } from '@angular/core';
import { TestBed } from '@angular/core/testing';

import { Dialog } from './dialog';

@Component({
  imports: [Dialog],
  template: `<app-dialog heading="Delete board?" [(open)]="open"><p>Really?</p></app-dialog>`,
})
class Host {
  readonly open = signal(false);
}

describe('Dialog', () => {
  // jsdom may not implement modal dialogs, so stand in for the two native methods.
  const proto = HTMLDialogElement.prototype;
  const original = { showModal: proto.showModal, close: proto.close };

  beforeEach(() => {
    proto.showModal = function () {
      this.setAttribute('open', '');
    };
    proto.close = function () {
      this.removeAttribute('open');
      this.dispatchEvent(new Event('close'));
    };
  });

  afterEach(() => Object.assign(proto, original));

  async function setup() {
    const fixture = TestBed.createComponent(Host);
    await fixture.whenStable();
    const element: HTMLDialogElement = fixture.nativeElement.querySelector('dialog');
    return { fixture, element, open: fixture.componentInstance.open };
  }

  it('opens and closes with its model', async () => {
    const { fixture, element, open } = await setup();
    expect(element.open).toBe(false);
    open.set(true);
    await fixture.whenStable();
    expect(element.open).toBe(true);
    open.set(false);
    await fixture.whenStable();
    expect(element.open).toBe(false);
  });

  it('starts in the first text field, with its text selected', async () => {
    const { fixture, element, open } = await setup();
    document.body.append(fixture.nativeElement);
    const field = document.createElement('input');
    field.type = 'text';
    field.value = 'Trip';
    element.append(field);
    open.set(true);
    await fixture.whenStable();
    expect(document.activeElement).toBe(field);
    expect(field.selectionEnd).toBe(4);
  });

  it('closes from the close button', async () => {
    const { fixture, element, open } = await setup();
    open.set(true);
    await fixture.whenStable();
    element.querySelector<HTMLButtonElement>('[aria-label="Close"]')?.click();
    await fixture.whenStable();
    expect(element.open).toBe(false);
    expect(open()).toBe(false);
  });

  it('updates the model when the browser closes it, and can reopen', async () => {
    const { fixture, element, open } = await setup();
    open.set(true);
    await fixture.whenStable();
    element.close();
    await fixture.whenStable();
    expect(open()).toBe(false);
    open.set(true);
    await fixture.whenStable();
    expect(element.open).toBe(true);
  });
});
