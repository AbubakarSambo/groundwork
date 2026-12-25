import { theSharesThisReaderReads, type ACountFromTheItems } from '../board/an-aim-counted-from-its-items';
import { inWords } from '../../common/how-long-a-check-in-takes';

/**
 * WHAT THE REPORT IS GIVEN ABOUT A TARGET COUNTED FROM ITS ITEMS, AND WHO HOLDS EACH (Msingi round 7, U5; group H, 6 December 2026).
 *
 * Baraka gave each person their depots when he set the check-in up, and the report wrote "Nobody holds an individual target or share of
 * the 4 depots moving onto Ledgerline yet" and "You need to assign each of the 4 depots". It was handed the stored number and nothing
 * about who holds what, so it wrote what it was not told as if it were not so. It is handed the one count every page reads now
 * (theAimsCountedNow and its shares, board/an-aim-counted-from-its-items.ts), in that count's own sentence.
 *
 * The report is written once for everybody in the check-in. Where everybody sees every target, it reads who holds which, by the labels the
 * roster gives (each reader's copy swaps in the names). Where each person sees only their own share (the default), it reads how many are
 * held and not by whom, as theSharesThisReaderReads keeps a share to its holder and the lead: the writer is never handed what it must not say.
 *
 * Each given one is said to be that person's own share, and what is left is said too, from the same shares. Handed only "the lead has given three
 * of the four depots to people", the writer still wrote "Nobody has an individual target assigned against the 4 depots" (grouph7 rewrite, 6
 * December): it read a share as something only a target with an owner holds.
 */
export function aCountFromItsItemsForTheReport(
  name: string,
  c: Pick<ACountFromTheItems, 'says' | 'shares' | 'done' | 'thing'> & { one?: string | null },
  target: number,
  everybodySeesTargets: boolean,
  labelOf: (participantId: string) => string | null,
): string {
  const held = c.shares.reduce((n, s) => n + s.items.length, 0);
  const whoHolds = !held
    ? ''
    : everybodySeesTargets
      ? ` ${theSharesThisReaderReads(c, { runsIt: true, participantId: null }, labelOf).join(' ')}${held < target ? ` ${theRest(target - held, c)}` : ''}`
      : held >= target
        ? ` The lead has given each of the ${inWords(target)} ${c.thing} to one person in the check-in, as that person's own share.`
        : ` The lead has given ${inWords(held)} of the ${inWords(target)} ${c.thing} to people in the check-in, each to one person as their own share. ${theRest(target - held, c)}`;
  return `THE RECORD'S COUNT FOR "${name}": ${c.says}${whoHolds}`;
}

/** What is still not given to anyone, from the same shares: "One depot has not been given to anyone yet." */
function theRest(left: number, c: { thing: string; one?: string | null }): string {
  const n = inWords(left);
  const said = `${n.charAt(0).toUpperCase()}${n.slice(1)}`;
  return left === 1 ? `${said} ${c.one || c.thing} has not been given to anyone yet.` : `${said} ${c.thing} have not been given to anyone yet.`;
}
