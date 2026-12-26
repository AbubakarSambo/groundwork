/**
 * WHO IS NOT LET IN YET (screens requests 85 and 95, decision 77). The board, Today, every count and every sweep ask the one reader
 * below, so they can never disagree about who is meant.
 */
/*
 * NOT LET IN YET, AND SO NOT COUNTED (decision 77, 2 October 2026). In Hafsah's words: "A person an
 * admin hasn't let in yet is left out of both the 'N of M have answered' count and the count that
 * decides when a session closes. They are shown separately as waiting to be let in."
 *
 * "Not let in yet" is a place held at the organisation's door with a request for an admin's yes (whoIsNotLetInYet below): still waiting
 * for an admin, or declined by one.
 * Either way they cannot answer, so no count waits on them. Once an admin lets them in the hold is
 * cleared and they are counted again, from that moment, with no other change.
 *
 * Every count and the rule that closes a session ask THIS: the pure `isNotLetInYet` for rows that
 * already carry the hold, and `whoIsNotLetInYet` where only ids are in hand.
 */

/** Held at the organisation's door: a row the one reader below marked `notLetIn`. */
export function isHeldAtTheDoor(p: any): boolean {
  return p?.notLetIn === true;
}

/**
 * NOT IN YET, SO NOT COUNTED: held at the door, or invited and not joined yet (`notJoinedYet`, marked by a
 * reader that asked invited-not-joined-yet.ts; decision 8 redone, night run 3). Every count that leaves out
 * somebody not let in leaves them out too, so "N of M checked in" never counts somebody who never came in.
 */
export function isNotLetInYet(p: any): boolean {
  return isHeldAtTheDoor(p) || p?.notJoinedYet === true;
}

export interface NotLetInYet {
  /** An admin said no, rather than not deciding yet. */
  declined: boolean;
  decidedByUserId: string | null;
  decidedAt: Date | null;
  /** When they were asked about, which starts their week to be let in; null for a hold with no request. */
  askedAt: Date | null;
}

/**
 * Of these participants, who is not let in yet, by participant id, and whether an admin declined them. THE ONE READ OF WAITING AT THE
 * DOOR (third review, item 6): their place in the check-in's organisation held, with a request for an admin's yes, still waiting or
 * declined, as waitingForAnAdminsYesIn reads it. Never the old account-wide flag. Somebody held only for a seat (an admin said yes, the plan
 * had no room) has no request open, and is not at the door.
 */
export async function whoIsNotLetInYet(
  prisma: any,
  participants: { id: string; userId?: string | null; notLetIn?: boolean; ground?: any }[],
  organizationId?: string | null,
): Promise<Map<string, NotLetInYet>> {
  const out = new Map<string, NotLetInYet>();
  const rows = (participants ?? []).filter((p) => !!p?.id);
  const userIds = [...new Set(rows.map((p) => p.userId).filter((x): x is string => !!x))];
  const orgId = organizationId
    ?? rows.find((p) => p.ground?.organizationId)?.ground?.organizationId
    /* Where only the rows are in hand, the check-in's organisation is read from the first of them. */
    ?? (rows.length ? (await Promise.resolve().then(() => prisma.groundParticipant.findUnique({ where: { id: rows[0].id }, select: { ground: { select: { organizationId: true } } } })).catch(() => null))?.ground?.organizationId : null)
    ?? null;
  /* Somebody invited who has not opened their invitation yet has no sign-in on their row, but the one owner of a place made their sign-in
     and held their place the day they were added: they are found by the address on their row, read here by its id, so no caller has to
     remember to select it (group C fourth and fifth reviews). */
  const noSignIn = rows.filter((p) => !p.userId).map((p) => p.id);
  const addressed: any[] = orgId && noSignIn.length
    ? (await Promise.resolve().then(() => prisma.groundParticipant.findMany({ where: { id: { in: noSignIn } }, select: { id: true, email: true } })).catch(() => [])) ?? []
    : [];
  const addressOf = new Map<string, string>(addressed.filter((r) => r?.email && noSignIn.includes(r.id)).map((r) => [r.id, String(r.email).trim().toLowerCase()]));
  const emails = [...new Set(addressOf.values())];
  const heldOf = (where: object) => Promise.resolve()
    .then(() => prisma.organizationMembership.findMany({ where: { organizationId: orgId, heldForASeat: true, ...where }, select: { userId: true, user: { select: { email: true } } } }))
    .catch(() => []);
  const held: any[] = orgId ? [
    ...((userIds.length ? await heldOf({ userId: { in: userIds } }) : []) ?? []),
    ...((emails.length ? await heldOf({ user: { email: { in: emails } } }) : []) ?? []),
  ] : [];
  const heldHere: string[] = held.map((m) => m.userId);
  const userByEmail = new Map<string, string>(held.filter((m) => m.user?.email).map((m) => [String(m.user.email).trim().toLowerCase(), m.userId]));
  const asked = new Map<string, NotLetInYet>();
  if (orgId && heldHere.length) {
    const requests: any[] = (await Promise.resolve().then(() => prisma.membershipRequest.findMany({
      where: { organizationId: orgId, userId: { in: heldHere } },
      orderBy: { createdAt: 'desc' },
      select: { userId: true, status: true, decidedByUserId: true, decidedAt: true, createdAt: true },
    })).catch(() => [])) ?? [];
    for (const r of requests) {
      if (asked.has(r.userId) || (r.status !== 'PENDING' && r.status !== 'DECLINED')) continue;
      asked.set(r.userId, { declined: r.status === 'DECLINED', decidedByUserId: r.decidedByUserId ?? null, decidedAt: r.decidedAt ?? null, askedAt: r.createdAt ?? null });
    }
  }
  for (const p of rows) {
    const who = p.userId ?? userByEmail.get(addressOf.get(p.id) ?? '');
    const a = who ? asked.get(who) : undefined;
    if (a) out.set(p.id, a);
    else if (isHeldAtTheDoor(p)) out.set(p.id, { declined: false, decidedByUserId: null, decidedAt: null, askedAt: null });
  }
  /*
   * SOMEBODY WHO HAS CHECKED IN IS IN (20-day run, D-02-R15-04; decided for the client, 21 December). The admin's yes of 11 December still
   * decides who may come in, but Otieno answered his first check-in and Achieng's Today still said "Otieno Barasa is waiting for an admin to
   * let them in", and her mail that he had checked in was held behind the same door. Whoever has replied in a check-in has an answer on
   * record, so no page, count or mail treats them as waiting at the door.
   */
  if (out.size) {
    const answered: any[] = (await Promise.resolve().then(() => prisma.checkIn.findMany({
      where: { participantId: { in: [...out.keys()] }, isSetup: false, turns: { some: { role: 'PERSON' } } },
      select: { participantId: true, isSetup: true, turns: { where: { role: 'PERSON' }, select: { id: true }, take: 1 } },
    })).catch(() => [])) ?? [];
    /* Kept by the same rule as asked, so the answer never rests on how the query was read. */
    for (const c of answered) if (out.has(c.participantId) && !c.isSetup && Array.isArray(c.turns) && c.turns.length > 0) out.delete(c.participantId);
  }
  return out;
}

