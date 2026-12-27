
/**
 * ONE NUMBER FOR ONE PERSON, WHEREVER IT WAS TYPED (decision 106 item 3).
 *
 * A person's WhatsApp number lives in two places: their sign-in (`User.phoneNumber`, which they set in
 * Settings and an admin can set for them) and their organisation's roster (`Person.phone`, which an admin
 * or the HR system sets). They drifted: a number typed in one was unknown to the other, so a person could
 * be written to on one number and not be recognised when they replied from it.
 *
 * Now an edit to either is carried to the other, here and only here:
 *  - The sign-in's number changed: every roster entry for that sign-in in that organisation takes it.
 *  - A roster entry's number changed: the sign-in it belongs to takes it.
 *  - The sign-in has none: the roster's number is used.
 *
 * SEVERAL PEOPLE CAN SHARE ONE PHONE (Kestrel, 3 December 2026: "We should ask people; duplicate numbers should not create usage
 * issues"). A family phone or a shop phone is the number of everybody who uses it, so a number is saved for each of them and never
 * refused because somebody else has it. A message from a shared phone is asked who is writing (a-phone-several-people-share.ts).
 */

type Db = any;

/**
 * A NUMBER AS PEOPLE READ IT, THE SAME ON EVERY PAGE AND IN EVERY SENTENCE (the 21 December demo run, recording 22). People, Settings and
 * the places list read "+2347000000114", and the setup panel "+234 700 000 0114", as typed. A number with its country code is shown with
 * the country code apart, by the ITU's table of how long each code is, and the rest in threes with the last four together; anything
 * else is shown as given. The client's a-number-as-it-reads.ts is this same function, because the client cannot import the API.
 */
export function aNumberAsItReads(number: string | null | undefined): string {
  const given = String(number ?? '').trim();
  const digits = given.replace(/[^\d]/g, '');
  if (!given.startsWith('+') || digits.length < 8) return given;
  const two = /^(2[07]|3[0-469]|4[013-9]|5[1-8]|6[0-6]|8[1246]|9[0-58])/;
  const cc = /^[17]/.test(digits) ? 1 : two.test(digits) ? 2 : 3;
  const rest = digits.slice(cc);
  const groups = rest.length > 7 ? [rest.slice(0, 3), rest.slice(3, 6), rest.slice(6)] : [rest.slice(0, 3), rest.slice(3)];
  return `+${digits.slice(0, cc)} ${groups.filter(Boolean).join(' ')}`;
}

/**
 * WHO THIS IS, BY THEIR SIGN-IN (round 5, the family business: "a loop trying to add phone numbers that I had already given the system").
 *
 * A person is their sign-in. Somebody on a check-in who has not opened their invitation yet has no sign-in linked to that place
 * (`GroundParticipant.userId` is empty), though a sign-in with their address may well exist, made when they were invited on People.
 * Every reader and writer here took only the linked id, so for them the number was looked for on the wrong record: the check-in's row
 * said "Juma has no WhatsApp number yet", and saving Juma's own number was refused as "already saved for Juma Mumbi". The sign-in is
 * found from the address here, once, and every reader and writer below uses it.
 */
export async function theSignInFor(prisma: Db, who: { userId?: string | null; email?: string | null }): Promise<string | null> {
  if (who.userId) return who.userId;
  const email = (who.email ?? '').trim();
  if (!email) return null;
  const u = await Promise.resolve(prisma.user?.findFirst?.({ where: { email: { equals: email, mode: 'insensitive' }, deletedAt: null }, select: { id: true } })).catch(() => null);
  return u?.id ?? null;
}

/**
 * A PERSON'S NUMBER, AS EVERY SCREEN AND EVERY SENDER READS IT (Drop Access, 21 October). The roster first, then the sign-in. A person
 * can have more than one roster entry (one from the HR system, one Groundwork made when a lead added their number); reading the first
 * one found, with no order, could read the entry without the number just saved on the other. Every entry that is this person is read,
 * the most recently changed one with a number wins, and the sign-in's number is used when no entry has one.
 */
export async function theNumberOnRecord(prisma: Db, organizationId: string, who: { userId?: string | null; email?: string | null }): Promise<string | null> {
  who = { ...who, userId: await theSignInFor(prisma, who) };
  const or = [...(who.userId ? [{ linkedUserId: who.userId }] : []), ...(who.email ? [{ email: { equals: who.email.trim(), mode: 'insensitive' } }] : [])];
  const entries: any[] = or.length
    ? (await Promise.resolve(prisma.person?.findMany?.({ where: { organizationId, OR: or, phone: { not: null } }, orderBy: { updatedAt: 'desc' }, select: { phone: true } })).catch(() => [])) ?? []
    : [];
  const onTheRoster = (entries ?? []).find((e: any) => e?.phone)?.phone ?? null;
  if (onTheRoster) return onTheRoster;
  if (!who.userId) return null;
  const user = await Promise.resolve(prisma.user?.findUnique?.({ where: { id: who.userId }, select: { phoneNumber: true } })).catch(() => null);
  return user?.phoneNumber ?? null;
}

