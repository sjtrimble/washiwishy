import { TestBed } from '@angular/core/testing';

import { TAPE_DESIGNS } from '../../../core/services/tape-designs';
import { LandingTapes } from './landing-tapes';

describe('LandingTapes', () => {
  async function setup() {
    const fixture = TestBed.createComponent(LandingTapes);
    await fixture.whenStable();
    const element: HTMLElement = fixture.nativeElement;
    const buttons = [...element.querySelectorAll('button')];
    const pressed = () =>
      buttons
        .filter((button) => button.getAttribute('aria-pressed') === 'true')
        .map((button) => button.textContent?.trim());
    const image = (strip: Element) => strip.querySelector('span')!.style.backgroundImage;
    const onPhoto = () => [...element.querySelectorAll('.sample app-tape-strip')].map(image);
    return { fixture, buttons, pressed, image, onPhoto };
  }

  it("offers the editor's tapes, starting with the first", async () => {
    const { buttons, pressed } = await setup();
    const names = TAPE_DESIGNS.map(({ name }) => name);
    expect(buttons.map((button) => button.textContent?.trim())).toEqual(names);
    expect(pressed()).toEqual([names[0]]);
  });

  it('puts the chosen tape on both corners of the photo', async () => {
    const { fixture, buttons, pressed, image, onPhoto } = await setup();
    const before = onPhoto();
    buttons[2].click();
    await fixture.whenStable();
    expect(pressed()).toEqual([TAPE_DESIGNS[2].name]);
    const chosen = image(buttons[2]);
    expect(onPhoto()).toEqual([chosen, chosen]);
    expect(onPhoto()).not.toEqual(before);
  });
});
