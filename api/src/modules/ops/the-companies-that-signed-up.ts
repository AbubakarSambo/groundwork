/**
 * EVERY COMPANY THAT HAS SIGNED UP, AND HOW FAR IT HAS GOT (20-day run day 01, D-018; manual 01.02).
 *
 * The switchboard listed only the companies somebody typed in by hand, so nine organisations had signed up and /ops said "Nobody is
 * being deployed." Signing up is the first thing that actually happens, so the switchboard reads it from the product's own record:
 * each organisation that is not ours, when it signed up, how far it has got, and the coaching and calls it has asked us for.
 *
 * Counts and dates only. Nothing inside a customer's check-ins leaves here: no words, no names of their people, no labels.
 */
export interface ACompanyThatSignedUp {
  id: string;
  name: string;
  signedUpAt: Date;
  /** One plain sentence: how far it has got. */
  howFar: string;
  /** One plain sentence about what it has asked us for, or null when it has asked for nothing. */
  asked: string | null;
}

export interface WhatHappenedThere {
  /** Everybody on its list, as People counts them (the active roster), not only those who sign in (day 1 retest 4, D-118). */
  people: number;
  checkInsSetUp: number;
  timesPeopleCheckedIn: number;
  paying: boolean;
  requests: { kind: string; status: string }[];
}

/** How far a company has got, from what happened there, furthest first. */
export function howFarItHasGot(w: WhatHappenedThere): string {
  if (w.paying) return 'It is paying for a plan.';
  if (w.timesPeopleCheckedIn > 0) return `Its people have checked in ${w.timesPeopleCheckedIn === 1 ? 'once' : `${w.timesPeopleCheckedIn} times`}, and it is not paying yet.`;
  if (w.checkInsSetUp > 0) return `It has set up ${w.checkInsSetUp === 1 ? 'a check-in' : `${w.checkInsSetUp} check-ins`}, and nobody has checked in yet.`;
  if (w.people > 1) return `It has ${w.people} people, and has not set up a check-in yet.`;
  return 'It has signed up, and nothing else has happened yet.';
}

const ASKED_FOR: Record<string, string> = { COACHING: 'coaching', CALL: 'a call', HANDS_ON: 'help setting up', INTEGRATION: 'help connecting their systems' };

/** What it has asked us for that nobody has closed yet, in a sentence. */
export function whatItAsked(requests: { kind: string; status: string }[]): string | null {
  const open = requests.filter((r) => r.status !== 'closed');
  if (!open.length) return null;
  const kinds = [...new Set(open.map((r) => ASKED_FOR[r.kind] ?? 'a call'))];
  const said = kinds.length === 1 ? kinds[0] : `${kinds.slice(0, -1).join(', ')} and ${kinds[kinds.length - 1]}`;
  return `It has asked for ${said}, and nobody has closed that yet.`;
}

export async function theCompaniesThatSignedUp(prisma: any): Promise<ACompanyThatSignedUp[]> {
  const orgs: any[] = await prisma.organization.findMany({
    where: { isInternal: false },
    orderBy: { createdAt: 'desc' },
    select: { id: true, name: true, createdAt: true, careFeeStatus: true, _count: { select: { people: { where: { active: true } }, grounds: true } } },
    take: 500,
  });
  if (!orgs.length) return [];
  const ids = orgs.map((o) => o.id);
  const [sessions, requests]: [any[], any[]] = await Promise.all([
    prisma.checkIn.groupBy({ by: ['groundId'], where: { status: 'COMPLETED', isSetup: false, ground: { organizationId: { in: ids } } }, _count: { id: true } }).catch(() => []),
    prisma.callRequest.findMany({ where: { organizationId: { in: ids } }, select: { organizationId: true, kind: true, status: true } }).catch(() => []),
  ]);
  const grounds: any[] = sessions.length
    ? await prisma.ground.findMany({ where: { id: { in: sessions.map((s) => s.groundId) } }, select: { id: true, organizationId: true } }).catch(() => [])
    : [];
  const orgOf = new Map(grounds.map((g) => [g.id, g.organizationId]));
  const checkedIn = new Map<string, number>();
  for (const s of sessions) {
    const o = orgOf.get(s.groundId);
    if (o) checkedIn.set(o, (checkedIn.get(o) ?? 0) + (s._count?.id ?? 0));
  }
  return orgs.map((o) => {
    const theirs = requests.filter((r) => r.organizationId === o.id).map((r) => ({ kind: String(r.kind), status: String(r.status) }));
    return {
      id: o.id,
      name: o.name,
      signedUpAt: o.createdAt,
      howFar: howFarItHasGot({ people: o._count?.people ?? 0, checkInsSetUp: o._count?.grounds ?? 0, timesPeopleCheckedIn: checkedIn.get(o.id) ?? 0, paying: o.careFeeStatus === 'ACTIVE', requests: theirs }),
      asked: whatItAsked(theirs),
    };
  });
}
