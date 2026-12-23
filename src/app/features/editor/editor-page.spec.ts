import { TestBed } from '@angular/core/testing';
import Konva from 'konva';

import { EditorPage } from './editor-page';

describe('EditorPage', () => {
  async function setup() {
    const fixture = TestBed.createComponent(EditorPage);
    document.body.append(fixture.nativeElement);
    await fixture.whenStable();
    const element: HTMLElement = fixture.nativeElement;
    const button = (label: string) =>
      element.querySelector<HTMLButtonElement>(`button[aria-label="${label}"]`)!;
    const view = element.querySelector<HTMLElement>('app-board-view')!;
    const [stage] = Konva.stages;
    return { fixture, element, button, view, stage };
  }

  const space = (type: string) =>
    new KeyboardEvent(type, { key: ' ', code: 'Space', bubbles: true, cancelable: true });

  it('draws the background the person picks', async () => {
    const { fixture, element, button, stage } = await setup();
    const rect = stage.findOne<Konva.Rect>('Rect')!;
    expect(rect.size()).toEqual({ width: 1600, height: 1200 });

    button('Sky').click();
    await fixture.whenStable();
    expect(rect.fill()).toBe('#cbe2f3');
    expect(button('Sky').getAttribute('aria-pressed')).toBe('true');

    const custom = element.querySelector<HTMLInputElement>('input[type=color]')!;
    custom.value = '#123456';
    custom.dispatchEvent(new Event('input'));
    await fixture.whenStable();
    expect(rect.fill()).toBe('#123456');
    expect(rect.size()).toEqual({ width: 1600, height: 1200 });
  });

  it('pans only while space is held', async () => {
    const { fixture, view, stage } = await setup();
    const drag = async () => {
      const pointer = { pointerId: 1, button: 0, bubbles: true };
      view.dispatchEvent(new PointerEvent('pointerdown', { ...pointer, clientX: 10, clientY: 10 }));
      view.dispatchEvent(new PointerEvent('pointermove', { ...pointer, clientX: 40, clientY: 25 }));
      view.dispatchEvent(new PointerEvent('pointerup', pointer));
      await fixture.whenStable();
    };
    const start = stage.position();
    await drag();
    expect(stage.position()).toEqual(start);

    document.body.dispatchEvent(space('keydown'));
    await drag();
    expect(stage.position()).toEqual({ x: start.x + 30, y: start.y + 15 });

    const panned = stage.position();
    document.body.dispatchEvent(space('keyup'));
    await drag();
    expect(stage.position()).toEqual(panned);
  });

  it('leaves space alone on a focused button unless the pointer is over the board', async () => {
    const { button, view } = await setup();
    const onButton = space('keydown');
    button('Zoom in').dispatchEvent(onButton);
    expect(onButton.defaultPrevented).toBe(false);

    view.dispatchEvent(new PointerEvent('pointerenter'));
    const overBoard = space('keydown');
    button('Zoom in').dispatchEvent(overBoard);
    expect(overBoard.defaultPrevented).toBe(true);
  });

  it('removes the Konva stage and size observer when the page is left', async () => {
    const disconnect = vi.spyOn(ResizeObserver.prototype, 'disconnect');
    const { fixture, view } = await setup();
    expect(Konva.stages).toHaveLength(1);
    fixture.destroy();
    expect(Konva.stages).toHaveLength(0);
    expect(view.querySelector('canvas')).toBeNull();
    expect(disconnect).toHaveBeenCalledOnce();
  });
});
