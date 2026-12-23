import { Component, signal } from '@angular/core';
import { TestBed } from '@angular/core/testing';

import { Menu } from './menu';
import { MenuItem } from './menu-item';

@Component({
  imports: [Menu, MenuItem],
  template: `<button type="button" id="before">Before</button>
    @if (at(); as point) {
      <app-menu label="Actions" [at]="point" (closed)="at.set(null)">
        <button appMenuItem type="button" hint="A" (click)="chosen.set('a')">First</button>
        <button appMenuItem type="button" disabled>Second</button>
        <button appMenuItem type="button" (click)="chosen.set('c')">Third</button>
      </app-menu>
    }`,
})
class Host {
  readonly at = signal<{ x: number; y: number } | null>(null);
  readonly chosen = signal('');
}

describe('Menu', () => {
  async function setup(at = { x: 20, y: 30 }) {
    const fixture = TestBed.createComponent(Host);
    const root: HTMLElement = fixture.nativeElement;
    document.body.append(root);
    await fixture.whenStable();
    const before = root.querySelector<HTMLButtonElement>('#before')!;
    before.focus();
    fixture.componentInstance.at.set(at);
    await fixture.whenStable();
    const menu = () => root.querySelector<HTMLElement>('[role=menu]');
    const press = async (key: string) => {
      document.activeElement!.dispatchEvent(
        new KeyboardEvent('keydown', { key, bubbles: true, cancelable: true }),
      );
      await fixture.whenStable();
      return document.activeElement?.textContent?.trim();
    };
    return { fixture, host: fixture.componentInstance, before, menu, press };
  }

  it('opens at the point, named and focused', async () => {
    const { menu } = await setup();
    expect(menu()!.getAttribute('aria-label')).toBe('Actions');
    expect(menu()!.style.left).toBe('20px');
    expect(menu()!.style.top).toBe('30px');
    expect(document.activeElement).toBe(menu());
    expect(menu()!.querySelector('kbd')?.textContent).toBe('A');
  });

  it('stays inside the window', async () => {
    const { menu } = await setup({ x: 99999, y: -5 });
    expect(menu()!.style.left).toBe(`${window.innerWidth}px`);
    expect(menu()!.style.top).toBe('0px');
  });

  it('moves through the enabled items with the keyboard', async () => {
    const { press } = await setup();
    expect(await press('ArrowDown')).toContain('First');
    expect(await press('ArrowDown')).toContain('Third');
    expect(await press('ArrowDown')).toContain('First');
    expect(await press('ArrowUp')).toContain('Third');
    expect(await press('Home')).toContain('First');
    expect(await press('End')).toContain('Third');
  });

  it('closes on Escape, giving the focus back and keeping the key to itself', async () => {
    const { before, menu, press } = await setup();
    const outside = vi.fn();
    window.addEventListener('keydown', outside);
    await press('Escape');
    window.removeEventListener('keydown', outside);
    expect(menu()).toBeNull();
    expect(document.activeElement).toBe(before);
    expect(outside).not.toHaveBeenCalled();
  });

  it('closes after choosing an item or pressing elsewhere', async () => {
    const { fixture, host, before, menu } = await setup();
    menu()!.dispatchEvent(new PointerEvent('pointerdown', { bubbles: true }));
    await fixture.whenStable();
    expect(menu()).not.toBeNull();
    menu()!.querySelector('button')!.click();
    await fixture.whenStable();
    expect(host.chosen()).toBe('a');
    expect(menu()).toBeNull();

    host.at.set({ x: 1, y: 1 });
    await fixture.whenStable();
    before.dispatchEvent(new PointerEvent('pointerdown', { bubbles: true }));
    await fixture.whenStable();
    expect(menu()).toBeNull();
  });
});
