import { ForbiddenException, NotFoundException } from '@nestjs/common';
import { formsOfTheSameNumber } from '../whatsapp/a-number-whatsapp-can-reach';
import { runsOrSetItUp } from '../grounds/who-may-read-this-check-in';

/** What somebody who was removed reads if they open the check-in anyway (fix plan 17 November, group C2). */
export const REMOVED_FROM_THE_CHECK_IN = 'You were removed from this check-in, so you can no longer open it. If that is a mistake, ask the person who runs it.';

/** The same, for somebody who opens an old invitation link of a check-in they were removed from. */
export const REMOVED_FROM_THE_CHECK_IN_BY_LINK = 'You were removed from this check-in, so this link no longer opens it. If that is a mistake, ask the person who runs it.';

/** What the sign-in page reads for an address whose person was removed (run 5, 19 November: it said "I sent a sign-in link", which was not true). */
export const REMOVED_FROM_THE_CHECK_IN_AT_SIGN_IN = 'You were removed from the check-in this address was on, so I did not send a sign-in link. If that is a mistake, ask the person who runs it.';

/**
 * AN ADDRESS THAT BELONGS TO SOMEBODY WHO WAS REMOVED (run 4, 18 November). Removing a person who has no other organisation turns their
 * sign-in off and clears its address, so the sign-in page took their own address for a stranger's and mailed a sign-up link "If this is
 * your first time ...". The check-ins they were removed from still hold the address (`leftAt`), and that is the one place it is known.
 * True only where no live sign-in holds the address and no seat is still held. THE ONE OWNER of "who may no longer be written to or answered"
 * (run 7, 22 November): the mail door, the WhatsApp send door and the WhatsApp inbound path all ask this, by address or by number.
 */
export async function aPersonWhoWasRemoved(
  prisma: any,
  who: string | { email?: string | null; phone?: string | null },
): Promise<boolean> {
  const from = typeof who === 'string' ? { email: who } : who;
  if (!prisma?.groundParticipant?.findFirst || (!from.email && !from.phone)) return false;
  /* An address and a number are one person: the roster and the sign-in hold both, and a removed person's sign-in is turned off but its number stays. */
  const emails = new Set<string>(from.email ? [from.email.trim().toLowerCase()] : []);
  const userIds = new Set<string>();
  if (from.phone) {
    const forms = formsOfTheSameNumber(from.phone);
    const people: any[] = await Promise.resolve(prisma.person?.findMany?.({ where: { phone: { in: forms } }, select: { email: true, linkedUserId: true } })).then((r) => r ?? []).catch(() => []);
    for (const p of people) { if (p.email) emails.add(String(p.email).trim().toLowerCase()); if (p.linkedUserId) userIds.add(p.linkedUserId); }
    const users: any[] = await Promise.resolve(prisma.user?.findMany?.({ where: { phoneNumber: { in: forms } }, select: { id: true } })).then((r) => r ?? []).catch(() => []);
    for (const u of users) userIds.add(u.id);
  }
  const byEmail = emails.size ? [{ email: { in: [...emails], mode: 'insensitive' } }] : [];
  const mine = [...byEmail, ...(userIds.size ? [{ userId: { in: [...userIds] } }] : [])];
  if (!mine.length) return false;
  const left = await Promise.resolve(prisma.groundParticipant.findFirst({ where: { OR: mine, leftAt: { not: null } }, select: { id: true } })).catch(() => null);
  if (!left) return false;
  /* Still here anywhere else: a live sign-in on the address, or a seat that has not been left. Then the mail and the answers go on. */
  const live = await Promise.resolve(prisma.user?.findFirst?.({ where: { OR: [...byEmail, ...(userIds.size ? [{ id: { in: [...userIds] } }] : [])], deletedAt: null, isActive: true }, select: { id: true } })).catch(() => null);
  if (live) return false;
  const seated = await Promise.resolve(prisma.groundParticipant.findFirst({ where: { OR: mine, leftAt: null }, select: { id: true } })).catch(() => null);
  return !seated;
}

/** What somebody held for a seat reads if they open the link anyway (U.4 re-review). */
export const HELD_FOR_A_SEAT = 'This check-in cannot start for you yet, because there is no seat for you on the plan. You will get your invitation as soon as there is one.';

