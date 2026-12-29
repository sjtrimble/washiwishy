import { Component, signal } from '@angular/core';

import { TapeDesign, findTape } from '../../../core/services/tape-designs';
import { TapeStrip } from '../../../shared/ui/tape-strip/tape-strip';
import { Pile, Point, moveTo, pickUp } from './pile';

interface Piece {
  /** Also its class in _landing.scss, which places it. */
  id: string;
  /** A file in public/landing with its own size. Left out for the note. */
  picture?: { file: string; width: number; height: number };
  tape?: TapeDesign;
}

/**
 * Pictures to drag around for fun. The stylesheet turns dragging off on smaller screens, where a
 * swipe should scroll the page.
 */
@Component({
  selector: 'app-hero-pile',
  imports: [TapeStrip],
  templateUrl: './hero-pile.html',
  host: { 'aria-hidden': 'true' },
})
export class HeroPile {
  protected readonly pieces: readonly Piece[] = [
    {
      id: 'lake',
      picture: { file: 'lake.svg', width: 320, height: 400 },
      tape: findTape('violet-squiggle'),
    },
    { id: 'note', tape: findTape('blue-clouds') },
    { id: 'dog', picture: { file: 'dog.svg', width: 300, height: 320 } },
    { id: 'balloon', picture: { file: 'balloon.svg', width: 240, height: 334 } },
    {
      id: 'window',
      picture: { file: 'window.svg', width: 300, height: 340 },
      tape: findTape('pink-floral'),
    },
    { id: 'books', picture: { file: 'books.svg', width: 300, height: 300 } },
    { id: 'house', picture: { file: 'house.svg', width: 330, height: 326 } },
  ];
  protected readonly pile = signal<Pile>({});
  private held: { id: string; pointerId: number; from: Point } | null = null;

  protected grab(event: PointerEvent, id: string): void {
    if (this.held || event.button !== 0) {
      return;
    }
    event.preventDefault();
    (event.currentTarget as HTMLElement).setPointerCapture(event.pointerId);
    this.pile.update((pile) => pickUp(pile, id));
    const { x, y } = this.pile()[id];
    const from = { x: event.clientX - x, y: event.clientY - y };
    this.held = { id, pointerId: event.pointerId, from };
  }

  protected drag({ pointerId, clientX, clientY }: PointerEvent): void {
    if (this.held?.pointerId === pointerId) {
      const { id, from } = this.held;
      this.pile.update((pile) => moveTo(pile, id, { x: clientX - from.x, y: clientY - from.y }));
    }
  }

  protected drop({ pointerId }: PointerEvent): void {
    if (this.held?.pointerId === pointerId) {
      this.held = null;
    }
  }
}
