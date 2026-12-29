import { TestBed } from '@angular/core/testing';
import { Router, provideRouter } from '@angular/router';

import { BoardRepository } from '../../../core/services/board-repository';
import { MemoryBoardRepository } from '../../../core/services/memory-board-repository';
import { LandingPage } from './landing-page';

describe('LandingPage', () => {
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

  it.each(['app-landing-hero', 'app-landing-closing'])(
    'starts a first board from %s',
    async (part) => {
      const repository = new MemoryBoardRepository();
      TestBed.configureTestingModule({
        providers: [provideRouter([]), { provide: BoardRepository, useValue: repository }],
      });
      const navigate = vi.spyOn(TestBed.inject(Router), 'navigate').mockResolvedValue(true);
      const fixture = TestBed.createComponent(LandingPage);
      await fixture.whenStable();
      const element: HTMLElement = fixture.nativeElement;

      element.querySelector<HTMLButtonElement>(`${part} button`)!.click();
      await fixture.whenStable();
      element.querySelector<HTMLButtonElement>('dialog[open] button[type=submit]')!.click();
      await vi.waitFor(() => expect(navigate).toHaveBeenCalledOnce());

      const [board] = repository.boards.values();
      expect(navigate).toHaveBeenCalledWith(['/boards', board.id]);
    },
  );
});
