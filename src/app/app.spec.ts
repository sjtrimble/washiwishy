import { TestBed } from '@angular/core/testing';
import { Title } from '@angular/platform-browser';
import { Router, provideRouter, withComponentInputBinding } from '@angular/router';
import { RouterTestingHarness } from '@angular/router/testing';

import { App } from './app';
import { routes } from './app.routes';
import { BoardRepository } from './core/services/board-repository';
import { MemoryBoardRepository } from './core/services/memory-board-repository';
import { newBoard } from './core/services/new-board';

describe('App', () => {
  const trip = { ...newBoard('Trip', 'landscape'), id: 'trip' };
  let repository: MemoryBoardRepository;

  beforeEach(() => {
    repository = new MemoryBoardRepository([trip]);
    TestBed.configureTestingModule({
      providers: [
        provideRouter(routes, withComponentInputBinding()),
        { provide: BoardRepository, useValue: repository },
      ],
    });
  });

  it('shows the app name', async () => {
    const fixture = TestBed.createComponent(App);
    await fixture.whenStable();
    expect(fixture.nativeElement.querySelector('.logo img').alt).toBe('washiwishy');
  });

  it.each([
    ['/', 'Your boards', 'Boards | washiwishy'],
    ['/boards', 'Your boards', 'Boards | washiwishy'],
    ['/boards/trip', 'Trip', 'Board | washiwishy'],
    ['/boards/gone', "This board isn't here", 'Board | washiwishy'],
    ['/ui', 'UI components', 'UI components | washiwishy'],
    ['/nope', 'This page came unstuck', 'Page not found | washiwishy'],
  ])('routes %s to "%s"', async (url, heading, title) => {
    const harness = await RouterTestingHarness.create(url);
    await harness.fixture.whenStable();
    expect(harness.routeNativeElement?.querySelector('h1')?.textContent).toContain(heading);
    expect(TestBed.inject(Title).getTitle()).toBe(title);
  });

  describe('at /', () => {
    async function visit() {
      const fixture = TestBed.createComponent(App);
      await TestBed.inject(Router).navigateByUrl('/');
      await fixture.whenStable();
      const element: HTMLElement = fixture.nativeElement;
      return {
        url: TestBed.inject(Router).url,
        heading: element.querySelector('h1')?.textContent,
        headerLinks: [...element.querySelectorAll('.bar a')].map((a) => a.getAttribute('href')),
        element,
      };
    }

    it('welcomes people who have no boards', async () => {
      repository.boards.clear();
      const { url, heading, headerLinks } = await visit();
      expect(url).toBe('/');
      expect(heading).toContain('Stick your dreams');
      expect(headerLinks).toEqual(['/', '/boards']);
    });

    it('sends people with boards to them', async () => {
      const { url, heading, headerLinks } = await visit();
      expect(url).toBe('/boards');
      expect(heading).toBe('Your boards');
      expect(headerLinks).toEqual(['/']);
    });

    it('never claims there are no boards when they cannot be loaded', async () => {
      vi.spyOn(repository, 'list').mockRejectedValue(new Error('blocked'));
      const { url, element } = await visit();
      expect(url).toBe('/boards');
      await vi.waitFor(() => expect(element.textContent).toContain("couldn't open your boards"));
    });
  });
});
