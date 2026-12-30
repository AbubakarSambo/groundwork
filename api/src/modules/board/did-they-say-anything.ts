/**
 * DID THIS PERSON SAY ANYTHING TO THIS CHECK-IN WHILE THIS SESSION WAS THE ONE TO ANSWER? The one owner of that question.
 *
 * "Missed" was counted one session at a time: a session the clock closed with no typed turn of theirs in it was a miss. So somebody who
 * answered on another session of the same check-in, or sent a file or a forward instead of typing, was missed. On 30 November Ebele read
 * "Zainab has missed 4 of the last 4 check-ins on "Federal Government liaison". Speak to Zainab this week." when Zainab had sent letters
 * and voice notes, and "Musa hasn't checked in the last 2 times the check-in opened ... so call Musa." when Musa had sent his updates
 * between sessions, which pulled the next session open early and went on that one (Halden quarter test, run 2).
 *
 * The rule: a session of theirs counts as missed only if they sent nothing at all to that check-in in its window. The window runs from
 * when the session opened until the next session of theirs opened or it closed, whichever was later. Anything counts: a turn of theirs
 * on any of their sessions of the check-in, a document or file they added to it, or a forward kept on it. A session opened by what they
 * sent opens in the same moment as their message, so the minute it opened is still part of the window before it.
 *
 * How every reader gets it: where the sessions are read, `withWhatEachPersonSent` marks each session that holds no turn of theirs with
 * `sentInItsWindowAt`, the first moment they sent something in its window. The readers of "did they answer" (a-day-they-checked-in's
 * theyAnsweredIn, an-answer-includes-a-refusal's wasAQuietClose, and the missed count in missed-check-ins) read that mark, so a session
 * marked is answered on every surface that read its sessions through here. Nothing else decides it.
 */

const A_MINUTE = 60_000;

export interface ASessionWithAWindow {
  participantId?: string | null;
  sessionNumber?: number | null;
  isSetup?: boolean | null;
  availableFrom?: Date | string | null;
  createdAt?: Date | string | null;
  completedAt?: Date | string | null;
  /** Their first turn in it, if any, where it was read. */
  turns?: unknown[] | null;
  /** Set here: the first moment they sent anything to the check-in in this session's window, on a session with no turn of theirs. */
  sentInItsWindowAt?: Date | null;
}

const at = (d: Date | string | null | undefined): Date | null => {
  if (!d) return null;
  const x = new Date(d);
  return Number.isNaN(x.getTime()) ? null : x;
};
const openedAt = (s: ASessionWithAWindow): Date | null => at(s.availableFrom) ?? at(s.createdAt);

/** The window of one session among their own: from its opening until the next of theirs opened or it closed, whichever was later. Null `to` is still open. */
export function theWindowOf(s: ASessionWithAWindow, theirs: readonly ASessionWithAWindow[]): { from: Date | null; to: Date | null } {
  const from = openedAt(s);
  const next = theirs
    .filter((o) => o !== s && !o.isSetup && Number(o.sessionNumber ?? 0) > Number(s.sessionNumber ?? 0))
    .map(openedAt)
    .filter((d): d is Date => !!d)
    .sort((a, b) => a.getTime() - b.getTime())[0] ?? null;
  const closed = at(s.completedAt);
  const ends = [next, closed].filter((d): d is Date => !!d);
  return { from, to: ends.length ? new Date(Math.max(...ends.map((d) => d.getTime()))) : null };
}

/** The first thing they sent in a window, or null when they sent nothing in it. */
export function theFirstThingSentIn(window: { from: Date | null; to: Date | null }, sent: readonly (Date | string)[], now: Date): Date | null {
  if (!window.from) return null;
  const until = (window.to ?? now).getTime() + A_MINUTE;
  const inIt = sent.map(at).filter((d): d is Date => !!d && d.getTime() >= window.from!.getTime() && d.getTime() <= until && d.getTime() <= now.getTime());
  return inIt.length ? new Date(Math.min(...inIt.map((d) => d.getTime()))) : null;
}

