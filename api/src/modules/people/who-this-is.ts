import * as crypto from 'crypto';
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

/**
 * WHICH ORGANISATIONS KNOW THIS ADDRESS, the email twin of WhatsApp's `whichOrganisations` (channels month, run 6, R6-26). Mail written to
 * Groundwork itself went to whichever organisation the address's one sign-in belonged to, so Zawadi's Tumaini news reached Kijani. Each
 * organisation that has the address on its roster, its sign-ins or a check-in is asked through `whoThisIs`, the one reading of who somebody is.
 */
export async function theOrganisationsThatKnowThisAddress(prisma: any, address: string): Promise<{ id: string; name: string; slug: string }[]> {
  const same = { equals: address.trim(), mode: 'insensitive' as const };
  const rows = async (q: Promise<any[]> | undefined) => ((await Promise.resolve(q).catch(() => [])) ?? []) as any[];
  const ids = new Set<string>([
    ...(await rows(prisma.person?.findMany?.({ where: { email: same, active: true }, select: { organizationId: true } }))).map((r) => r.organizationId),
    ...(await rows(prisma.user?.findMany?.({ where: { email: same, deletedAt: null }, select: { organizationId: true } }))).map((r) => r.organizationId),
    ...(await rows(prisma.groundParticipant?.findMany?.({ where: { email: same, leftAt: null }, select: { ground: { select: { organizationId: true } } } }))).map((r) => r.ground?.organizationId),
  ].filter(Boolean));
  const here: string[] = [];
  for (const id of ids) if (isSomebodyHere(await whoThisIs(prisma, id, { email: address }))) here.push(id);
  if (!here.length) return [];
  const orgs = await rows(prisma.organization?.findMany?.({ where: { id: { in: here } }, select: { id: true, name: true, slug: true } }));
  return orgs.sort((a, b) => String(a.name).localeCompare(String(b.name)));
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
  /* Somebody who started this organisation by writing from this address is its word for whose it is too (channels month, run 12, R12-8:
     Neha, before she opened her link, was a stranger to the organisation she had just started, and her own emails were passed to her). */
  const startedItFromHere = async () => !!(await Promise.resolve(prisma.firstConversation?.findFirst?.({ where: { channel: 'email', address: address.trim().toLowerCase(), startedOrganizationId: organizationId }, select: { id: true } })).catch(() => null));
  const user = accounts.length === 1 && (accounts[0].isEmailVerified || person || (await onACheckIn()) || (await startedItFromHere())) ? accounts[0] : null;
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
    select: { id: true, groundId: true, userId: true, inviteToken: true, invitedAt: true, acceptedAt: true, awaitingSeat: true, partyType: true, ground: { select: { label: true, initiatorId: true, status: true } } },
  })).catch(() => [])) ?? [];
  return rows.map((r) => ({ participantId: r.id, groundId: r.groundId, label: r.ground?.label ?? 'a check-in', leadId: r.ground?.initiatorId ?? '', userId: r.userId ?? null, invited: anInvitationWaiting(r) }));
}

/**
 * AN INVITATION WAITING, READ FROM THE ROW ITSELF (20-day run, sweep 1, fix B2). Somebody is waiting to come in when an invitation went to them
 * (`invitedAt`), they have not accepted it (`acceptedAt`), they are not held for a seat, and the check-in is not still waiting for an admin's
 * approval. Whether a sign-in was made for them at setup says nothing about it: Lena had one, never accepted, and her reply to her invitation was
 * read as mail from somebody in no check-in (D-03-02). A row before its approval was never invited, so it is not "waiting" (D-06-12).
 */
export function anInvitationWaiting(r: { invitedAt?: Date | string | null; acceptedAt?: Date | string | null; awaitingSeat?: boolean | null; partyType?: string | null; ground?: { status?: string | null } | null }): boolean {
  if (r.partyType === 'INITIATOR') return false;
  return !!r.invitedAt && !r.acceptedAt && !r.awaitingSeat && r.ground?.status !== 'AWAITING_APPROVAL';
}

