import { STAGE_DONE } from '../board/an-offices-open-items';
import { theRoundOn, type TheRound } from '../grounds/this-sessions-count';

/**
 * A CHECK-IN THAT HAS RUN ITS COURSE (Hafsah's list, gap B).
 *
 * Nothing used to suggest ending a check-in. A check-in whose work was all done, or that nobody answered any more, ran on until its
 * deadline warning or the automatic STALLED, and the lead was only ever told to ask people again. Now her morning says, under what needs
 * her, one plain sentence when the record shows it has run its course, and offers the step. It never ends anything: ending is hers, with
 * "End early with a last check-in" on People and setup.
 *
 * Read from the record, two ways:
 *   - everything it set out to track is done: it tracks items, and every one of them (none folded into another) is at the Done stage;
 *   - nobody has answered it in its last three rounds: the three latest rounds that are over (a later round has begun, or everybody it
 *     counts is done with it) have no answer from anybody it counts, by the one count of the round. A round still open today is not
 *     counted against them.
 */

/** How long three rounds are, in the check-in's own rhythm. */
const THREE_ROUNDS: Record<string, string> = { WEEKLY: 'for three weeks', FORTNIGHTLY: 'for six weeks', MONTHLY: 'for three months' };

const ITS_TIME_IS_OVER = ['RESOLVED', 'STALLED', 'CLOSED', 'AWAITING_APPROVAL', 'AWAITING_LEAD'];

export function nobodyAnsweredSaid(label: string, cadence: string | null | undefined): string {
  const name = `"${String(label ?? '').replace(/["“”]/g, '').trim()}"`;
  const howLong = THREE_ROUNDS[String(cadence ?? '').toUpperCase()];
  const first = howLong ? `Nobody has answered ${name} ${howLong}.` : `Nobody has answered any of the last three check-ins of ${name}.`;
  return `${first} If it is no longer needed, you can end it on the People page, or tell me who should be asked instead.`;
}

export function everythingDoneSaid(label: string): string {
  const name = `"${String(label ?? '').replace(/["“”]/g, '').trim()}"`;
  return `Everything ${name} set out to track is done. You can end it on the People page, or keep it running if there is more to come.`;
}

/** Every item it tracks is done, and it tracks at least one. */
export function everythingItTracksIsDone(items: { stage?: string | null }[]): boolean {
  return items.length > 0 && items.every((i) => i.stage === STAGE_DONE);
}

/**
 * Nobody answered any of the three latest rounds that are over, by the one count of the round (grounds/this-sessions-count.ts, R4): a round
 * is over once a later one has begun, or everybody it counts is done with it; somebody with an answer of theirs in it has answered it. A
 * round still open today is not counted against them, and fewer than three rounds over says nothing. Nor does a round somebody is answering now: the
 * check-in is in use again (27 December Busara recording: Faraja read "Nobody has answered" minutes after answering).
 */
export function nobodyAnsweredTheLastThree(round: Pick<TheRound, 'bySession' | 'clock'>): boolean {
  const used = (s: { answered: unknown[]; started: unknown[] }) => s.answered.length > 0 || s.started.length > 0;
  const over = Object.values(round.bySession)
    .filter((s) => s.onTheCheckIn.length && (s.sessionNumber < round.clock.currentSession || !s.notYet.length))
    .sort((a, b) => a.sessionNumber - b.sessionNumber);
  const lastThree = over.slice(-3);
  const since = lastThree[0]?.sessionNumber;
  return lastThree.length === 3 && !Object.values(round.bySession).some((s) => s.sessionNumber >= since && used(s));
}

/** The one line for the lead's morning, or none while the check-in is still in use. */
export async function aCheckInThatHasRunItsCourse(prisma: any, groundId: string, now: Date): Promise<string | null> {
  const ground: any = await Promise.resolve(prisma?.ground?.findUnique?.({
    where: { id: groundId },
    select: { id: true, label: true, status: true, cadence: true },
  })).catch(() => null);
  if (!ground || ITS_TIME_IS_OVER.includes(String(ground.status ?? '').toUpperCase())) return null;
  const items: any[] = ((await Promise.resolve(prisma?.workItem?.findMany?.({ where: { groundId }, select: { stage: true } })).catch(() => [])) ?? []) as any[];
  if (everythingItTracksIsDone(items)) return everythingDoneSaid(ground.label);
  const round = await theRoundOn(prisma, groundId, { now }).catch(() => null);
  return round && nobodyAnsweredTheLastThree(round) ? nobodyAnsweredSaid(ground.label, ground.cadence) : null;
}
