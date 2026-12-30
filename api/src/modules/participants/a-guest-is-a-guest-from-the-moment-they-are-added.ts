import { GUEST_ROLE } from './joining-a-second-organisation';
import { theirOwnRosterEntry } from '../ask/their-own-roster-entry';
import { theRoleTheyTakeHere } from './somebody-from-another-company';
import { takesASeat, theSeatsTaken, seatsFor } from '../../common/seats';
import { canSignIn } from '../grounds/can-sign-in';

/**
 * SOMEBODY FROM ANOTHER ORGANISATION IS A GUEST HERE FROM THE MOMENT THEY ARE ADDED (U.4 review).
 *
 * The guest membership was only written by accept(), when they clicked the invitation. Until then
 * somebody from another company, added to one of this organisation's check-ins, was on no row of
 * the People page, the "Guests" filter showed nobody, and they could not switch to this
 * organisation to find the check-in they had been told about.
 *
 * So when the address belongs to an account that lives elsewhere, the same GUEST membership accept()
 * writes is written when they are added. accept() upserts it without changing it, so a second write
 * never happens and a role an admin gave them later is kept.
 *
 * HOW THE DOOR RULE IS KEPT (nobody-joins-your-company-by-being-invited-to-a-check-in.ts): a guest is
 * not a member. The role is GUEST, never MEMBER and never their role at home. A guest holds no keys
 * here: they cannot open a check-in or invite this organisation's people, they are listed as "Guest"
 * and never as one of the organisation's people, and their colleague list is only the people on their
 * own check-ins (common/colleagues.ts). Nothing here creates an account or links the participant row:
 * somebody with no account is left exactly as before, for accept() to create and, unless an admin
 * here added them, to wait for an admin.
 */
type Db = {
  user: { findUnique: (a: any) => Promise<any> };
  organizationMembership: { findUnique: (a: any) => Promise<any>; create: (a: any) => Promise<any>; update?: (a: any) => Promise<any> };
};

/**
 * A PERSON TAKES A SEAT THE MOMENT AN ADMIN SAYS YES (Hafsah, 26 November 2026).
 *
 * "Anyone invited to a check-in takes a seat the moment admin approves, they see who takes the seat and approve and pay if
 * needed." And: "Leads can add people to a check-in. If they are not part of the org yet, or a guest, the admin receives the list
 * with people added and they have to approve within a week and add them to a seat, or they can't keep checking in."
 *
 * So a person is placed here the moment they are added, whoever adds them:
 *   - added by an admin (or named on a check-in an admin approved): the admin's yes, so they hold a seat now, or are held for one
 *     when the plan has no room (`held`);
 *   - a guest from another company who takes no seat (inside the free five for each paid person, common/seats.ts takesASeat): in,
 *     whoever added them, with nothing for an admin to say yes to, since a yes is about the money. The admins are told on Today
 *     (Hafsah, 15 December 2026, 20-day run D-074: Peter Otieno, free, waited to be let in and was asked about twice);
 *   - added by anybody else, when they are new here or a guest who would take a seat: in, with no seat yet, and a request for an admin to answer
 *     (`MembershipRequest`, PENDING, from today). They can do their own check-in at once; the board and the reports open when an
 *     admin lets them in (privacy row 5, kept: Hafsah chose "own check-in only", 26 November 2026). A week with no yes pauses
 *     their check-ins (grounds.cron.ts) and keeps what they said.
 *
 * Their account is made here at that moment, exactly as an invitation from People makes one (auth.service.ts teamInvite), so the
 * seat count is right from the start and accept() finds them already placed. Somebody already in the organisation is left alone.
 */
type DbWithUsers = Db & {
  organization?: { findUnique: (a: any) => Promise<any> };
  person?: { findFirst: (a: any) => Promise<any> };
  user: { findUnique: (a: any) => Promise<any>; create: (a: any) => Promise<any>; update?: (a: any) => Promise<any> };
  organizationMembership: Db['organizationMembership'] & { upsert: (a: any) => Promise<any>; updateMany?: (a: any) => Promise<any> };
  membershipRequest: { upsert: (a: any) => Promise<any>; updateMany: (a: any) => Promise<any> };
};
/**
 * How somebody came in. `addedBy` and `groundId` are null for somebody on the list who asked for their own sign-in by chat.
 * `seatsIncluded` is what the plan includes, for an admin's yes: null when the plan has no limit. The caller reads it from billing;
 * the seats are counted here, under the lock, so two admins cannot both give the last seat. Not given, nobody can say there is room,
 * so they are held for a seat. `role` is the role an admin chose on an invitation to the organisation; otherwise the kind of person
 * they are decides it. `joinedHow` is the organisation's own link or domain, kept on the membership.
 */
