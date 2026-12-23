import { TestBed } from '@angular/core/testing';
import { Title } from '@angular/platform-browser';
import { provideRouter, withComponentInputBinding } from '@angular/router';
import { RouterTestingHarness } from '@angular/router/testing';

import { App } from './app';
import { routes } from './app.routes';

describe('App', () => {
  beforeEach(() => {
    TestBed.configureTestingModule({
      providers: [provideRouter(routes, withComponentInputBinding())],
    });
  });

  it('shows the app name', async () => {
    const fixture = TestBed.createComponent(App);
    await fixture.whenStable();
    expect(fixture.nativeElement.querySelector('.wordmark').textContent).toBe('washiwishy');
  });

  it.each([
    ['/', 'Your boards', 'Boards | washiwishy'],
    ['/boards', 'Your boards', 'Boards | washiwishy'],
    ['/boards/abc', 'Sample board', 'Board | washiwishy'],
    ['/ui', 'UI components', 'UI components | washiwishy'],
    ['/nope', 'This page came unstuck', 'Page not found | washiwishy'],
  ])('routes %s to "%s"', async (url, heading, title) => {
    const harness = await RouterTestingHarness.create(url);
    await harness.fixture.whenStable();
    expect(harness.routeNativeElement?.querySelector('h1')?.textContent).toContain(heading);
    expect(TestBed.inject(Title).getTitle()).toBe(title);
  });
});
