import { A_GROUND_IS_OVER, A_GROUND_THE_JOBS_LEAVE_ALONE } from '../grounds/a-ground-that-has-ended';
import { aLocalForm, callingCodeOf, formsOfTheSameNumber } from '../whatsapp/a-number-whatsapp-can-reach';
import { theCountryCodeOf } from '../whatsapp/the-organisations-country';

/**
 * WHO THIS IS, IN ONE PLACE, FOR EVERY DOOR (Halden quarter test, round 3, group 3; Msingi M1 and M3).
 *
 * Three lookups used to answer "who wrote this", and none of them read the check-ins. WhatsApp read the roster's number, then a sign-in's.
 * Mail read the roster's address, then one verified sign-in. A roster row was made only when somebody's WhatsApp number was added. So Tobi,
 * whom Baraka put on a check-in by his address alone, was a stranger to the email door, and his "Nakuru cold room down" was filed in somebody
 * else's check-in. Fatuma's invitation was never accepted from her mail, so her check-in never opened and all five of her emails were refused.
 *
 * Now one function reads, inside one organisation only: the roster, the sign-ins, and every check-in the address or number is on, invitations
 * waiting included. It writes nothing. Accepting an invitation is the one fixed rule (it lets somebody in), and it is below, used by both doors.
 */

/** A check-in this person is on. `invited`: the lead put them on it, and they have not come in yet. */
export interface ACheckInTheyAreOn { participantId: string; groundId: string; label: string; leadId: string; userId: string | null; invited: boolean }

export interface WhoThisIs {
  personId: string | null;
  userId: string | null;
  externalId: string | null;
  firstName: string | null;
  /** Their whole name as the roster or their sign-in has it. */
  name: string | null;
  email: string | null;
  /** The number on the roster: the one WhatsApp writes to. */
  phone: string | null;
  checkIns: ACheckInTheyAreOn[];
}

export type ByWhat = { phone: string } | { email: string };

const NOBODY: WhoThisIs = { personId: null, userId: null, externalId: null, firstName: null, name: null, email: null, phone: null, checkIns: [] };

/** Whether somebody here is known: on the roster, signed in, or on a check-in. */
export const isSomebodyHere = (w: WhoThisIs): boolean => !!(w.personId || w.userId || w.checkIns.length);

export async function whoThisIs(prisma: any, organizationId: string, by: ByWhat): Promise<WhoThisIs> {
  const found = 'phone' in by ? await byTheirNumber(prisma, organizationId, by.phone) : await byTheirAddress(prisma, organizationId, by.email);
  const email = found.person?.email ?? found.user?.email ?? ('email' in by ? by.email.trim().toLowerCase() : null);
  const checkIns = await theCheckInsTheyAreOn(prisma, organizationId, found.user?.id ?? null, email);
  /* On a check-in here under a sign-in whose home is another organisation (a guest): that sign-in is who they are here. */
  const userId = found.user?.id ?? checkIns.find((c) => c.userId)?.userId ?? null;
  if (!found.person && !userId && !checkIns.length) return { ...NOBODY };
  return {
    personId: found.person?.id ?? null,
    userId,
    externalId: found.person?.externalId ?? null,
    firstName: found.person?.givenName ?? found.person?.displayName ?? found.user?.firstName ?? null,
    name: found.person?.displayName ?? found.person?.givenName ?? ([found.user?.firstName, found.user?.lastName].filter(Boolean).join(' ') || null),
    email,
    phone: found.person?.phone ?? null,
    checkIns,
  };
}

type Found = { person: any | null; user: any | null };

/** A sign-in that was turned off is nobody's: a removed person's number is on the roster still (run 7). */
const aLiveSignIn = (prisma: any, where: any) => Promise.resolve(prisma.user?.findFirst?.({ where: { ...where, deletedAt: null }, select: { id: true, email: true, firstName: true, lastName: true } })).catch(() => null);

/**
 * BY NUMBER: the roster's phone first, then the number a person typed into Settings, in this organisation only. A number kept in a local form
 * is the same number only in the organisation's own country.
 */
/**
 * A ROW FOUND BY THE LOCAL FORM OF A NUMBER IS THE SAME NUMBER ONLY IN ITS OWN COUNTRY. "0801..." kept by a Nigerian organisation is
 * "+234801..."; kept by a Kenyan one it is somebody else.
 */