/**
 * IN, WITH NO SEAT YET, WAITING FOR AN ADMIN'S YES (Hafsah, 26 November 2026). Somebody new here, or a guest, added to a check-in by
 * somebody who is not an admin, checks in at once and has a week for an admin to let them in. Their own check-in only: the board, the
 * reports and what colleagues said open once they are let in (privacy row 5, kept by her choice). The fact is their membership here,
 * held for a seat, with their request still waiting. A lookup that fails says they are waiting: the more private answer.
 */
export const WAITING_FOR_AN_ADMINS_YES = 'An admin has not let you into this organisation yet, so the board and the reports open once they do. You can do your own check-in in the meantime.';
export async function waitingForAnAdminsYes(prisma: any, groundId: string | null | undefined, userId: string | null | undefined): Promise<boolean> {
  if (!groundId || !userId || !prisma?.ground?.findUnique) return false;
  try {
    const ground = await prisma.ground.findUnique({ where: { id: groundId }, select: { organizationId: true } });
    if (!ground) return false;
    return await waitingForAnAdminsYesIn(prisma, ground.organizationId, userId);
  } catch {
    return true;
  }
}

/**
 * THE SAME FACT, FOR AN ORGANISATION (third review, item 6): the one reader of "waiting to be let in". Their place here is held and their
 * request is still waiting for an admin. Every page, list and refusal that asks whether somebody is waiting asks this; nothing reads the
 * old account-wide flag any more. A lookup that fails says they are waiting: the more private answer.
 */
export async function waitingForAnAdminsYesIn(prisma: any, organizationId: string | null | undefined, userId: string | null | undefined): Promise<boolean> {
  if (!organizationId || !userId || !prisma?.organizationMembership?.findUnique || !prisma?.membershipRequest?.findFirst) return false;
  try {
    const here = await prisma.organizationMembership.findUnique({ where: { userId_organizationId: { userId, organizationId } }, select: { heldForASeat: true } });
    if (!here?.heldForASeat) return false;
    return !!(await prisma.membershipRequest.findFirst({ where: { userId, organizationId, status: 'PENDING' }, select: { id: true } }));
  } catch {
    return true;
  }
}


/**
 * THE ROLE A PERSON HOLDS HERE, FOR EVERY RULE ABOUT WHAT THEY MAY DO (third review, items 6 and 8). Their membership's role, once they are
 * in: nobody's while their place is held, waiting for an admin's yes or for a seat, and nobody's when there is no membership or it cannot
 * be read. So a guest, or somebody not let in yet, is never shown or given a member's keys.
 */
export async function theRoleTheyHoldHere(prisma: any, organizationId: string | null | undefined, userId: string | null | undefined): Promise<string | null> {
  if (!organizationId || !userId) return null;
  const here = await Promise.resolve()
    .then(() => prisma.organizationMembership.findUnique({ where: { userId_organizationId: { userId, organizationId } }, select: { role: true, heldForASeat: true } }))
    .catch(() => null);
  return here && !here.heldForASeat ? (here.role ?? null) : null;
}

/** Whether a role read by theRoleTheyHoldHere is a member's: not a guest, and not null (waiting, held, no place here, or unreadable). */
export const aMemberHere = (role: string | null) => !!role && role !== 'GUEST';

const NOT_FOUND = 'That check-in could not be found, so go back to your check-ins and open it from the list.';

/**
 * WHETHER THEY BELONG TO THE ORGANISATION THE CHECK-IN IS IN: a membership there, whatever organisation their sign-in calls home. True or
 * false where it can be read; null where this database has no way to say (no such lookup), which claims nothing. A lookup that fails is
 * false, the more private answer.
 */
export async function theyBelongToItsOrganisation(prisma: any, groundId: string, userId: string): Promise<boolean | null> {
  if (!prisma?.organizationMembership?.findUnique || !prisma?.ground?.findUnique) return null;
  try {
    const ground = await prisma.ground.findUnique({ where: { id: groundId }, select: { organizationId: true } });
    if (!ground?.organizationId) return null;
    return !!(await prisma.organizationMembership.findUnique({ where: { userId_organizationId: { userId, organizationId: ground.organizationId } }, select: { id: true } }));
  } catch {
    return false;
  }
}