/** The invitations waiting for somebody in one organisation. One that waits is a check-in open for them, since writing accepts it. */
export async function theInvitationsWaitingFor(prisma: any, organizationId: string, who: { personId: string | null; userId: string | null; email?: string | null }): Promise<{ email: string | null; person: any; waiting: any[] }> {
  const person = who.personId ? await prisma.person.findFirst({ where: { id: who.personId, organizationId, active: true }, select: { id: true, email: true, givenName: true, familyName: true, displayName: true } }) : null;
  const signIn = !person?.email && !who.email && who.userId ? await prisma.user.findUnique({ where: { id: who.userId }, select: { email: true } }).catch(() => null) : null;
  const email = person?.email ?? who.email ?? signIn?.email ?? null;
  if (!email) return { email: null, person, waiting: [] };
  const rows: any[] = (await prisma.groundParticipant.findMany({
    where: { email: { equals: email, mode: 'insensitive' }, acceptedAt: null, leftAt: null, invitedAt: { not: null }, ground: { organizationId, status: { notIn: [...A_GROUND_IS_OVER] } } },
    orderBy: { createdAt: 'asc' },
    select: { id: true, userId: true, inviteToken: true, nameGiven: true, invitedAt: true, acceptedAt: true, awaitingSeat: true, partyType: true, groundId: true, ground: { select: { status: true, label: true } } },
  })) ?? [];
  const waiting = rows.filter(anInvitationWaiting);
  return { email, person, waiting };
}

/**
 * THE FIRST MESSAGE FROM AN ADDRESS OR NUMBER THE LEAD PUT ON A CHECK-IN ACCEPTS EVERY INVITATION WAITING FOR IT, on WhatsApp and by mail alike
 * (Hafsah, 13 October 2026, D2: "First contact can be on WhatsApp if your company adds your number"; round 3, group 3, for mail). Brian sent Hi
 * and was told nothing was open because he had not opened the email; Fatuma wrote five emails and her check-in never opened. The company's own
 * record is its word for who they are, so writing accepts each invitation waiting, oldest first, as opening the email would.
 *
 * REPLYING IS ACCEPTING, FOR EVERY INVITATION THAT WENT (20-day run, sweep 1, fix B2). The invitation says "answer right here", so a reply is the
 * acceptance. Only an invitation that went counts (anInvitationWaiting): Johan's and Lerato's oldest rows were check-ins still waiting for an
 * admin, whose accept refused, and that one refusal stopped their real S07 invitation being accepted, so every message met "the invitation has
 * not been accepted yet" (D-06-12). Each invitation is accepted on its own, so one that cannot be never stops the rest. A row with a sign-in made
 * at setup is stamped accepted (what pressing Join does for it, without mailing a sign-in link); a row with none is accepted through the
 * invitation's own accept, which makes the sign-in, with a token made for it where the row has none (Ivan, invited and never sent a link,
 * D-03-06).
 *
 * `accept` is the invitation's own accept (participants.service.ts). Returns their sign-in, or null when they have none and none could be made.
 */
export async function acceptTheInvitationsWaiting(
  prisma: any,
  accept: ((token: string) => Promise<unknown>) | null | undefined,
  organizationId: string,
  who: { personId: string | null; userId: string | null; email?: string | null },
  log?: (said: string) => void,
): Promise<string | null> {
  if (!accept) return null;
  const { email, person, waiting } = await theInvitationsWaitingFor(prisma, organizationId, who);
  if (!waiting.length) return null;
  let joined = 0;
  for (const w of waiting) {
    try {
      if (w.userId) {
        await prisma.groundParticipant.updateMany({ where: { id: w.id, acceptedAt: null }, data: { acceptedAt: new Date() } });
      } else {
        const token = w.inviteToken ?? crypto.randomBytes(32).toString('hex');
        /* The fourteen days are the emailed link's, not the person's: Garba wrote three weeks after he was invited, and his IDEC request was refused (27 November 2026). */
        await prisma.groundParticipant.updateMany({ where: { id: w.id, userId: null }, data: { inviteToken: token, inviteTokenExpiresAt: null } });
        await accept(token);
      }
      joined++;
    } catch (err: any) {
      log?.(`Could not accept an invitation waiting: ${err?.message ?? err}`);
    }
  }
  if (!joined) return null;
  const user = await prisma.user.findFirst({ where: { email: { equals: email, mode: 'insensitive' }, deletedAt: null }, select: { id: true } });
  if (!user) return null;
  if (person) await prisma.person.updateMany({ where: { id: person.id, linkedUserId: null }, data: { linkedUserId: user.id } }).catch(() => undefined);
  /* THEIR NAME COMES WITH THEM (polish round 1, 26 October 2026): the name the organisation gave them goes on a sign-in that has none. */
  const theName = String(person?.displayName ?? '').trim() || [person?.givenName, person?.familyName].filter(Boolean).join(' ').trim() || String(waiting[0].nameGiven ?? '').trim();
  const firstName = String(person?.givenName ?? '').trim() || theName.split(/\s+/)[0] || '';
  const last = String(person?.familyName ?? '').trim() || theName.split(/\s+/).slice(1).join(' ') || '';
  if (firstName) await prisma.user.updateMany({ where: { id: user.id, firstName: '' }, data: { firstName, ...(last ? { lastName: last } : {}) } }).catch(() => undefined);
  log?.('Somebody joined their check-in by writing from the address or number their organisation added.');
  return user.id;
}
