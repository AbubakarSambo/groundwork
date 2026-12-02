/**
 * THE NUMBER EVERY SENDER USES, NOT ONLY THE ONE ON THE SIGN-IN (Drop Access, 21 October). A number a lead added on a
 * check-in's people list, or the HR system sent, is kept on the organisation's roster, and the openings go to it. The
 * roster's number first, then the sign-in's, as the senders read it.
 *
 * One reader for it, so the People list and the Desk's directory (S7) always show the same number for a person.
 */
export async function theNumberEachPersonIsReachedOn(
  prisma: any,
  organizationId: string,
  users: { id: string; email: string | null; phoneNumber: string | null }[],
): Promise<Map<string, string | null>> {
  const onTheRoster = new Map<string, string>();
  if (users.length) {
    const ids = users.map((u) => u.id);
    const entries: any[] = await Promise.resolve(prisma.person?.findMany?.({
      where: { organizationId, phone: { not: null }, OR: [{ linkedUserId: { in: ids } }, { email: { in: users.map((u) => u.email).filter(Boolean), mode: 'insensitive' } }] },
      orderBy: { updatedAt: 'desc' },
      select: { phone: true, linkedUserId: true, email: true },
    })).catch(() => []);
    const idOf = new Map(users.filter((u) => u.email).map((u) => [String(u.email).toLowerCase(), u.id]));
    for (const e of entries ?? []) {
      const who = (e.linkedUserId && ids.includes(e.linkedUserId) ? e.linkedUserId : null) ?? idOf.get(String(e.email ?? '').toLowerCase());
      if (who && e.phone && !onTheRoster.has(who)) onTheRoster.set(who, e.phone);
    }
  }
  return new Map(users.map((u) => [u.id, onTheRoster.get(u.id) ?? u.phoneNumber ?? null]));
}

/** Somebody a number reaches in one organisation, as People reads them. */
export interface SomebodyOnTheNumber {
  organization: { id: string; name: string };
  userId: string | null;
  personId: string | null;
  externalId: string | null;
  /** The number as it is kept, so a caller can tell a local form's country. */
  number: string;
}

/**
 * WHO A NUMBER REACHES, READ THE WAY PEOPLE READS IT (Kestrel, 2 December 2026). The inbound path had a lookup of its own: only roster
 * rows marked active, and only a sign-in's number on the organisation the sign-in was made in. So People showed a number that a
 * message from it could not find, and the person heard nothing. This is the same reader backwards: in every organisation a person
 * belongs to, the number People shows for them (above) is matched, whether it came from a roster row, active or not, or from their
 * sign-in. Somebody on the roster with no sign-in is matched while the Desk's directory lists them, which is while the row is active.
 * Narrowed to one organisation when `organizationId` is given.
 */
export async function whoIsReachedOnTheNumber(prisma: any, forms: string[], organizationId?: string | null): Promise<SomebodyOnTheNumber[]> {
  if (!forms.length) return [];
  const here = organizationId ? { organizationId } : {};
  const lower = (e: unknown) => String(e ?? '').trim().toLowerCase();
  const [rows, signIns]: [any[], any[]] = await Promise.all([
    prisma.person.findMany({
      where: { ...here, phone: { in: forms } },
      select: { id: true, externalId: true, linkedUserId: true, email: true, phone: true, active: true, organization: { select: { id: true, name: true } } },
    }),
    prisma.user.findMany({ where: { phoneNumber: { in: forms }, deletedAt: null }, select: { id: true, email: true, phoneNumber: true } }),
  ]);
  const linked = rows.map((r) => r.linkedUserId).filter(Boolean);
  const addresses = rows.map((r) => r.email).filter(Boolean);
  const theirSignIns: any[] = linked.length || addresses.length
    ? await prisma.user.findMany({
      where: { deletedAt: null, OR: [{ id: { in: linked } }, { email: { in: addresses, mode: 'insensitive' } }] },
      select: { id: true, email: true, phoneNumber: true },
    })
    : [];
  const users = new Map<string, any>([...(signIns ?? []), ...(theirSignIns ?? [])].map((u) => [u.id, u]));
  const memberships: any[] = users.size
    ? await prisma.organizationMembership.findMany({ where: { ...here, userId: { in: [...users.keys()] } }, select: { userId: true, organization: { select: { id: true, name: true } } } })
    : [];
  const members = new Map<string, { organization: { id: string; name: string }; users: any[] }>();
  for (const m of memberships ?? []) {
    const u = users.get(m.userId);
    if (!u || !m.organization) continue;
    const entry = members.get(m.organization.id) ?? { organization: m.organization, users: [] as any[] };
    entry.users.push(u);
    members.set(m.organization.id, entry);
  }
  const isTheirs = (r: any, u: any) => r.linkedUserId === u.id || (!!r.email && lower(r.email) === lower(u.email));

  const found: SomebodyOnTheNumber[] = [];
  const noRowWithTheNumber: { organization: { id: string; name: string }; user: any; number: string }[] = [];
  for (const [orgId, { organization, users: here }] of members) {
    const shown = await theNumberEachPersonIsReachedOn(prisma, orgId, here);
    for (const u of here) {
      const number = shown.get(u.id);
      if (!number || !forms.includes(number)) continue;
      const row = rows.find((r) => r.organization?.id === orgId && isTheirs(r, u));
      if (row) found.push({ organization, userId: u.id, personId: row.id, externalId: row.externalId ?? null, number });
      else noRowWithTheNumber.push({ organization, user: u, number });
    }
  }
  /* Their record in that organisation, where the number came from their sign-in and their roster row carries none. */
  if (noRowWithTheNumber.length) {
    const records: any[] = (await prisma.person.findMany({
      where: {
        organizationId: { in: [...new Set(noRowWithTheNumber.map((f) => f.organization.id))] },
        OR: [{ linkedUserId: { in: noRowWithTheNumber.map((f) => f.user.id) } }, { email: { in: noRowWithTheNumber.map((f) => f.user.email).filter(Boolean), mode: 'insensitive' } }],
      },
      select: { id: true, externalId: true, linkedUserId: true, email: true, organizationId: true },
    })) ?? [];
    for (const f of noRowWithTheNumber) {
      const r = records.find((p) => p.organizationId === f.organization.id && isTheirs(p, f.user));
      found.push({ organization: f.organization, userId: f.user.id, personId: r?.id ?? null, externalId: r?.externalId ?? null, number: f.number });
    }
  }
  /* A roster row that is nobody's sign-in in its organisation. */
  for (const r of rows) {
    if (!r.active || !r.organization || !r.phone) continue;
    if ((members.get(r.organization.id)?.users ?? []).some((u) => isTheirs(r, u))) continue;
    found.push({ organization: r.organization, userId: null, personId: r.id, externalId: r.externalId ?? null, number: r.phone });
  }
  return found;
}