/** One person's sessions of one check-in, each with no turn of theirs marked with the first thing they sent in its window. */
export function withWhatTheySent<T extends ASessionWithAWindow>(theirs: readonly T[], sent: readonly (Date | string)[], now: Date = new Date()): T[] {
  if (!sent.length) return [...theirs];
  return theirs.map((s) => {
    if (s.isSetup || (Array.isArray(s.turns) && s.turns.length > 0)) return s;
    const first = theFirstThingSentIn(theWindowOf(s, theirs), sent, now);
    return first ? { ...s, sentInItsWindowAt: first } : s;
  });
}

/**
 * Everything each person sent to these check-ins, as moments, by participant id: their turns on any session that is not the set-up
 * conversation, the documents they added, and the forwards kept on one of their sessions. Only when, never what: nothing anybody said
 * is read here.
 */
export async function whatEachPersonSent(prisma: any, groundIds: readonly string[]): Promise<Map<string, Date[]>> {
  const out = new Map<string, Date[]>();
  const ids = [...new Set(groundIds.filter(Boolean))];
  if (!ids.length) return out;
  const add = (pid: string | null | undefined, when: Date | string | null | undefined) => {
    const d = at(when);
    if (!pid || !d) return;
    out.set(pid, [...(out.get(pid) ?? []), d]);
  };
  const quietly = async <R>(read: () => Promise<R> | undefined): Promise<R | []> => ((await Promise.resolve().then(read).catch(() => [])) ?? []) as R | [];
  const [turns, documents, forwards] = await Promise.all([
    quietly(() => prisma?.conversationTurn?.findMany?.({ where: { role: 'PERSON', checkIn: { groundId: { in: ids }, isSetup: false } }, select: { createdAt: true, checkIn: { select: { participantId: true } } } })),
    quietly(() => prisma?.groundDocument?.findMany?.({ where: { groundId: { in: ids }, participantId: { not: null } }, select: { participantId: true, createdAt: true } })),
    quietly(() => prisma?.inboundForward?.findMany?.({ where: { status: 'KEPT', groundId: { in: ids }, checkInId: { not: null } }, select: { checkInId: true, receivedAt: true } })),
  ]);
  for (const t of turns as any[]) add(t?.checkIn?.participantId, t?.createdAt);
  for (const d of documents as any[]) add(d?.participantId, d?.createdAt);
  const forwardsOn = [...new Set((forwards as any[]).map((f) => f?.checkInId).filter(Boolean))];
  if (forwardsOn.length) {
    const whose = new Map(((await quietly(() => prisma?.checkIn?.findMany?.({ where: { id: { in: forwardsOn } }, select: { id: true, participantId: true } }))) as any[]).map((c) => [c.id, c.participantId]));
    for (const f of forwards as any[]) add(whose.get(f?.checkInId), f?.receivedAt);
  }
  return out;
}

/**
 * Sessions read across these check-ins (each with its `participantId`), each marked from what its person sent (`whatEachPersonSent`). The
 * one way sessions are marked for "did they answer": the session's one count (grounds/this-sessions-count.ts) marks its rows here, and so
 * does every reader of "missed" through `withWhatEachPersonSent`.
 */
export function markedWithWhatEachSent<T extends ASessionWithAWindow & { participantId?: string | null }>(
  rows: readonly T[], sent: ReadonlyMap<string, readonly (Date | string)[]> | null | undefined, now: Date = new Date(),
): T[] {
  if (!sent?.size) return [...rows];
  /* A participant id belongs to one check-in, so one person's rows here are their sessions of one check-in. */
  const byPerson = new Map<string, T[]>();
  for (const r of rows) byPerson.set(String(r.participantId ?? ''), [...(byPerson.get(String(r.participantId ?? '')) ?? []), r]);
  const marked = new Map<T, T>();
  for (const [pid, theirs] of byPerson) {
    const out = withWhatTheySent(theirs, sent.get(pid) ?? [], now);
    theirs.forEach((r, i) => marked.set(r, out[i]));
  }
  return rows.map((r) => marked.get(r) ?? r);
}

/** The same, reading what each person sent from the database. */
export async function withWhatEachPersonSent<T extends ASessionWithAWindow & { participantId?: string | null; groundId?: string | null }>(
  prisma: any, groundIds: readonly string[], rows: readonly T[], now: Date = new Date(),
): Promise<T[]> {
  return markedWithWhatEachSent(rows, await whatEachPersonSent(prisma, groundIds).catch(() => new Map<string, Date[]>()), now);
}