/** The same rows, each marked `notLetIn: true` where they are not let in yet, so the counting predicates leave them out. */
export function markedNotLetIn<T extends { id: string }>(participants: T[], notLetIn: Map<string, unknown> | Set<string>): (T & { notLetIn?: boolean })[] {
  return (participants ?? []).map((p) => (notLetIn.has(p.id) ? { ...p, notLetIn: true } : p));
}

/**
 * THE SAME ROWS, MARKED BY THE ONE READER AT THE DOOR, for a reader that holds rows of several check-ins at once (a sweep, a nudge, a
 * letter). Grouped by each row's organisation (`organizationId` given, else the row's `ground.organizationId`), so nobody is read against
 * another organisation's door. A read that fails marks nobody from that organisation and leaves the rest as they were.
 */
export async function withWhoIsNotLetInMarked<T extends { id: string; userId?: string | null; ground?: any; notLetIn?: boolean }>(
  prisma: any,
  rows: T[],
  organizationId?: string | null,
): Promise<(T & { notLetIn?: boolean })[]> {
  const list = (rows ?? []).filter(Boolean);
  const byOrg = new Map<string, T[]>();
  for (const p of list) {
    const org = organizationId ?? p.ground?.organizationId ?? '';
    byOrg.set(org, [...(byOrg.get(org) ?? []), p]);
  }
  const all = new Map<string, unknown>();
  for (const [org, group] of byOrg) {
    const found = await whoIsNotLetInYet(prisma, group as any[], org || null).catch(() => new Map<string, NotLetInYet>());
    for (const [id, v] of found) all.set(id, v);
  }
  return markedNotLetIn(list, all);
}

const joined = (names: string[]) => (names.length <= 1 ? names[0] ?? '' : `${names.slice(0, -1).join(', ')} and ${names[names.length - 1]}`);
const people = (n: number) => (n === 1 ? '1 person' : `${n} people`);

/**
 * THE LINE BESIDE THE COUNT, IN PLAIN SENTENCES: "Faraji Odhiambo is waiting to be let in." Somebody
 * an admin declined "was not let in". Where this reader may not read the name (`name: null`), the
 * line counts instead: "1 person is waiting to be let in." Null when there is nobody to mention.
 * Who may read it at all is the caller's rule; this only writes it.
 */
export function theWaitingToBeLetInLine(who: { name: string | null; declined: boolean }[]): string | null {
  const out: string[] = [];
  for (const declined of [false, true]) {
    const these = (who ?? []).filter((w) => !!w.declined === declined);
    if (!these.length) continue;
    const named = these.map((w) => w.name?.trim()).filter((x): x is string => !!x);
    const unnamed = these.length - named.length;
    if (named.length) out.push(declined ? `${joined(named)} ${named.length === 1 ? 'was' : 'were'} not let in.` : `${joined(named)} ${named.length === 1 ? 'is' : 'are'} waiting to be let in.`);
    if (unnamed) {
      const subject = named.length ? (unnamed === 1 ? '1 other person' : `${unnamed} other people`) : people(unnamed);
      out.push(declined ? `${subject} ${unnamed === 1 ? 'was' : 'were'} not let in.` : `${subject} ${unnamed === 1 ? 'is' : 'are'} waiting to be let in.`);
    }
  }
  return out.length ? out.join(' ') : null;
}