/**
 * NOBODY HELD FOR A SEAT READS ANYTHING OF THE CHECK-IN (privacy sweep, 5 October 2026, finding 3; privacy row 5, kept by decision 93).
 *
 * The schema promises it for `awaitingSeat`: "Nothing reaches the person until then." Only the invitation page kept it. Someone held for
 * a seat who had a sign-in read the board, the reports and a colleague's words. Every read of a check-in asks this first, before it looks
 * anything else up, and answers one sentence, the one the invitation page already gives. The same refusal for everyone held, so it says
 * nothing about the check-in itself.
 *
 * A lookup that fails refuses too: the more private answer when the fact cannot be read.
 */
export async function refuseSomeoneHeldForASeat(
  prisma: any,
  groundId: string | null | undefined,
  userId: string | null | undefined,
): Promise<void> {
  if (!groundId || !userId) return;
  const row = await theirPlaceIn(prisma, groundId, userId);
  /* Removed first, then held or waiting, each with its own sentence; whether they belong to the organisation last (refuseSomeoneNoLongerIn). */
  if (removedFromIt(userId, row)) throw new ForbiddenException(REMOVED_FROM_THE_CHECK_IN);
  if (row?.awaitingSeat === true) throw new ForbiddenException(HELD_FOR_A_SEAT);
  /* And somebody waiting for an admin's yes in THIS check-in's organisation, whatever organisation their sign-in calls home (fifth review, item 1). */
  if (await waitingForAnAdminsYes(prisma, groundId, userId)) throw new ForbiddenException(WAITING_FOR_AN_ADMINS_YES);
  await refuseSomeoneNoLongerIn(prisma, groundId, userId, row);
}

/* An ended place is a removal only for somebody the check-in does not report to. Handing it over ends the old lead's place and keeps it
   reporting to them (handing-a-check-in-over.ts), so they read it by that rule, not as somebody removed (the 20 December demo run, F1.4). */
const removedFromIt = (userId: string, row: any) => !!row?.leftAt && !runsOrSetItUp(userId, row.ground ?? {});

/** Their row in the check-in, with what the two refusals read. A lookup that fails reads as held, the more private answer. */
async function theirPlaceIn(prisma: any, groundId: string, userId: string): Promise<any> {
  const find = prisma?.groundParticipant?.findFirst;
  return find
    ? await Promise.resolve(find.call(prisma!.groundParticipant, { where: { groundId, userId }, select: { awaitingSeat: true, leftAt: true, ground: { select: { initiatorId: true, createdByUserId: true } } } })).catch(() => ({ awaitingSeat: true }))
    : null;
}

/**
 * THE FIRST HALF OF THAT GATE, FOR WHAT SOMEBODY ADDS TO THEIR OWN CHECK-IN (decision of 27 December 2026). Somebody removed from the check-in,
 * or who does not belong to its organisation (Groundwork's own staff included), adds nothing to it. Somebody held for a seat, or waiting for an
 * admin's yes, still does their own check-in, so may still send a file or a location pin; what they may not do is read the check-in, which
 * the whole gate above refuses.
 */
export async function refuseSomeoneNoLongerIn(
  prisma: any,
  groundId: string | null | undefined,
  userId: string | null | undefined,
  row?: any,
): Promise<void> {
  if (!groundId || !userId) return;
  const place = row === undefined ? await theirPlaceIn(prisma, groundId, userId) : row;
  if (removedFromIt(userId, place)) throw new ForbiddenException(REMOVED_FROM_THE_CHECK_IN);
  /*
   * NOBODY READS AN ORGANISATION'S CHECK-IN WITHOUT BELONGING TO IT (Hafsah, 27 December 2026; recording 23, F3.1A). DIL removed the setup
   * team's Abubakar, and he still opened its Federal requests board, told "You can read this check-in's board and reports": he had set it
   * up, and setting it up, running it or having been in it was read as reach whatever organisation he still belonged to. Groundwork's own
   * staff are no exception. A guest from another company holds a guest's membership, so is a member here.
   */
  if ((await theyBelongToItsOrganisation(prisma, groundId, userId)) === false) {
    if (place?.leftAt) throw new ForbiddenException(REMOVED_FROM_THE_CHECK_IN);
    throw new NotFoundException(NOT_FOUND);
  }
}