export interface HowTheyWereAdded {
  name?: string | null;
  byAnAdmin: boolean;
  addedBy: string | null;
  groundId: string | null;
  seatsIncluded?: number | null;
  role?: string;
  joinedHow?: string;
  /** They opened a check-in's join link, shared with many people: `addedBy` is who runs it, but nobody invited them. */
  byALink?: boolean;
  /** The company the person adding them said they answer for (GroundParticipant.organisationGiven): by that word they are from another company (D-01-R7-01). */
  from?: string | null;
}
export type APlace = 'already here' | 'a seat' | 'a free guest' | 'held for a seat' | 'waiting for a yes';

/**
 * AN INVITATION THAT STANDS (third review, item 1): a place on a check-in with no sign-in joined to it yet, that the person has not left
 * or been taken off, on a check-in that is not still waiting for an admin's approval. A check-in that waits places nobody; a declined one
 * has taken everybody off it. Only one of these brings somebody into the organisation when they sign up or sign in.
 */
export function anInvitationThatStands(email: string) {
  return { email: email.trim().toLowerCase(), userId: null, leftAt: null, ground: { status: { not: 'AWAITING_APPROVAL' as const } } };
}

/**
 * THE ONE OWNER OF HOW A PERSON COMES INTO AN ORGANISATION (20-day run, group C third review). Every way in calls this: a check-in's
 * people, its lead, an approval, the join link, an invitation accepted, a sign-up or Google sign-in of somebody invited, the door's
 * yes, the organisation's own link and domain, an invitation from People, the roster, and an executive's onboarding. Nothing else
 * writes a membership or a let-in request for a person coming in.
 *
 * ONE PLACE AT A TIME IN EACH ORGANISATION. The seats are counted and the place written as one step, under a lock held for the
 * organisation until the transaction ends, so two leads at the free limit cannot both let a guest in free, and two admins cannot
 * both give the last seat. A caller already in a transaction passes it; otherwise one is opened here.
 */
export async function theirPlaceHereOnceAdded(db: DbWithUsers, organizationId: string, email: string, how: HowTheyWereAdded): Promise<APlace> {
  const inTurn = async (tx: any) => {
    await tx.$executeRaw`SELECT pg_advisory_xact_lock(hashtext(${`a place in ${organizationId}`}))`;
    return theirPlace(tx, organizationId, email, how);
  };
  const db_ = db as any;
  const placed: APlace = typeof db_.$transaction === 'function' ? await db_.$transaction(inTurn) : await inTurn(db);
  /*
   * AND A ROW ON THE ORGANISATION'S ROSTER, WHATEVER CONTACT THEY WERE GIVEN (Halden quarter test, round 3, group 3; Msingi M1). A roster row was
   * made only when somebody's WhatsApp number was added, so Tobi, put on a check-in by his address alone, was nobody to the email door and his
   * mail was filed as a stranger's. The roster entry their sign-in would get on their first question to Ask is made now, by the same claim-or-make.
   */
  const user = await db.user.findUnique({ where: { email: email.trim().toLowerCase() }, select: { id: true, isActive: true, deletedAt: true } });
  if (user && !user.deletedAt && user.isActive !== false) await theirOwnRosterEntry(db, organizationId, user.id).catch(() => null);
  return placed;
}

/** Whether one more fits the plan, by the one seat rule: a guest inside the free allowance takes no seat; one of the organisation's own people frees five guests too. */
function roomForOneMore(taken: { paid: number; guests: number; seats: number }, aGuest: boolean, seatsIncluded: number | null | undefined): boolean {
  if (seatsIncluded === null) return true;
  if (seatsIncluded === undefined) return false;
  if (!takesASeat(taken, aGuest)) return true;
  const withThem = aGuest ? seatsFor(taken.paid, taken.guests + 1) : seatsFor(taken.paid + 1, taken.guests);
  return withThem - 1 < seatsIncluded;
}

