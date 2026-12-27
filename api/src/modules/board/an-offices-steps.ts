export const STAGE_DONE = 'Done';
export const STAGE_WAITING = 'Waiting on someone else';
export const STAGE_IN_PROGRESS = 'In progress';
/** The step an item starts at, kept as the record keeps it. Said to people as "Written down": "Logged" is office jargon (recording 15, F2.3). */
export const STAGE_LOGGED = 'Logged';
export const theStepSaid = (stage: string): string => (stage === STAGE_LOGGED ? 'Written down' : stage);

/**
 * THE STEPS A DOCUMENT CAN SHOW OF AN ITEM (fix-plan-round-2, change D). A certificate received shows it done, a filing receipt or a query
 * letter shows it waiting on someone else, and work under way shows it in progress. "Logged" is never a step a document shows: the item is
 * already on record. The step a document shows is kept on its evidence row as what it counts as on this board (proof-filed-on-its-item.ts).
 */
export const THE_STEPS_A_DOCUMENT_SHOWS: readonly string[] = [STAGE_IN_PROGRESS, STAGE_WAITING, STAGE_DONE];