export async function theSameNumberHere(prisma: any, organizationId: string | null, stored: string | null | undefined, incoming: string): Promise<boolean> {
  if (!aLocalForm(stored)) return true;
  const code = await theCountryCodeOf(prisma, organizationId);
  return !!code && code === callingCodeOf(incoming);
}

async function byTheirNumber(prisma: any, organizationId: string, raw: string): Promise<Found> {
  const forms = formsOfTheSameNumber(raw);
  const theSameNumber = (stored: string | null | undefined) => theSameNumberHere(prisma, organizationId, stored, raw);
  const onTheRoster = await prisma.person.findFirst({ where: { organizationId, phone: { in: forms }, active: true }, select: { id: true, externalId: true, linkedUserId: true, email: true, phone: true, givenName: true, displayName: true } });
  const person = onTheRoster && (await theSameNumber(onTheRoster.phone)) ? onTheRoster : null;
  if (person) {
    const user = (person.linkedUserId ? await aLiveSignIn(prisma, { id: person.linkedUserId }) : null)
      ?? (person.email ? await aLiveSignIn(prisma, { organizationId, email: person.email }) : null);
    return { person, user };
  }
  const signedIn = await prisma.user.findFirst({ where: { organizationId, phoneNumber: { in: forms }, deletedAt: null }, select: { id: true, email: true, firstName: true, lastName: true, phoneNumber: true } });
  const user = signedIn && (await theSameNumber(signedIn.phoneNumber)) ? signedIn : null;
  if (!user) return { person: null, user: null };
  const entry = await prisma.person.findFirst({ where: { organizationId, email: user.email }, select: { id: true, externalId: true, email: true, phone: true, givenName: true, displayName: true } });
  return { person: entry ?? null, user };
}

/**
 * BY ADDRESS: exactly one roster entry with it (two is not a match, and nothing is guessed), then the sign-in with it. A sign-in counts here when
 * it is this organisation's and either confirmed, or its address is on one of this organisation's check-ins: the lead putting an address on a
 * check-in is the organisation's word for whose it is, as the roster is.
 */
async function byTheirAddress(prisma: any, organizationId: string, address: string): Promise<Found> {
  const same = { equals: address.trim(), mode: 'insensitive' as const };
  const people: any[] = (await prisma.person.findMany({ where: { organizationId, active: true, email: same }, select: { id: true, externalId: true, linkedUserId: true, email: true, phone: true, givenName: true, displayName: true } })) ?? [];
  const person = people.length === 1 ? people[0] : null;
  if (person?.linkedUserId) return { person, user: await aLiveSignIn(prisma, { id: person.linkedUserId }) };
  const accounts: any[] = (await Promise.resolve(prisma.user?.findMany?.({ where: { organizationId, email: same, deletedAt: null }, select: { id: true, email: true, firstName: true, lastName: true, isEmailVerified: true } })).catch(() => [])) ?? [];
  const onACheckIn = async () => !!(await Promise.resolve(prisma.groundParticipant?.findFirst?.({ where: { email: same, leftAt: null, ground: { organizationId } }, select: { id: true } })).catch(() => null));
  const user = accounts.length === 1 && (accounts[0].isEmailVerified || person || (await onACheckIn())) ? accounts[0] : null;
  if (person || !user) return { person, user };
  const entry = await prisma.person.findFirst({ where: { organizationId, linkedUserId: user.id }, select: { id: true, externalId: true, email: true, phone: true, givenName: true, displayName: true } });
  return { person: entry ?? null, user };
}

/** Every check-in of this organisation that is still running and that they are on, by their sign-in or by the address the lead gave. */
async function theCheckInsTheyAreOn(prisma: any, organizationId: string, userId: string | null, email: string | null): Promise<ACheckInTheyAreOn[]> {
  const or = [...(userId ? [{ userId }] : []), ...(email ? [{ email: { equals: email, mode: 'insensitive' } }] : [])];
  if (!or.length) return [];
  const rows: any[] = (await Promise.resolve(prisma.groundParticipant?.findMany?.({
    where: { OR: or, leftAt: null, ground: { organizationId, status: { notIn: A_GROUND_THE_JOBS_LEAVE_ALONE } } },
    orderBy: { createdAt: 'asc' },
    select: { id: true, groundId: true, userId: true, inviteToken: true, ground: { select: { label: true, initiatorId: true } } },
  })).catch(() => [])) ?? [];
  return rows.map((r) => ({ participantId: r.id, groundId: r.groundId, label: r.ground?.label ?? 'a check-in', leadId: r.ground?.initiatorId ?? '', userId: r.userId ?? null, invited: !r.userId && !!r.inviteToken }));
}

