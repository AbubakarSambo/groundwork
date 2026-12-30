import { PartyType } from '@prisma/client';
import { whatWasDone, type AWrite } from './what-was-done';
import { theRoundOn } from '../grounds/this-sessions-count';

/**
 * "PLEASE FOLLOW UP WITH THE PEOPLE WHO HAVEN'T RESPONDED" (Ebele's Halden office, 23 November 2026). She asked it in Ask and was answered with a
 * report's opening, asking her to forward documents herself: "I don't want to spend my time chasing people." Now the model reads the request
 * (kind `follow_up`), and Groundwork says back who on the check-ins she runs still owes an answer, by check-in, and asks once. Only her yes sends,
 * because a message to somebody is sent only on a person's own yes (Ask's rule; CLAUDE.md rule 4). Each reminder is the board's own nudge
 * (engagement/the-leads-own-nudge.ts): one channel, at most one a person a day, quiet hours, STOP and leave respected, from her by name.
 */
export const FOLLOW_UP_KIND = 'follow_up_the_team';
const ENDED = ['RESOLVED', 'CLOSED', 'STALLED', 'ARCHIVED', 'DELETED', 'CANCELLED'];

export interface SomebodyToFollowUp { groundId: string; participantId: string; name: string; label: string }

/**
 * Who on the check-ins this lead runs still owes an answer: the one count of the round (grounds/this-sessions-count.ts, R4) waits on them in
 * the team's session, and nothing of theirs is in it yet. Somebody who has started (said something or sent a file in it: Ebele's Finance team
 * sent their reconciliations and was still listed as not having responded), is away, has not been let in or has not joined is not chased.
 */
export async function whoStillOwesAnAnswer(prisma: any, organizationId: string, leadUserId: string): Promise<SomebodyToFollowUp[]> {
  const grounds: any[] = (await prisma.ground.findMany({
    where: { organizationId, initiatorId: leadUserId },
    select: { id: true, label: true, status: true, participants: { select: { id: true, userId: true, partyType: true, nameGiven: true, email: true, leftAt: true, managingOnly: true, user: { select: { firstName: true, lastName: true } } } } },
  }).catch(() => [])) ?? [];
  const out: SomebodyToFollowUp[] = [];
  for (const g of grounds.filter((x) => !ENDED.includes(String(x.status)))) {
    const people = (g.participants ?? []).filter((p: any) => p.partyType !== PartyType.INITIATOR && p.userId !== leadUserId && !p.leftAt && !p.managingOnly);
    if (!people.length) continue;
    const round = await theRoundOn(prisma, g.id).catch(() => null);
    const thisRound = round?.bySession[round.clock.currentSession];
    const owing = new Set((thisRound?.notYet ?? []).filter((id) => !thisRound!.started.includes(id) && !thisRound!.notJoined.includes(id)));
    for (const p of people.filter((x: any) => owing.has(x.id))) {
      const name = [p.user?.firstName, p.user?.lastName].filter(Boolean).join(' ').trim() || p.nameGiven || String(p.email ?? '').split('@')[0];
      out.push({ groundId: g.id, participantId: p.id, name, label: String(g.label ?? 'a check-in') });
    }
  }
  return out;
}

const aList = (xs: string[]) => (xs.length <= 1 ? xs.join('') : `${xs.slice(0, -1).join(', ')} and ${xs[xs.length - 1]}`);

/** The say-back: who, by check-in, and the one question. */
export function theFollowUpSaidBack(people: SomebodyToFollowUp[]): string {
  if (!people.length) return 'Everybody on the check-ins you run has answered what is open, so there is nobody to remind right now.';
  const byLabel = new Map<string, string[]>();
  for (const p of people) byLabel.set(p.label, [...(byLabel.get(p.label) ?? []), p.name]);
  const lines = [...byLabel.entries()].map(([label, names]) => `On ${label}, ${aList(names)} ${names.length === 1 ? 'has' : 'have'} not answered yet.`);
  return `${lines.join(' ')}\n\nShall I send each of them a reminder from you now? Each gets one message, on WhatsApp where they use it and otherwise by email, and nobody gets more than one today.`;
}

/** What became of each reminder, in one short paragraph. */
export function whatBecameOfTheReminders(results: { name: string; says: string; nudged: boolean; channel?: string | null }[]): string {
  /* Said sent only from what each nudge handed back (what-was-done.ts): a reminder that did not go is said with its reason. */
  const sent = results.filter((r) => r.nudged);
  const writes: AWrite[] = [
    sent.length ? { kind: 'written', wrote: sent.map((r) => r.name).join(', '), says: `I sent a reminder to ${aList(sent.map((r) => `${r.name}${r.channel ? ` by ${r.channel === 'whatsapp' ? 'WhatsApp' : 'email'}` : ''}`))}.` } : { kind: 'not written', why: 'I could not send any reminder.' },
    ...results.filter((r) => !r.nudged).map((r): AWrite => ({ kind: 'not written', why: r.says })),
  ];
  return `${whatWasDone(writes)} You can ask me who is still outstanding at any time.`;
}
