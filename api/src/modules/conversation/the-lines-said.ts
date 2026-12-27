import { theLinesThisReaderMayRead, type ALineReader } from './who-may-read-a-line';
import { theThingsEachPersonProved } from '../board/the-proof-on-each-item';
import { withoutRepeats } from '../board/reads';

/**
 * THE LINES SAID, THE ONE COUNT OF WHAT PEOPLE SAID (fix plan 16, V2: D-02-R16-07, D-03-R16-01, D-12-R16-04).
 *
 * D2U2's weekly report said "people said 282 things" while its own sentences about each person added up to 95, the board said "97 lines
 * taken from what you said", and the record held 106 lines nobody had replaced. R4-03's said 11 against its own 9. Each sentence counted
 * its own set: every reading of every check-in, lines a later word replaced, or the board's lines without its restatements.
 *
 * A line said is a record line, not disputed and not replaced by a later word of the person who said it, that this reader may read
 * (theLinesThisReaderMayRead), said in the window where one is given, and not a restatement of their earlier line (withoutRepeats).
 * Every sentence that says how much people said counts these, and every sentence that says how much of it is proved says it as the
 * lines among these that belong to a thing proved (theThingsProved).
 */
export interface ALineSaid {
  id: string;
  participantId: string | null;
  text: string;
  type: string | null;
  recallBased: boolean | null;
  saidWordForWord: boolean | null;
  createdAt: Date;
  checkInId: string | null;
  sessionNumber: number | null;
  /** Whom it is about and how it stands, for the one rule of who may read it (mayReadTheLine). */
  aboutParticipantId?: string | null;
  standing?: string | null;
  /** For words no read holds yet: what Groundwork asked just before, which they answer (recording 10, F2.6). */
  answering?: string | null;
}

/** Whose lines: a check-in's, as this reader may read them, in a window, or in these sessions' check-ins (a session's report) where given. */
export interface TheLinesAskedFor { groundId: string; reader: ALineReader; whoSeesTargets?: string | null; since?: Date | null; until?: Date | null; checkInIds?: readonly string[] }

/**
 * EVERY LINE SAID, A RESTATEMENT AMONG THEM: where one line is looked up by its id or its words. A deal written down from a restatement lost
 * its line when it was looked up among the lines counted, so the board gave Baraka's deal to Rukia and said nobody had said it (27 December).
 */
export async function everyLineSaid(
  prisma: any,
  o: TheLinesAskedFor,
): Promise<ALineSaid[]> {
  const createdAt = o.since || o.until ? { createdAt: { ...(o.since ? { gte: o.since } : {}), ...(o.until ? { lte: o.until } : {}) } } : {};
  const rows: any[] = ((await Promise.resolve(prisma?.recordEntry?.findMany?.({
    where: { participant: { groundId: o.groundId }, disputedAt: null, ...createdAt, ...(o.checkInIds ? { checkInId: { in: [...o.checkInIds] } } : {}), ...theLinesThisReaderMayRead(o.reader, o.whoSeesTargets) },
    select: { id: true, participantId: true, text: true, type: true, recallBased: true, saidWordForWord: true, createdAt: true, checkInId: true, aboutParticipantId: true, standing: true, checkIn: { select: { sessionNumber: true } } },
    orderBy: { createdAt: 'asc' },
  })).catch(() => [])) ?? []) as any[];
  return rows.map((r) => ({
    id: String(r.id), participantId: r.participantId ? String(r.participantId) : null, text: String(r.text ?? ''), type: r.type ?? null, recallBased: r.recallBased ?? null,
    saidWordForWord: r.saidWordForWord ?? null, createdAt: new Date(r.createdAt ?? 0), checkInId: r.checkInId ?? null,
    sessionNumber: typeof r.checkIn?.sessionNumber === 'number' ? r.checkIn.sessionNumber : null,
    aboutParticipantId: r.aboutParticipantId ?? null, standing: r.standing ?? null,
  }));
}

/** The lines to count or list: a restatement of something they said before is not said again (withoutRepeats, the board's own rule for its
    evidence), so the board and the week drop the same lines. */
export const theLinesToCount = (every: readonly ALineSaid[]): ALineSaid[] =>
  withoutRepeats(every.map((l) => ({ ...l, participantId: l.participantId ?? '' }))).map((l) => ({ ...l, participantId: l.participantId || null }));

export const theLinesSaid = async (prisma: any, o: TheLinesAskedFor): Promise<ALineSaid[]> => theLinesToCount(await everyLineSaid(prisma, o));

/** How many lines were said, and how many of them are proved: a person's line that is one of the lines of a thing they proved (theThingsEachPersonProved). */
export interface WhatIsProved { said: number; proved: number; byPerson: Map<string, { said: number; proved: number }> }

export async function whatIsProvedOfTheLinesSaid(
  prisma: any,
  o: TheLinesAskedFor,
  lines?: readonly ALineSaid[],
): Promise<WhatIsProved> {
  const said = lines ?? await theLinesSaid(prisma, o);
  const things = await theThingsEachPersonProved(prisma, o.groundId, { since: o.since ?? null, until: o.until ?? null }).catch(() => new Map<string, string[][]>());
  const byPerson = new Map<string, { said: number; proved: number }>();
  for (const l of said) {
    const pid = l.participantId ?? '';
    const p = byPerson.get(pid) ?? { said: 0, proved: 0 };
    p.said += 1;
    byPerson.set(pid, p);
  }
  /* A line said is proved where it is one of the lines of a thing its person proved (fix plan 17, W3: D-12-R17-01). The sentence counts
     lines on both sides: it counted things proved over lines said, so S3-12 read "4 of the 54" where 17 of the 54 lines have a document. */
  for (const [pid, p] of byPerson) {
    const provedIds = new Set((things.get(pid) ?? []).flat());
    p.proved = said.filter((l) => (l.participantId ?? '') === pid && provedIds.has(l.id)).length;
  }
  const sum = (k: 'said' | 'proved') => [...byPerson.values()].reduce((a, p) => a + p[k], 0);
  return { said: sum('said'), proved: sum('proved'), byPerson };
}

/**
 * THE LINE THAT SETTLED A PROMISE, where their own words did (fix round 25, cause A): in the check-in the words were said in, by the promise's
 * maker, holding those words. Its day is when the words were said, which a reader gives them (fix round 28: settledAt is the day it was done).
 */
export function theLineThatSettledIt<L extends Pick<ALineSaid, 'checkInId' | 'participantId' | 'text'>>(
  p: { settledWords?: string | null; settledInCheckInId?: string | null; participantId?: string | null },
  lines: readonly L[],
): L | null {
  if (!p.settledWords || !p.settledInCheckInId) return null;
  return lines.find((l) => l.checkInId === p.settledInCheckInId && l.participantId === p.participantId && l.text.includes(String(p.settledWords).trim())) ?? null;
}
