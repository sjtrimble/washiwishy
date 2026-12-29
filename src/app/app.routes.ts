import { Routes } from '@angular/router';

import { devRoutes } from './dev.routes';
import { firstVisitGuard } from './features/boards/landing/first-visit-guard';
import type { BoardPage } from './features/editor/board-page';

export const routes: Routes = [
  {
    path: '',
    pathMatch: 'full',
    title: 'Make a vision board | washiwishy',
    canActivate: [firstVisitGuard],
    loadComponent: () =>
      import('./features/boards/landing/landing-page').then((m) => m.LandingPage),
  },
  {
    path: 'boards',
    title: 'Boards | washiwishy',
    loadComponent: () => import('./features/boards/boards-page').then((m) => m.BoardsPage),
  },
  {
    path: 'boards/:id',
    title: 'Board | washiwishy',
    loadComponent: () => import('./features/editor/board-page').then((m) => m.BoardPage),
    canDeactivate: [(page: BoardPage) => page.leave()],
  },
  ...devRoutes,
  {
    path: '**',
    title: 'Page not found | washiwishy',
    loadComponent: () => import('./features/not-found/not-found-page').then((m) => m.NotFoundPage),
  },
];