async function theirPlace(db: DbWithUsers, organizationId: string, email: string, how: HowTheyWereAdded): Promise<APlace> {
  const lower = email.trim().toLowerCase();
  let user = await db.user.findUnique({ where: { email: lower }, select: { id: true, organizationId: true, isActive: true, deletedAt: true, passwordHash: true, googleId: true } });
  if (user?.deletedAt) return 'already here';
  if (user && user.isActive === false) {
    /* Switched off by an admin, a sign-in that can be used: removed, and not brought back by being added. One that can never sign in
       (a lead made for a declined check-in) is somebody new again. */
    if (canSignIn(user)) return 'already here';
    await db.user.update!({ where: { id: user.id }, data: { isActive: true } });
  }
  const here = user ? await db.organizationMembership.findUnique({ where: { userId_organizationId: { userId: user.id, organizationId } }, select: { id: true, heldForASeat: true, role: true } }) : null;
  /* In already, holding a seat. */
  if (here && !here.heldForASeat) return 'already here';
  /* Counted before their own sign-in or place is made, so the person being placed is never counted among the seats already taken. */
  const taken = await theSeatsTaken(db as any, organizationId).catch(() => ({ paid: 0, guests: 1e9, seats: 1e9 }));
  /* A count that fails gives nobody a free place or a seat: the money answer is the careful one. */
  /*
   * The kind of person they are decides their role (somebody-from-another-company.ts, D-037): an account that lives elsewhere, or a new
   * address at another company's domain, is a guest here; anybody else is one of this organisation's people. An account already made here
   * stays one of its people. An admin's invitation to the organisation gives the role the admin chose.
   */
  const role: string = here?.role
    ?? how.role
    ?? (!user ? await theRoleTheyTakeHere(db, organizationId, lower, null, how.from) : user.organizationId === organizationId || !user.organizationId ? 'MEMBER' : GUEST_ROLE);
  const aGuest = role === GUEST_ROLE;
  /* Already counted among the seats: a sign-in of this organisation's own with no membership row. */
  const counted = !!user && !here && user.organizationId === organizationId;
  const room = how.byAnAdmin && (counted || roomForOneMore(taken, aGuest, how.seatsIncluded));
  const free = !how.byAnAdmin && aGuest && !takesASeat(taken, true);
  if (here) {
    if (how.byAnAdmin) {
      await letThemIn(db, organizationId, user!.id, how.addedBy as string, !room);
      return room ? 'a seat' : 'held for a seat';
    }
    if (free) {
      await letThemIn(db, organizationId, user!.id, how.addedBy as string);
      return 'a free guest';
    }
    /* An admin already said yes and there was no seat: they stay held for one, and nobody but an admin making room changes that. */
    if (await (db as any).membershipRequest.findFirst?.({ where: { organizationId, userId: user!.id, status: 'APPROVED' }, select: { id: true } })) return 'held for a seat';
  } else {
    const noSeatYet = how.byAnAdmin ? !room : !free;
    const joinedHow = how.joinedHow ? { joinedHow: how.joinedHow } : {};
    if (!user) {
      const typed = (how.name ?? '').replace(/\s+/g, ' ').trim();
      const localPart = lower.split('@')[0].replace(/[._\-+]/g, ' ').trim();
      const firstName = (typed ? typed.split(' ')[0] : localPart.charAt(0).toUpperCase() + localPart.slice(1).split(' ')[0]).slice(0, 40) || 'there';
      const lastName = typed ? typed.split(' ').slice(1).join(' ').slice(0, 100) : '';
      /* Their place comes nested in the same create, so the database's own hook adds no second, unheld one (prisma.service.ts). */
      user = await db.user.create({ data: { organizationId, email: lower, firstName, lastName, role, isEmailVerified: false, memberships: { create: { organizationId, role, heldForASeat: noSeatYet, ...joinedHow } } } });
    } else {
      await db.organizationMembership.upsert({
        where: { userId_organizationId: { userId: user.id, organizationId } },
        create: { userId: user.id, organizationId, role, heldForASeat: noSeatYet, ...joinedHow },
        update: { heldForASeat: noSeatYet },
      });
    }
    if (how.byAnAdmin) {
      /* The admin's yes answers any request they had made, as letting them in from People does. */
      await letThemIn(db, organizationId, user!.id, how.addedBy as string, !room);
      return room ? 'a seat' : 'held for a seat';
    }
    if (free) return 'a free guest';
  }
  /* WAITING ALWAYS HAS A REQUEST (third review, item 5): written, or reopened if an earlier one was answered, so an admin is always asked.
     When it was asked is this moment, by this server's clock, for a new request or a reopened one: the admins are told of it from that
     (somebody-is-waiting-at-the-door.ts). One already waiting keeps its moment, so they are not told twice. */
  const before = await (db as any).membershipRequest.findUnique?.({ where: { organizationId_userId: { organizationId, userId: user!.id } }, select: { status: true } });
  const askedNow = before?.status === 'PENDING' ? {} : { createdAt: new Date() };
  /* How they came this time, written the same on a new request and a reopened one, so the admins are never told an older way in (seventh review, item 2). */
  const howTheyCame = { requestedByUserId: how.addedBy, groundId: how.groundId ?? null, viaInvitation: !!how.addedBy && !how.byALink };
  await db.membershipRequest.upsert({
    where: { organizationId_userId: { organizationId, userId: user!.id } },
    create: { organizationId, userId: user!.id, email: lower, ...howTheyCame, ...askedNow },
    update: before?.status === 'PENDING' ? { status: 'PENDING' } : { status: 'PENDING', decidedByUserId: null, decidedAt: null, ...howTheyCame, ...askedNow },
  });
  return 'waiting for a yes';
}

