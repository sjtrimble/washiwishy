import { inject } from '@angular/core';
import { CanActivateFn, Router } from '@angular/router';

import { BoardRepository } from '../../../core/services/board-repository';

/**
 * Lets only people without boards see the landing page. Everyone else goes to their boards. So does
 * anyone whose boards can't be read, because that page explains the problem.
 */
export const firstVisitGuard: CanActivateFn = async () => {
  const repository = inject(BoardRepository);
  const boardsPage = inject(Router).parseUrl('/boards');
  try {
    const boards = await repository.list();
    return boards.length === 0 || boardsPage;
  } catch {
    return boardsPage;
  }
};
