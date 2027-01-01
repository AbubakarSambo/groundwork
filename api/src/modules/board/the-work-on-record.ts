import { STAGE_DONE, STAGE_IN_PROGRESS, STAGE_WAITING } from './an-offices-open-items';

/**
 * WHERE AN ITEM STANDS, IN PLAIN WORDS (Msingi round 7, R7-9 and R7-5). The board keeps an item's stage under the names of its columns,
 * and the model, handed "where it stands: Logged", could say "Logged" back to Lerato. It is handed what the stage means instead, as somebody
 * said it: a stage is only a reading of what people said. Groundwork's own four stages (an-offices-open-items.ts and "Logged", the stage
 * an item is written down at) are said in words; any other kind's stage is already a word people use ("Quoted", "Delivered").
 *
 * ONE WORDING FOR ASK, THE REPORT ON REQUEST AND THE CHECK-IN (the 21 December demo run, F2.7). Ask read the spare parts as "at Done.
 * No proof on file." and told Hajiya Fatima the three applications "remain open or still lack proof of reply", while her board said
 * the spare parts were said to be done and nothing showed it yet. Every reader now says where an item stands in these words, through the
 * check-in's account (account/the-facts-said.ts, theItemSaid).
 */
/* An item at no stage that somebody spoke of since it was written down is said with the day they last did, never as untouched (fix round 26, L),
   and by whom where the reader may read their name: "was last talked about on Monday 4 January" said neither who nor of what (recording 18, F2.3).
   It is "on record", never "written down": the risk writer pasted that into "the sugar bill is written down" on Fatima's board, which told her
   nothing about the bill (recording 22, F2.1A). */
export function whereItStandsInWords(stage: string | null | undefined, lastSaidOn: string | null = null, lastSaidBy: string | null = null, waitsFor: string | null = null): string {
  const s = String(stage ?? '').trim();
  if (!s || s === 'Logged') return lastSaidOn ? `on record, and ${lastSaidBy ?? 'somebody'} last spoke of it on ${lastSaidOn}` : 'on record';
  if (s === STAGE_DONE) return 'said to be done';
  if (s === STAGE_IN_PROGRESS) return 'said to be under way';
  if (s === STAGE_WAITING) return `said to be waiting on ${waitsFor ?? 'somebody else'} to act`;
  return `last said to be ${s.toLowerCase()}`;
}