/**
 * THE SAME NUMBER ON EVERY ROSTER ENTRY THAT IS THIS PERSON, and their "last wrote" stamp cleared when it changes: the stamp was about
 * the old number, and kept, it read a new number that has never written as already connected (findings 1.4 D). Returns how many
 * entries there were.
 */
export async function everyRosterEntryTakesTheNumber(prisma: Db, organizationId: string, who: { userId?: string | null; email?: string | null }, number: string | null): Promise<number> {
  who = { ...who, userId: await theSignInFor(prisma, who) };
  const or = [...(who.userId ? [{ linkedUserId: who.userId }] : []), ...(who.email ? [{ email: { equals: who.email.trim(), mode: 'insensitive' } }] : [])];
  if (!or.length || !prisma.person?.findMany) return 0;
  const entries: any[] = (await prisma.person.findMany({ where: { organizationId, OR: or }, select: { id: true, phone: true } })) ?? [];
  for (const e of entries) {
    if ((e.phone ?? null) === number) continue;
    await prisma.person.update({ where: { id: e.id }, data: { phone: number, whatsappLastInboundAt: null } });
  }
  return entries.length;
}

/** The roster entries that are this sign-in, in one organisation: linked to it, or carrying its address. */
async function rosterEntriesOf(prisma: Db, organizationId: string, user: { id: string; email?: string | null }) {
  return (await prisma.person?.findMany?.({
    where: { organizationId, OR: [{ linkedUserId: user.id }, ...(user.email ? [{ email: { equals: user.email.trim(), mode: 'insensitive' } }] : [])] },
    select: { id: true, phone: true },
  })) ?? [];
}

/** The sign-in's number was set or cleared (Settings, or an admin editing the sign-in): the roster follows. */
export async function aSignInsNumberChanged(prisma: Db, userId: string, number: string | null, alsoIn?: string | null): Promise<void> {
  const user = await prisma.user?.findUnique?.({ where: { id: userId }, select: { id: true, email: true, organizationId: true } })?.catch?.(() => null);
  if (!user || !prisma.person?.update) return;
  /*
   * EVERY ORGANISATION THEY BELONG TO, NOT ONLY THE ONE THEY LAST LOOKED AT (Drop Access, 21 October). `organizationId` on a sign-in
   * is the organisation they last switched to, so an admin of Drop Access saving Kevin's number while Kevin was looking at another
   * organisation changed Kevin's sign-in and left Drop Access's roster with the old number, which is the one every sender reads first.
   */
  const memberships: any[] = (await Promise.resolve(prisma.organizationMembership?.findMany?.({ where: { userId }, select: { organizationId: true } })).catch(() => [])) ?? [];
  const orgs = [...new Set([alsoIn, user.organizationId, ...memberships.map((m: any) => m?.organizationId)].filter((o): o is string => !!o))];
  for (const organizationId of orgs) {
    const entries = await rosterEntriesOf(prisma, organizationId, user);
    for (const e of entries) {
      if ((e.phone ?? null) === number) continue;
      /* The stamp was about the old number (findings 1.4 D). */
      await prisma.person.update({ where: { id: e.id }, data: { phone: number, whatsappLastInboundAt: null } });
    }
  }
}

/**
 * A roster entry's number was set or cleared (an admin, or the HR system): the sign-in follows.
 */
export async function aRosterNumberChanged(prisma: Db, personId: string, number: string | null): Promise<void> {
  const person = await prisma.person?.findUnique?.({ where: { id: personId }, select: { organizationId: true, linkedUserId: true, email: true } });
  if (!person) return;
  const user = await theSignInOf(prisma, person);
  if (!user || !prisma.user?.update) return;
  if ((user.phoneNumber ?? null) === number) return;
  await prisma.user.update({ where: { id: user.id }, data: { phoneNumber: number } });
}

/** The sign-in a roster entry belongs to: the one it is linked to, or the one with its address in its organisation. */
export async function theSignInOf(prisma: Db, person: { organizationId: string; linkedUserId?: string | null; email?: string | null }) {
  if (person.linkedUserId) {
    const u = await prisma.user?.findUnique?.({ where: { id: person.linkedUserId }, select: { id: true, phoneNumber: true, deletedAt: true } })?.catch?.(() => null);
    return u && !u.deletedAt ? u : null;
  }
  if (!person.email) return null;
  return (await prisma.user?.findFirst?.({ where: { organizationId: person.organizationId, email: person.email.toLowerCase(), deletedAt: null }, select: { id: true, phoneNumber: true } })?.catch?.(() => null)) ?? null;
}

/** A sign-in with no number takes its roster entry's number, when one is there. */
export async function aSignInWithNoNumberTakesTheRosters(prisma: Db, userId: string, rosterNumber: string | null | undefined): Promise<void> {
  if (!rosterNumber || !prisma.user?.findUnique) return;
  const user = await prisma.user.findUnique({ where: { id: userId }, select: { phoneNumber: true } });
  if (!user || user.phoneNumber) return;
  await prisma.user.update({ where: { id: userId }, data: { phoneNumber: rosterNumber } });
}
