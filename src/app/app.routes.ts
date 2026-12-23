import { Routes } from '@angular/router';

import { devRoutes } from './dev.routes';

export const routes: Routes = [
  { path: '', pathMatch: 'full', redirectTo: 'boards' },
  {
    path: 'boards',
    title: 'Boards | washiwishy',
    loadComponent: () => import('./features/boards/boards-page').then((m) => m.BoardsPage),
  },
  {
    path: 'boards/:id',
    title: 'Board | washiwishy',
    loadComponent: () => import('./features/editor/editor-page').then((m) => m.EditorPage),
  },
  ...devRoutes,
  {
    path: '**',
    title: 'Page not found | washiwishy',
    loadComponent: () => import('./features/not-found/not-found-page').then((m) => m.NotFoundPage),
  },
];