/**
 * LET THEM IN: THE ONE WRITE OF AN ADMIN'S YES. Their seat (unless `held`, when the plan has no room), their request answered, and
 * any check-in paused because the week ran out started again. Read by People's "Let in", by Ask, by an admin adding them, and by an
 * admin approving a check-in they are named on.
 */
export async function letThemIn(db: any, organizationId: string, userId: string, adminUserId: string, held = false): Promise<void> {
  await db.organizationMembership.updateMany({ where: { userId, organizationId }, data: { heldForASeat: !!held } });
  await db.membershipRequest.updateMany({
    where: { userId, organizationId, status: 'PENDING' },
    data: { status: 'APPROVED', decidedByUserId: adminUserId, decidedAt: new Date() },
  });
  if (!held) {
    /* Only the check-ins they were already invited to and paused on; somebody held because there was no room is released by the seat queue, which also sends their invitation. */
    await db.groundParticipant.updateMany({ where: { userId, awaitingSeat: true, invitedAt: { not: null }, leftAt: null, ground: { organizationId } }, data: { awaitingSeat: false } });
  }
}

/** How long an admin has to let in somebody a lead added, while they check in (Hafsah, 26 November 2026: "within a week"). */
export const A_WEEK_TO_SAY_YES_MS = 7 * 24 * 60 * 60 * 1000;

/** When the week for this request runs out. The one place the date is worked out, for the pause and for every sentence that says it. */
export const theWeekEnds = (askedAt: Date | string): Date => new Date(new Date(askedAt).getTime() + A_WEEK_TO_SAY_YES_MS);

/**
 * A WEEK WITH NO YES PAUSES THEIR CHECK-INS. Every check-in of this organisation they were invited to is held, the same hold as
 * somebody with no seat (held-for-a-seat.ts): no new session, no reminder, and what they already said stays theirs to read. Letting
 * them in later (letThemIn) starts it again. Run by the clock; nothing here is sent to anybody.
 */
export async function pauseThoseNotLetInWithinAWeek(db: any, now: Date = new Date()): Promise<number> {
  const due: { userId: string; organizationId: string }[] = await db.membershipRequest.findMany({
    where: { status: 'PENDING', groundId: { not: null }, createdAt: { lte: new Date(now.getTime() - A_WEEK_TO_SAY_YES_MS) } },
    select: { userId: true, organizationId: true },
  });
  let paused = 0;
  for (const r of due) {
    const here = await db.organizationMembership.findUnique({ where: { userId_organizationId: { userId: r.userId, organizationId: r.organizationId } }, select: { heldForASeat: true } });
    if (!here?.heldForASeat) continue;
    const res = await db.groundParticipant.updateMany({ where: { userId: r.userId, awaitingSeat: false, leftAt: null, ground: { organizationId: r.organizationId } }, data: { awaitingSeat: true } });
    paused += res?.count ?? 0;
  }
  return paused;
}

const aDay = (d: Date) => d.toLocaleDateString('en-GB', { weekday: 'long', day: 'numeric', month: 'long', timeZone: 'Africa/Lagos' });

/** "They can check in until Wednesday 3 December. After that their check-ins pause until you let them in." Or, once it has passed, that they are paused. */
export function theWeekSays(askedAt: Date | string, now: Date = new Date()): string {
  const ends = theWeekEnds(askedAt);
  return ends.getTime() > now.getTime()
    ? `They can check in until ${aDay(ends)}. After that their check-ins pause until you let them in.`
    : 'Their week ran out, so their check-ins are paused until you let them in. What they already said is kept.';
}

/** The same for several people, said once from the first week to run out. */
export function theWeeksSay(askedAt: (Date | string)[], now: Date = new Date()): string | null {
  const first = askedAt.map((d) => theWeekEnds(d)).sort((a, b) => a.getTime() - b.getTime())[0];
  if (!first) return null;
  return first.getTime() > now.getTime()
    ? `Each of them can check in for a week after they were added, and the first week runs out on ${aDay(first)}.`
    : 'The week has run out for at least one of them, so their check-ins are paused until you let them in.';
}
