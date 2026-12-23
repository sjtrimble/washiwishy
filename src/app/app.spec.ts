import { TestBed } from '@angular/core/testing';
import { Title } from '@angular/platform-browser';
import { provideRouter, withComponentInputBinding } from '@angular/router';
import { RouterTestingHarness } from '@angular/router/testing';

import { App } from './app';
import { routes } from './app.routes';
import { BoardRepository } from './core/services/board-repository';
import { MemoryBoardRepository } from './core/services/memory-board-repository';
import { newBoard } from './core/services/new-board';

describe('App', () => {
  beforeEach(() => {
    TestBed.configureTestingModule({
      providers: [
        provideRouter(routes, withComponentInputBinding()),
        {
          provide: BoardRepository,
          useValue: new MemoryBoardRepository([{ ...newBoard('Trip', 'landscape'), id: 'trip' }]),
        },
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
});