/**
 * WHICH OF THESE CHECK-INS THE READER IS HELD FOR A SEAT ON (privacy row 5, kept by decision 93; second review, new leak A).
 *
 * The lists that read many check-ins at once (the check-in list, Today and You) cannot refuse one by one, so they ask this once and
 * leave those check-ins out whole: nothing of them, no goal, no report sentence, no card. The same fact as `refuseSomeoneHeldForASeat`
 * reads, from the same row. A reader with no user id, or no way to look it up, holds nothing back (as above); a lookup that fails
 * holds every one of them back, the more private answer.
 */
export async function theCheckInsHeldForASeat(
  prisma: any,
  groundIds: string[],
  userId: string | null | undefined,
): Promise<Set<string>> {
  const find = prisma?.groundParticipant?.findMany;
  if (!find || !userId || !groundIds.length) return new Set();
  const rows: any[] = await Promise.resolve(find.call(prisma!.groundParticipant, { where: { userId, awaitingSeat: true, groundId: { in: groundIds } }, select: { groundId: true, awaitingSeat: true } }))
    .then((r) => (Array.isArray(r) ? r : []))
    .catch(() => groundIds.map((groundId) => ({ groundId, awaitingSeat: true })));
  const held = new Set(rows.filter((r) => r?.awaitingSeat !== false && groundIds.includes(r?.groundId)).map((r) => r.groundId as string));
  /*
   * AND EVERY CHECK-IN OF AN ORGANISATION THE READER IS WAITING TO BE LET INTO (privacy row 5, kept by decision 93), by the one reader of
   * waiting (third review, item 6). The lists that read many check-ins at once hold them back whole; the person reaches their own check-in
   * from their invitation, where their own page is served narrowed to what is theirs (theHeldPersonWhoHasAnswered, 'waiting').
   */
  const where: any[] = await Promise.resolve().then(() => prisma.ground?.findMany?.({ where: { id: { in: groundIds } }, select: { id: true, organizationId: true } }))
    .then((r: any) => (Array.isArray(r) ? r : [])).catch(() => []);
  for (const orgId of [...new Set(where.map((g) => g.organizationId).filter(Boolean))] as string[]) {
    if (await waitingForAnAdminsYesIn(prisma, orgId, userId)) for (const g of where) if (g.organizationId === orgId) held.add(g.id);
  }
  return held;
}

/**
 * THE SAME FACT, AS A FILTER, FOR EVERY SWEEP THAT WRITES TO PEOPLE (second review, new leak C; privacy row 5, kept by decision 93).
 *
 * Nobody held for a seat is sent a reminder, a nudge, a summary or an announcement about the check-in: it has not started for them,
 * and what it says ("is overdue") is not true of somebody who has not been invited. Spread into the `participant` filter of a sweep.
 *
 * AND NOBODY WHO HAS LEFT (fix plan 17 November, group C). Mary was removed on day 28 and the sweeps went on opening her rounds, mailing
 * "Your next check-in is open" and "You've missed your last four check-ins. Lucy will see this", because the filter every sweep spreads asked
 * about seats and approval and never about having left. It is asked here, once, so no sweep has to remember it.
 */
export const NOT_HELD_FOR_A_SEAT = { awaitingSeat: false, leftAt: null } as const;

/**
 * WHO THE SWEEPS MAY WRITE TO (fifth review, item 3): nobody held for a seat, nobody who has left, and nobody waiting for an admin's yes in
 * the check-in's organisation. Somebody waiting is never chased, by a sweep or by Remind: the same fact waitingForAnAdminsYesIn reads (their
 * place there held, with a request still waiting), read once for everybody. A lookup that fails fails the sweep, so nobody is chased that run.
 */
export async function whoTheSweepsMayWriteTo(prisma: any): Promise<Record<string, unknown>> {
  if (!prisma?.membershipRequest?.findMany || !prisma?.organizationMembership?.findMany) return { ...NOT_HELD_FOR_A_SEAT };
  const asked: { userId: string; organizationId: string }[] = (await prisma.membershipRequest.findMany({ where: { status: 'PENDING' }, select: { userId: true, organizationId: true } })) ?? [];
  const held: { userId: string; organizationId: string }[] = asked.length
    ? (await prisma.organizationMembership.findMany({ where: { heldForASeat: true, OR: asked.map((a) => ({ userId: a.userId, organizationId: a.organizationId })) }, select: { userId: true, organizationId: true } })) ?? []
    : [];
  return held.length
    ? { ...NOT_HELD_FOR_A_SEAT, NOT: { OR: held.map((h) => ({ userId: h.userId, ground: { organizationId: h.organizationId } })) } }
    : { ...NOT_HELD_FOR_A_SEAT };
}

