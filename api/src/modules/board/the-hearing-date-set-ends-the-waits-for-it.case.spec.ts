import { anEmailAsRead } from '../engagement/an-email-as-it-is-read-for-specs';
import { fileTheFeeNotesDueOnAnEvent } from './a-fee-note-due-on-an-event';
import { theWorldWithTheLitigationDaily, thePrismaFor } from './__fixtures__/the-collections-record-for-specs';
import { MUCHEMI_LITIGATION, MUCHEMI_LITIGATION_SESSIONS, MUCHEMI_FEE_NOTES } from '../grounds/__fixtures__/muchemi-and-co';
import { theirWeekInWords } from '../engagement/the-participants-week';
import { theWitnessesFor, type AWaitToJudge, type AWitness } from '../conversation/a-wait-is-over-from-what-it-means';

/**
 * THE HEARING DATE, SET IN ONE CHECK-IN, ENDS THE WAITS FOR IT IN THE OTHERS (Hafsah, 19 October, point 4; messages test after the
 * fixes, findings 11 and 13).
 *
 * Muchemi & Co. (test). Njeri, in "Fee notes" on Monday 12 October: "I'll raise the next Kasarani Foods fee note when the hearing date
 * is set." The record kept her wait for "the hearing date to be set". David, in "Litigation team daily" on Wednesday 14 October: "The
 * hearing date is set for 12 November." The fee note was made due, but on Thursday Njeri's "Your week" still said she was waiting.
 *
 * Changed 21 December (fix plan 15, U2): the fee note's own word rule that ended these waits is deleted. A wait ends only through the one
 * reading of waits (a-wait-is-over-from-what-it-means), which is handed David's line from the other check-in. This spec held the word
 * rule; it now holds that the line reaches that reading, that making the fee note due writes no wait, and what Njeri reads once it ends.
 */
const MONDAY = new Date('2026-10-12T06:43:33.407Z');
const DAVID: AWitness = { id: 'l-david', who: 'David Mwangi', kind: 'what happened', where: 'Litigation team daily', on: new Date('2026-10-14T08:06:33Z'), text: 'In Kasarani Foods v. Tumaini Traders, the hearing date is set, for 12 November.', byUserId: 'u-david', checkInId: 'c-david' };
const NJERI: AWaitToJudge = { id: 'w-njeri-hearing', groundId: MUCHEMI_FEE_NOTES.id, fromParticipantId: 'p-njeri', onParticipantId: null, onLabel: null, what: 'the hearing date to be set', createdAt: MONDAY, sourceCheckInId: 'c-njeri' };

describe('the hearing date set ends the waits for it', () => {
  it('David\'s line in "Litigation team daily" is handed to the one reading of Njeri\'s wait in "Fee notes"', () => {
    const ids = theWitnessesFor([{ w: NJERI, names: ['Njeri Wambui', 'somebody outside the team'], userIds: ['u-njeri'], waiterUserId: 'u-njeri' }], [DAVID]).map((x) => x.id);
    expect(ids).toEqual(['l-david']);
  });

  it('making the fee note due writes no wait', async () => {
    const world = theWorldWithTheLitigationDaily();
    const prisma = thePrismaFor(world);
    prisma.groundDependency.findMany = jest.fn(async () => []);
    prisma.groundDependency.updateMany = jest.fn(async () => ({ count: 0 }));
    for (const [, n] of MUCHEMI_LITIGATION_SESSIONS) {
      for (const c of world.checkIns.filter((x: any) => x.groundId === MUCHEMI_LITIGATION.id && x.sessionNumber === n)) {
        await fileTheFeeNotesDueOnAnEvent({ prisma }, { groundId: MUCHEMI_LITIGATION.id, checkInId: c.id });
      }
    }
    expect(prisma.groundDependency.updateMany).not.toHaveBeenCalled();
  });

  it('once it has ended, Njeri\'s "Your week" no longer says she is waiting for the hearing date to be set', () => {
    const rows = [
      { what: 'the hearing date to be set', clearedAt: new Date('2026-10-14T08:06:33Z') },
      { what: 'the KES 120,000 from Baraka Hardware for FN-006', clearedAt: null },
    ];
    const open = rows.filter((w) => !w.clearedAt).map((w) => ({ what: w.what, from: null }));
    const { lines } = anEmailAsRead(theirWeekInWords('Njeri', { kept: null, open: [], waitingOnYou: [], waitingOn: open } as any, 'https://app.test/work')!);
    expect(lines.join(' ')).not.toContain('the hearing date to be set');
    expect(lines).toContain('You’re waiting for the KES 120,000 from Baraka Hardware for FN-006.');
  });
});
