import { Routes } from '@angular/router';

/** Development-only routes. Production builds swap in dev.routes.prod.ts (see angular.json). */
export const devRoutes: Routes = [
  {
    path: 'ui',
    title: 'UI components | washiwishy',
    loadComponent: () =>
      import('./features/ui-gallery/ui-gallery-page').then((m) => m.UiGalleryPage),
  },
];
