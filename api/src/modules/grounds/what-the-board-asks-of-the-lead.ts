import type { Need } from './what-needs-you';
import { isASalesKind } from '../board/the-kind-of-work';
import { whatABoardPutsOnToday } from './what-a-board-puts-on-today';

/** What the board asks of the lead who runs it, on Today: the board's rows as Today's (what-a-board-puts-on-today.ts), on a sales board by its kind of work. */
export function whatTheBoardAsksOfTheLead(board: any, check: { id: string; organizationId: string; label?: string | null }): Need[] {
  return whatABoardPutsOnToday(board, check, isASalesKind(board?.kindOfWork));
}