/** What somebody held for a seat who has already answered reads at the top of their own page (decision 110, B3). */
export const HELD_BUT_KEEPS_WHAT_THEY_SAID =
  'There is no seat for you on the plan right now, so you cannot answer a new check-in yet. What you already said and your own report are still yours to read. You will get your invitation as soon as there is a seat.';

/**
 * A PERSON HELD FOR A SEAT WHO HAS ALREADY ANSWERED KEEPS THEIR OWN PAGE (decision 110, B3; privacy row 5 and finding 7).
 *
 * The seat limit stops new participation only. So the check-in page is not refused to somebody who already gave an answer here: it is served
 * narrowed to what is theirs - the check-in's name, its status, their own row and their own sessions - with no colleague, no goal, no shared
 * report, no signal, no setting and no note. Somebody held who never answered is refused as before, with the same sentence. A lookup that fails
 * refuses: the more private answer.
 *
 * Returns true when the reader is held and has answered (so the page must be narrowed), false when they are not held, and throws otherwise.
 */
export async function theHeldPersonWhoHasAnswered(
  prisma: { groundParticipant?: { findFirst?: (args: any) => unknown }; checkIn?: { findFirst?: (args: any) => unknown } } | null | undefined,
  groundId: string | null | undefined,
  userId: string | null | undefined,
): Promise<false | 'held' | 'waiting'> {
  const find = prisma?.groundParticipant?.findFirst;
  if (!find || !groundId || !userId) return false;
  const row: any = await Promise.resolve(find.call(prisma!.groundParticipant, { where: { groundId, userId }, select: { id: true, awaitingSeat: true } }))
    .catch(() => ({ awaitingSeat: true }));
  /* In their week, waiting for an admin's yes: their own page, and they may answer (Hafsah, 26 November 2026). */
  if (row?.awaitingSeat !== true) return (await waitingForAnAdminsYes(prisma, groundId, userId)) ? 'waiting' : false;
  const findAnswer = prisma?.checkIn?.findFirst;
  if (!findAnswer || !row?.id) throw new ForbiddenException(HELD_FOR_A_SEAT);
  const answered: any = await Promise.resolve(findAnswer.call(prisma!.checkIn, { where: { groundId, participantId: row.id, completedAt: { not: null }, isSetup: false }, select: { id: true } }))
    .catch(() => null);
  if (!answered) throw new ForbiddenException(HELD_FOR_A_SEAT);
  return 'held';
}

/** The page of somebody held for a seat who has answered: only what is theirs, and plainly says why a new session is not open to them. */
export function whatSomeoneHeldForASeatReads(page: Record<string, any>, userId: string, why: 'held' | 'waiting' = 'held'): Record<string, any> {
  const mine = (Array.isArray(page.participants) ? page.participants : []).filter((p: any) => p?.userId === userId);
  const myIds = new Set(mine.map((p: any) => p.id));
  return {
    id: page.id,
    label: page.label,
    status: page.status,
    scenario: page.scenario,
    cadence: page.cadence,
    timelineDays: page.timelineDays ?? null,
    runsUntilEnded: page.runsUntilEnded ?? false,
    organizationId: page.organizationId,
    participants: mine,
    checkIns: (Array.isArray(page.checkIns) ? page.checkIns : []).filter((c: any) => myIds.has(c.participantId)),
    objectives: [],
    commitments: [],
    contextItems: [],
    signals: [],
    contextNotes: [],
    settingsChanges: [],
    report: null,
    baseline: null,
    joinToken: null,
    brief: null,
    asks: {},
    viewerIsInitiator: false,
    viewerRunsThisGround: false,
    mayChangeSetup: false,
    heldForASeat: why === 'held',
    saying: why === 'held' ? HELD_BUT_KEEPS_WHAT_THEY_SAID : WAITING_FOR_AN_ADMINS_YES,
  };
}
