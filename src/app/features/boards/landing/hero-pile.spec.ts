import { TestBed } from '@angular/core/testing';

import { HeroPile } from './hero-pile';

describe('HeroPile', () => {
  async function setup() {
    const fixture = TestBed.createComponent(HeroPile);
    await fixture.whenStable();
    const element: HTMLElement = fixture.nativeElement;
    const send = async (name: string, type: string, x: number, y: number, pointerId = 1) => {
      const event = new MouseEvent(type, { clientX: x, clientY: y, cancelable: true });
      Object.assign(event, { pointerId });
      element.querySelector(`.${name}`)!.dispatchEvent(event);
      await fixture.whenStable();
    };
    const style = (name: string) => element.querySelector<HTMLElement>(`.${name}`)!.style;
    return { element, send, style };
  }

  it('is hidden from screen readers', async () => {
    const { element } = await setup();
    expect(element.getAttribute('aria-hidden')).toBe('true');
    expect([...element.querySelectorAll('img')].every((img) => img.alt === '')).toBe(true);
  });

  it('drags a picture, in front of the others, until it is let go', async () => {
    const { send, style } = await setup();
    await send('dog', 'pointerdown', 100, 100);
    await send('dog', 'pointermove', 130, 90);
    expect(style('dog').getPropertyValue('translate')).toBe('30px -10px');
    await send('dog', 'pointerup', 130, 90);
    await send('dog', 'pointermove', 500, 500);
    expect(style('dog').getPropertyValue('translate')).toBe('30px -10px');

    await send('house', 'pointerdown', 0, 0);
    expect(Number(style('house').zIndex)).toBeGreaterThan(Number(style('dog').zIndex));
  });

  it('ignores a second finger', async () => {
    const { send, style } = await setup();
    await send('dog', 'pointerdown', 0, 0);
    await send('dog', 'pointermove', 80, 80, 2);
    expect(style('dog').getPropertyValue('translate')).toBe('0px 0px');
  });
});
