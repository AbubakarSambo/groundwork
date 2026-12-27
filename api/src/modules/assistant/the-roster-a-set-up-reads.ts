import type { APerson, OnTheRosterForSetUp, TheSetupSoFar } from './a-check-in-set-up-by-talking';

/**
 * EVERYBODY ALREADY IN THE ORGANISATION, BY THE NAME THE LEAD USES (20-day run, sweep 1, D-08-05 and D-09-03).
 *
 * The set-up read only roster rows with a display name. Somebody whose row had only a first name ("Baraka"), or a member whose sign-in had no
 * roster row yet, was not on the list the set-up reads, so Amani read "I looked for Kito Mwangi, Wambui Njoroge and Jabari Otieno and I do not
 * have email addresses for any of them", and Jabari read "I could not find Amani on your list" about his own admin. Now every member is on it,
 * by the name kept on their row or, failing that, on their sign-in, with the address and number kept for them. Somebody taken off the roster
 * stays off. Their team and who they report to are the People page's (the membership), and the directory's only where that says nothing, so "my
 * Water team" is the people on it and is never asked for. A member with no roster row yet is listed by their sign-in; their row is made when they are placed, at the yes (theirPlaceHereOnceAdded).
 */
export async function theRosterASetUpReads(prisma: any, organizationId: string): Promise<OnTheRosterForSetUp[]> {
  const rows: any[] = (await Promise.resolve().then(() => prisma.person.findMany({
    where: { organizationId },
    select: { externalId: true, displayName: true, givenName: true, familyName: true, email: true, phone: true, title: true, department: true, managerExternalId: true, linkedUserId: true, active: true },
  })).catch(() => [])) ?? [];
  const members: any[] = (await Promise.resolve().then(() => prisma.organizationMembership?.findMany?.({
    where: { organizationId, user: { deletedAt: null } },
    select: { userId: true, team: true, reportsToUserId: true, user: { select: { firstName: true, lastName: true, email: true, phoneNumber: true } } },
  })).catch(() => [])) ?? [];
  const lower = (s: unknown) => String(s ?? '').trim().toLowerCase();
  const nameOf = (first: unknown, last: unknown) => [first, last].map((x) => String(x ?? '').trim()).filter(Boolean).join(' ');
  const memberBy = new Map<string, any>();
  for (const m of members) {
    if (m?.userId) memberBy.set(`u:${m.userId}`, m);
    if (m?.user?.email) memberBy.set(`e:${lower(m.user.email)}`, m);
  }
  const theirMember = (r: any) => memberBy.get(`u:${r.linkedUserId}`) ?? (r.email ? memberBy.get(`e:${lower(r.email)}`) : undefined);
  /* The key somebody is listed by here, from their sign-in. */
  const keyOf = (userId: string | null | undefined) => {
    if (!userId) return null;
    const email = lower(memberBy.get(`u:${userId}`)?.user?.email);
    return rows.find((r) => r.linkedUserId === userId)?.externalId ?? (email ? rows.find((r) => lower(r.email) === email)?.externalId : null) ?? `member:${userId}`;
  };
  const aName = (s: unknown) => { const t = String(s ?? '').trim(); return t && !t.includes('@') ? t : ''; };

  const roster: OnTheRosterForSetUp[] = rows.filter((r) => r.active !== false).map((r) => {
    const m = theirMember(r);
    const displayName = aName(r.displayName) || nameOf(r.givenName, r.familyName) || nameOf(m?.user?.firstName, m?.user?.lastName) || null;
    return {
      externalId: r.externalId, displayName, email: r.email ?? m?.user?.email ?? null, phone: r.phone ?? m?.user?.phoneNumber ?? null,
      title: r.title ?? null, department: m?.team || r.department || null, managerExternalId: keyOf(m?.reportsToUserId) ?? r.managerExternalId ?? null,
    };
  });
  /* Members with no roster row of their own; anybody with a row, on it or taken off it, is already counted as that row says. */
  const hasARow = new Set<string>();
  for (const r of rows) {
    if (r.linkedUserId) hasARow.add(`u:${r.linkedUserId}`);
    if (r.email) hasARow.add(`e:${lower(r.email)}`);
  }
  for (const m of members) {
    if (!m?.userId || hasARow.has(`u:${m.userId}`) || (m.user?.email && hasARow.has(`e:${lower(m.user.email)}`))) continue;
    const displayName = nameOf(m.user?.firstName, m.user?.lastName);
    if (!displayName) continue;
    roster.push({ externalId: `member:${m.userId}`, displayName, email: m.user?.email ?? null, phone: m.user?.phoneNumber ?? null, department: m.team ?? null, managerExternalId: keyOf(m.reportsToUserId) });
  }
  return roster;
}

/**
 * THE LEAD IS IN WHAT SHE SETS UP AS THE ONE WHO RUNS IT, NEVER AS SOMEBODY TO INVITE (D-08-01). Nadia named herself among the people in her
 * agreement check; the set-up held her as somebody with no address, said "I have all three check-ins ready ... Shall I go ahead?" and never
 * said one back, then asked for her own email address and WhatsApp number. She is in each check-in she opens because she opens it, and one
 * the model reads her as taking part in opens with her own side asked, like anybody else's.
 */
export function withoutTheLeadAsSomebodyToInvite(so: TheSetupSoFar, roster: OnTheRosterForSetUp[], me: string): TheSetupSoFar {
  const her = roster.find((r) => r.externalId === me);
  const herName = String(her?.displayName ?? '').trim().toLowerCase();
  const herEmail = String(her?.email ?? '').trim().toLowerCase();
  const isHer = (p: APerson) => (!!herEmail && String(p.email ?? '').trim().toLowerCase() === herEmail) || (!!herName && p.name.trim().toLowerCase() === herName);
  return {
    ...so,
    /* Named among its people by the model's reading, she takes part in it herself: kept as takesPart, so it opens with her own side asked (D-08-04). */
    newOnes: (so.newOnes ?? []).map((n) => ((n.people ?? []).some(isHer) ? { ...n, people: n.people.filter((p) => !isHer(p)), takesPart: true } as typeof n : n)),
    changes: (so.changes ?? []).map((c) => ({ ...c, ...(c.add ? { add: c.add.filter((p) => !isHer(p)) } : {}) })),
  };
}
