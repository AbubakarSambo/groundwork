import { dependenciesOverTime, withTheWaitsAsTheyStandNow, theCommitmentsAsThePromisesStand, theOnesStillOpen, type ADependencyOverTime, type WhatTheRecordShowsOverTime } from './what-the-record-shows-over-time';
import { theAccountOf } from '../account/the-account';
import type { AnAccountsReader } from '../account/the-account-for-this-reader';
import { labelsForParties } from './party-labels';
import { cleanText } from './what-the-record-actually-holds';
import { whenItWas } from '../../common/a-date-reads-the-same-everywhere';
import { theDayZone } from '../../common/the-organisations-own-day';
import { theRoundOn, inTheTeamsSession } from '../grounds/this-sessions-count';

/**
 * THE WAITS, AS WHAT THE RECORD SHOWS SAYS THEM, FROM THE WAIT TABLE AS IT STANDS (fix plan 15, U2; D-12-R14-02, D-12-R15-02). Read by the
 * report as it is written and by every reader of what the record shows when it is served (`withTheWaitsNow`: the board, the report, the
 * lead's and each person's), so a wait cleared, moved or written after the report reads the same on every page. In labels, as the report's
 * own sentences are: names go in when served, through the report's door.
 */
export async function theWaitsOverTime(prisma: any, groundId: string, labelOf: (id: string | null) => string, sessionsSoFar: number): Promise<ADependencyOverTime[]> {
  const [rows, checkIns, theRound] = await Promise.all([
    Promise.resolve(prisma?.groundDependency?.findMany?.({
      where: { groundId },
      orderBy: { createdAt: 'asc' },
      select: { what: true, fromParticipantId: true, onParticipantId: true, onLabel: true, status: true, escalatedAt: true, triedSaid: true, triedSaidAt: true, takenFurther: true, createdAt: true, sourceCheckInId: true },
    })).then((r: any) => r ?? []).catch(() => [] as any[]),
    Promise.resolve(prisma?.checkIn?.findMany?.({ where: { groundId }, select: { id: true, participantId: true, sessionNumber: true } })).then((r: any) => r ?? []).catch(() => [] as any[]),
    theRoundOn(prisma, groundId).catch(() => null),
  ]);
  /* The check-in the wait was raised in (sourceCheckInId), in the team's numbering. It took its person's first check-in, so a wait raised today
     read as having stood since they joined (29 December 2026). A wait raised outside a check-in has none, and no length is said of it. */
  const sessionOf = new Map((checkIns as any[]).map((c) => [c.id, typeof c.sessionNumber === 'number' && theRound ? inTheTeamsSession(theRound, c.participantId, c.sessionNumber) : c.sessionNumber]));
  return dependenciesOverTime((rows as any[]).map((d) => ({ ...d, statedInSession: sessionOf.get(d.sourceCheckInId) ?? null })), labelOf, sessionsSoFar);
}

/** What the record shows, with the waits as they stand now in place of any kept with the report. In labels, before names go in. */
export async function withTheWaitsNow<T extends Partial<WhatTheRecordShowsOverTime> | null | undefined>(prisma: any, groundId: string, overTime: T, reader: AnAccountsReader | null = null): Promise<T> {
  if (!overTime || typeof overTime !== 'object') return overTime;
  const parties = await Promise.resolve(prisma?.groundParticipant?.findMany?.({
    where: { groundId },
    orderBy: { createdAt: 'asc' },
    select: { id: true, partyType: true, createdAt: true, roleAsDescribed: true, managingOnly: true, leftAt: true, nameGiven: true, organisationGiven: true, remitAsGiven: true, user: { select: { firstName: true, lastName: true } } },
  })).catch(() => null);
  if (!Array.isArray(parties) || !parties.length) return overTime;
  const labelById = labelsForParties(parties as any);
  const labelOf = (id: string | null) => (id ? labelById.get(id) ?? 'a party' : 'nobody named');
  const sessionsSoFar = (await theRoundOn(prisma, groundId).catch(() => null))?.clock.currentSession ?? (overTime as any).sessions ?? 1;
  const waits = await theWaitsOverTime(prisma, groundId, labelOf, sessionsSoFar).catch(() => null);
  const now = waits ? withTheWaitsAsTheyStandNow(overTime, waits) : overTime;
  /* And each promise as it stands, so the report says what the board says of it (fix round 29, CA: D-02-R29-01). Who settled it is a label
     here, as the report's other sentences are, and is named when served. */
  const promises = Array.isArray((now as any).commitments) ? await theAccountOf(prisma, groundId).then((a) => a.promises).catch(() => null) : null;
  if (!promises) return now;
  /* And what was last said of one still open, the line the board says (1 January 2027: the report said "Nobody has said yet whether it happened"
     of a fifth email the board said was not sent). Whoever runs the check-in reads the words, and each person their own. An admin outside it
     reads who spoke and when, and never the words. */
  const saidHappened = new Map(promises.flatMap((p) => {
    const line = p.saidHappened;
    if (!line || !reader) return [];
    const theirs = !!reader.participantId && line.participantId === reader.participantId;
    const words = reader.runsIt || theirs;
    return words || reader.outside ? [[p.id, {
      who: theirs ? 'You' : labelOf(line.participantId), day: whenItWas(line.createdAt, 'dayAndMonthLong', theDayZone()),
      words: words ? cleanText(line.text) : null, saidWordForWord: words && line.saidWordForWord === true,
    }] as const] : [];
  }));
  const commitments = theCommitmentsAsThePromisesStand((now as any).commitments, promises.map((p) => ({ ...p, settledByWho: p.settledByParticipantId ? labelOf(p.settledByParticipantId) : null })), sessionsSoFar, { saidHappened });
  const said = new Set(((now as any).commitments as any[]).map((c) => c?.say));
  return { ...now, commitments, stillOpen: [...((now as any).stillOpen ?? []).filter((l: string) => !said.has(l)), ...theOnesStillOpen(commitments).slice(0, 10).map((c) => c.say)] } as T;
}

/** A ground whose stored report is about to be served, with the waits in what the record shows as they stand now. Still in labels. */
export async function aGroundWithTheWaitsNow<G extends { id: string; report?: any }>(prisma: any, ground: G): Promise<G> {
  if (!ground?.report?.overTime) return ground;
  return { ...ground, report: { ...ground.report, overTime: await withTheWaitsNow(prisma, ground.id, ground.report.overTime) } };
}