/**
 * THE FIRST MESSAGE FROM AN ADDRESS OR NUMBER THE LEAD PUT ON A CHECK-IN ACCEPTS EVERY INVITATION WAITING FOR IT, on WhatsApp and by mail alike
 * (Hafsah, 13 October 2026, D2: "First contact can be on WhatsApp if your company adds your number"; round 3, group 3, for mail). Brian sent Hi
 * and was told nothing was open because he had not opened the email; Fatuma wrote five emails and her check-in never opened. The company's own
 * record is its word for who they are, so writing accepts each invitation waiting, oldest first, as opening the email would.
 *
 * `accept` is the invitation's own accept (participants.service.ts). Returns their sign-in, or null when nothing was waiting.
 */
export async function acceptTheInvitationsWaiting(
  prisma: any,
  accept: ((token: string) => Promise<unknown>) | null | undefined,
  organizationId: string,
  who: { personId: string | null; userId: string | null; email?: string | null },
  log?: (said: string) => void,
): Promise<string | null> {
  if (!accept) return null;
  const person = who.personId ? await prisma.person.findFirst({ where: { id: who.personId, organizationId, active: true }, select: { id: true, email: true, givenName: true, familyName: true, displayName: true } }) : null;
  const signIn = !person?.email && !who.email && who.userId ? await prisma.user.findUnique({ where: { id: who.userId }, select: { email: true } }).catch(() => null) : null;
  const email = person?.email ?? who.email ?? signIn?.email ?? null;
  if (!email) return null;
  const waiting = await prisma.groundParticipant.findMany({
    where: { email: { equals: email, mode: 'insensitive' }, userId: null, inviteToken: { not: null }, ground: { organizationId, status: { notIn: [...A_GROUND_IS_OVER] } } },
    orderBy: { createdAt: 'asc' },
    select: { inviteToken: true, nameGiven: true },
  });
  const first = waiting.find((w: any) => !!w.inviteToken);
  if (!first?.inviteToken) return null;
  /* The fourteen days are the emailed link's, not the person's: Garba wrote three weeks after he was invited, and his IDEC request was refused (27 November 2026). */
  await prisma.groundParticipant.updateMany({ where: { inviteToken: { in: waiting.map((w: any) => w.inviteToken) }, userId: null }, data: { inviteTokenExpiresAt: null } });
  await accept(first.inviteToken);
  for (const more of waiting.filter((w: any) => w !== first && !!w.inviteToken)) {
    await accept(more.inviteToken).catch((err: any) => log?.(`Could not accept another invitation waiting: ${err?.message ?? err}`));
  }
  const user = await prisma.user.findFirst({ where: { email: { equals: email, mode: 'insensitive' }, deletedAt: null }, select: { id: true } });
  if (!user) return null;
  if (person) await prisma.person.updateMany({ where: { id: person.id, linkedUserId: null }, data: { linkedUserId: user.id } }).catch(() => undefined);
  /* THEIR NAME COMES WITH THEM (polish round 1, 26 October 2026): the name the organisation gave them goes on a sign-in that has none. */
  const theName = String(person?.displayName ?? '').trim() || [person?.givenName, person?.familyName].filter(Boolean).join(' ').trim() || String(first.nameGiven ?? '').trim();
  const firstName = String(person?.givenName ?? '').trim() || theName.split(/\s+/)[0] || '';
  const last = String(person?.familyName ?? '').trim() || theName.split(/\s+/).slice(1).join(' ') || '';
  if (firstName) await prisma.user.updateMany({ where: { id: user.id, firstName: '' }, data: { firstName, ...(last ? { lastName: last } : {}) } }).catch(() => undefined);
  log?.('Somebody joined their check-in by writing from the address or number their organisation added.');
  return user.id;
}
