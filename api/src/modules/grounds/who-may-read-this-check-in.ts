/**
 * WHO MAY READ THIS CHECK-IN: ONE RULE, IN ONE FILE, THAT EVERY READ CALLS.
 *
 * Fourteen places decided for themselves whether the caller ran a check-in, in two formulas that
 * did not agree on a security question: grounds.service asked `role === 'ADMIN' && same organisation`
 * ten times; reports.service asked `same organisation` four times and never asked for the role, so
 * any member of the organisation read every report in it with the lead's eyes (fix plan A2 made that
 * call - the grounds formula is the right one - and this file inherits it rather than re-deciding).
 * The board arrived at the same answer a third way. The list selected between two Prisma clauses on
 * `userRole === 'ADMIN'`. Nothing owned the question, so every new read invented an answer.
 *
 * In the style of a-ground-that-has-ended.ts: no database, no Nest, pure functions over the viewer
 * and the check-in. Three levels rather than a boolean, because the damage came from treating a
 * reader as either nobody or the lead:
 *
 *   own     their own record and their own words - a participant reads at least this
 *   shared  the shared report, the board, who has answered; never another person's exact words
 *   lead    the above plus the admin surfaces of the check-in they run
 *
 * The comment board.service.ts kept is kept here: an admin of THIS organisation runs the check-in;
 * an admin of a different one is a stranger. And the admin who SET IT UP and handed it to a lead
 * reads at `lead` - she was locked out of every board she had created - but does not hold the
 * lead's write powers; those ask runsIt(), which she is not.
 *
 * E5 (decided with this file): a LEAD reads at `shared` on the check-ins run from their own
 * department. The schema's note on UserRole, that a LEAD inherits nothing, is amended by this.
 */

import { GroundMode, GroundScenario } from '@prisma/client';
import { isEvaluationCheckIn, EVALUATION_SCENARIOS } from '../reports/is-this-an-evaluation-check-in';
import { theyMayReadThisRecord } from '../board/who-may-read-a-record';
import { peersAreNamedByDefaultOn } from '../reports/peers-are-named';

export interface Viewer {
  /** Who is reading. Needed to tell whether an admin was given access to an evaluation check-in (decision 5, request 78). */
  userId?: string | null;
  role?: string | null;
  organizationId?: string | null;
  /** The department of the Person linked to this user, when there is one. Null is "no department", never "everyone's". */
  department?: string | null;
  /** The address on their account, so an admin the lead named as the person it is about can be recognised before they are linked to the check-in (P11). */
  email?: string | null;
  /** They hold the chief executive or the finance duty here (readsTheOrganisationByDuty, suites/who-holds-each-duty.ts). `undefined` grants nothing. */
  readsByDuty?: boolean;
}

export interface CheckInInView {
  organizationId: string;
  /** Shared with its people, or kept private by its lead. Read for whoever reads by their duty, who reads only a shared one. `undefined` grants nothing. */
  mode?: string | null;
  /**
   * The scenario, because decision 5 and request 78 make an admin's reach depend on it: on a performance
   * plan, a promotion or a renewal an admin reads only what they run, set up or take part in. `undefined`
   * (a caller that forgot to select it) is treated as the strictest case, never as an ordinary check-in.
   */
  scenario: GroundScenario | null | undefined;
  initiatorId: string | null;
  createdByUserId?: string | null;
  participants?: { userId: string | null; email?: string | null; managingOnly?: boolean | null }[];
  /** The department of the Person linked to the lead who runs it, when known. */
  leadDepartment?: string | null;
  /**
   * Whether it is waiting for an admin to accept it, and which admin decided, so the admin asked to approve
   * an evaluation check-in can read it (decision 75, item 2). `undefined` grants nothing.
   */
  status?: string | null;
  approvedById?: string | null;
  /** The team's report, for whether it has been shared: a lead of the same department reads the check-in only once it is (D-326W). `undefined` grants nothing. */
  report?: { releasedAt?: Date | string | null } | null;
}

/** What a caller adds to its select so the rule can tell whether an admin was given access (request 78). */
export const WHAT_AN_ADMIN_NEEDS_TO_BE_GIVEN_ACCESS = {
  scenario: true,
  createdByUserId: true,
  participants: { select: { userId: true, email: true, managingOnly: true } },
  /* Decision 75, item 2: the admin asked to approve it reads it. */
  status: true,
  approvedById: true,
} as const;

export type ReadLevel = 'own' | 'shared' | 'lead';

/** Whether the lead named this reader, by address, among the people on the check-in. Case does not matter in an address. */
export function aPersonNamedAtSetup(viewer: Viewer | null | undefined, checkIn: Pick<CheckInInView, 'participants'>): boolean {
  const mine = (viewer?.email ?? '').trim().toLowerCase();
  return !!mine && (checkIn.participants ?? []).some((p) => (p.email ?? '').trim().toLowerCase() === mine);
}

/** An admin of THIS organisation. An admin of a different one is a stranger. Says nothing about evaluation check-ins. */
export function adminsTheOrg(viewer: Viewer | null | undefined, organizationId: string): boolean {
  return viewer?.role === 'ADMIN' && viewer.organizationId === organizationId;
}

/**
 * RUNS IT OR SET IT UP: the two ways an admin holds the admin's reach over an evaluation check-in.
 * An admin who only takes part in one reads it as a person in it does (the `own` level), not as the
 * manager, so a person being reviewed who happens to be an admin is never handed the manager's view.
 */
export function runsOrSetItUp(
  userId: string | null | undefined,
  checkIn: { initiatorId?: string | null; createdByUserId?: string | null },
): boolean {
  if (!userId) return false;
  return checkIn.initiatorId === userId || (!!checkIn.createdByUserId && checkIn.createdByUserId === userId);
}

/**
 * AN ADMIN OF THIS ORGANISATION, WHERE ADMINS HAVE REACH. On a performance plan, a promotion or a renewal
 * (`isEvaluationCheckIn`) an admin who was not given access is, for that check-in, as if they were not an
 * admin at all: they may not see it, and it is not listed (decision 5, request 78). Given access means they
 * run it, set it up, or take part in it; the first two keep the admin's reach, taking part reads as a
 * person in it does. Pass the viewer with their `userId`; without it, or without the scenario, the answer
 * on an evaluation check-in is no.
 */
export function adminsThisOrg(viewer: Viewer | null | undefined, checkIn: CheckInInView): boolean {
  if (!adminsTheOrg(viewer, checkIn.organizationId)) return false;
  /* An admin who takes part in it is, inside it, a person who takes part (decision 121, item 7), unless she also runs it or set it up. */
  if (takesPartWithoutRunningIt(viewer?.userId, checkIn)) return false;
  if (checkIn.scenario !== undefined && !isEvaluationCheckIn(checkIn.scenario)) return true;
  return runsOrSetItUp(viewer?.userId, checkIn);
}

/**
 * AN ADMIN WHO TAKES PART IN A CHECK-IN IS TREATED LIKE ANY PARTICIPANT INSIDE IT (decision 121, item 7). She reads what a person who takes part reads: no
 * brief, aims, private notes or lead-only sections. Unless she is also the one who runs it (its lead) or set it up, in which case nothing changes. She
 * keeps her admin role everywhere else: other check-ins, suites, People and settings, because this looks only at the check-in in front of her.
 */
export function takesPartWithoutRunningIt(
  userId: string | null | undefined,
  checkIn: { initiatorId?: string | null; createdByUserId?: string | null; participants?: { userId: string | null; managingOnly?: boolean | null }[] },
): boolean {
  if (!userId || runsOrSetItUp(userId, checkIn)) return false;
  /* Managing only is not checking in: that row is not taking part. */
  return (checkIn.participants ?? []).some((p) => p.userId === userId && !p.managingOnly);
}

/**
 * THE ADMIN ASKED TO APPROVE AN EVALUATION CHECK-IN READS IT (decision 75, item 2).
 *
 * A performance plan, a promotion or renewal, or a probation set up by a lead who is not an admin waits for
 * an admin to accept it. Every admin of the organisation is asked (the approval queue), so while it waits each
 * of them reads it as an admin with access does, to see what they are approving. Once it is decided, the admin
 * who decided keeps that access, and the others who were asked and did not decide go back to reading nothing.
 *
 * READING ONLY. This never makes them run it: `runsIt`, and every write that asks `adminsThisOrg`, are
 * unchanged, so they cannot change its setup, invite anybody or confirm anything. Nobody else gains anything:
 * a member, a lead or an admin of another organisation is never asked to approve.
 */
export function askedToApproveIt(viewer: Viewer | null | undefined, checkIn: CheckInInView): boolean {
  if (!adminsTheOrg(viewer, checkIn.organizationId)) return false;
  if (!viewer?.userId) return false;
  /* THE ADMIN THE LEAD NAMED AS THE PERSON IT IS ABOUT IS NOT ASKED TO APPROVE IT (decision 110, P11). While it waits, the people the lead named
     at setup are on it with no account linked yet, and nothing else says who it is about, so an admin who is its subject read their own plan's
     setup. The lead names them at setup; the match is on the address. They read as a person in it does, which is to say not at all, until they are invited. */
  if (aPersonNamedAtSetup(viewer, checkIn)) return false;
  if (checkIn.scenario === undefined || !isEvaluationCheckIn(checkIn.scenario)) return false;
  if (checkIn.status === 'AWAITING_APPROVAL') return true;
  return !!checkIn.approvedById && checkIn.approvedById === viewer.userId;
}

/**
 * AN ADMIN WHO MAY READ IT AS AN ADMIN: everything `adminsThisOrg` says yes to, and the admin asked to approve
 * an evaluation check-in (decision 75, item 2). For reads only; a write asks `adminsThisOrg` or `runsIt`.
 */
export function readsAsAnAdmin(viewer: Viewer | null | undefined, checkIn: CheckInInView): boolean {
  return adminsThisOrg(viewer, checkIn) || askedToApproveIt(viewer, checkIn);
}

/**
 * WHO READS THE LEAD'S PRIVATE PEOPLE NOTES AND HER PLAN FOR A PERSON (Hafsah, 21 October). The lead who runs the check-in, and an
 * admin of its organisation only if that admin set it up (`createdByUserId`) or approved it (`approvedById`). No other admin, however
 * much else of the check-in they read, and never anybody in it or outside it.
 */
export function readsTheLeadsPeopleNotes(
  viewer: Viewer | null | undefined,
  checkIn: { organizationId: string; initiatorId?: string | null; createdByUserId?: string | null; approvedById?: string | null },
): boolean {
  const userId = viewer?.userId;
  if (!userId) return false;
  if (checkIn.initiatorId === userId) return true;
  if (!adminsTheOrg(viewer, checkIn.organizationId)) return false;
  return (!!checkIn.createdByUserId && checkIn.createdByUserId === userId) || (!!checkIn.approvedById && checkIn.approvedById === userId);
}

/**
 * WHO ELSE READS THE LEAD'S PEOPLE NOTES, SAID AS IT IS (Hafsah, 21 October). Her People notes, and a plan (kept as one), are read by the
 * lead, and by an admin only if that admin set the check-in up or approved it (readsTheLeadsPeopleNotes, above); no other admin is served
 * them. So the sentences that say who reads them (the board's plan, References and resources' People) name exactly those admins, by
 * their first name, and say "Only you" where there are none. Empty where nobody else reads them.
 */
export async function theAdminsWhoAlsoReadYourPeopleNotes(
  prisma: any,
  ground: { organizationId: string; initiatorId: string; createdByUserId?: string | null; approvedById?: string | null },
): Promise<string> {
  const ids = [...new Set([ground.createdByUserId, ground.approvedById].filter((id): id is string => !!id && id !== ground.initiatorId))];
  if (!ids.length) return '';
  const users: any[] = (await Promise.resolve(prisma?.user?.findMany?.({ where: { id: { in: ids } }, select: { id: true, firstName: true, role: true, organizationId: true } })).catch(() => [])) ?? [];
  const admin = (id: string | null | undefined) => users.find((u) => u.id === id && u.role === 'ADMIN' && u.organizationId === ground.organizationId) ?? null;
  const setUp = ground.createdByUserId && ground.createdByUserId !== ground.initiatorId ? admin(ground.createdByUserId) : null;
  const approved = ground.approvedById && ground.approvedById !== ground.initiatorId ? admin(ground.approvedById) : null;
  const named = (u: any, role: string) => (String(u.firstName ?? '').trim() ? `${String(u.firstName).trim()}, the admin who ${role}` : `the admin who ${role}`);
  if (setUp && approved && setUp.id === approved.id) return named(setUp, 'set up and approved this check-in');
  if (setUp && approved) return `${named(setUp, 'set up this check-in')}, and ${named(approved, 'approved it')}`;
  if (setUp) return named(setUp, 'set up this check-in');
  if (approved) return named(approved, 'approved this check-in');
  return '';
}

/** Runs it: the lead who started it, or an admin of its organisation covering for them. The write gate. */
export function runsIt(userId: string, viewer: Viewer | null | undefined, checkIn: CheckInInView): boolean {
  return checkIn.initiatorId === userId || adminsThisOrg({ ...viewer, userId }, checkIn);
}

/** A LEAD in the same department as the lead who runs it. Blank departments never match. */
export function leadsTheSameDepartment(viewer: Viewer | null | undefined, checkIn: CheckInInView): boolean {
  return viewer?.role === 'LEAD'
    && viewer.organizationId === checkIn.organizationId
    && !!viewer.department
    && !!checkIn.leadDepartment
    && viewer.department === checkIn.leadDepartment
    /* NEVER AN EVALUATION CHECK-IN (decision 75, item 25): a new hire, a performance plan, a promotion, a renewal or a probation is read by the people in it, who runs it and the admin who was given it, as the board and the report already say. A lead in the same department is none of them. */
    && !(checkIn.scenario !== undefined && isEvaluationCheckIn(checkIn.scenario));
}

/**
 * THE CHIEF EXECUTIVE AND FINANCE READ THE ORGANISATION'S CHECK-INS BY THEIR DUTY, WITHOUT BEING IN THEM (Hafsah's brief of December 2026, item 4).
 * Reading only, at the `shared` level: the board, the report once it is shared, and Ask, in Groundwork's own words. Never people's exact words, the lead's
 * notes, patterns or ratings, which each ask their own owner. Never a check-in its lead keeps private (its mode), nor one about a person
 * (a review, a performance plan, a renewal, a probation), nor one nobody has been invited to yet, nor another organisation's. They are not
 * in it, so they are not asked, reminded, counted or billed for it.
 */
export function readsByTheirDuty(viewer: Viewer | null | undefined, checkIn: CheckInInView): boolean {
  return !!viewer?.readsByDuty
    && viewer.organizationId === checkIn.organizationId
    && checkIn.mode === GroundMode.SHARED
    && !!checkIn.scenario && !isEvaluationCheckIn(checkIn.scenario)
    && !!checkIn.status && !NOT_SHARED_YET.includes(checkIn.status);
}

/** A check-in shared with nobody in it yet: waiting for an admin to accept it, or for the person who will run it to confirm it (D-203). */
export const NOT_SHARED_YET = ['AWAITING_APPROVAL', 'AWAITING_LEAD'];

export function whatTheyMayRead(userId: string, viewer: Viewer | null | undefined, checkIn: CheckInInView): ReadLevel | null {
  if (runsIt(userId, { ...viewer, userId }, checkIn)) return 'lead';
  if (checkIn.createdByUserId && checkIn.createdByUserId === userId) return 'lead';
  /* The people in it read nothing of it while it waits for an admin to accept it (decision 110, P11) or for the person who will run it to
     confirm it (20-day run day 02, D-203: Aisha's Ask told her a check-in Brian had not yet confirmed had opened for her). Nobody in it has
     been invited, and Wanjiru asked that nobody hear before Brian agrees. */
  const sharedYet = !NOT_SHARED_YET.includes(String(checkIn.status ?? ''));
  if (!sharedYet && aPersonNamedAtSetup(viewer, checkIn)) return null;
  /* Before taking part: an admin asked to approve it who also takes part in it is not handed the manager's view. */
  if (sharedYet && (checkIn.participants ?? []).some((p) => p.userId === userId)) return 'own';
  if (askedToApproveIt({ ...viewer, userId }, checkIn)) return 'lead';
  /* A lead of the same department reads it once the team's report is shared, as People and setup tells everybody, and not before:
     not while it waits for the person who runs it (D-270W, as D-203), nor while there is no shared report to read (D-326W). */
  if (sharedYet && !!checkIn.report?.releasedAt && leadsTheSameDepartment(viewer, checkIn)) return 'shared';
  if (readsByTheirDuty(viewer, checkIn)) return 'shared';
  return null;
}

/** May they read anything at all. The common gate, as a boolean for the routes that only need that. */
export function maySee(userId: string, viewer: Viewer | null | undefined, checkIn: CheckInInView): boolean {
  return whatTheyMayRead(userId, viewer, checkIn) !== null;
}

/**
 * THE LIST IS A QUERY BUILT FROM THE RULE, NOT THE PLACE THE RULE LIVES. The same three cases as
 * whatTheyMayRead, as a Prisma clause: an admin sees the organisation's check-ins; everybody else the
 * ones they run, set up or take part in; a LEAD also the ones run by the leads of their department,
 * which the caller resolves to user ids because a where-clause cannot follow User -> Person.
 */
export function groundsAViewerMayList(
  userId: string | undefined,
  viewer: Viewer | null | undefined,
  organizationId: string,
  leadsOfTheirDepartment: string[] = [],
): Record<string, unknown> {
  if (!userId) return { organizationId };
  if (adminsTheOrg(viewer, organizationId)) {
    /* An admin lists the organisation's check-ins, except a performance plan, a promotion or a renewal they
       were not given access to (decision 5, request 78). */
    return {
      organizationId,
      OR: [
        { scenario: { notIn: EVALUATION_SCENARIOS } },
        { initiatorId: userId },
        { createdByUserId: userId },
        { participants: { some: { userId } } },
        /* Decision 75, item 2: one waiting for an admin to accept it, and one this admin decided. */
        { status: 'AWAITING_APPROVAL' },
        { approvedById: userId },
      ],
    };
  }
  return {
    organizationId,
    OR: [
      { initiatorId: userId },
      { createdByUserId: userId },
      /* Not one still waiting for an admin to accept it, or for the person who will run it (B-126, D-203): opening it answers "not found", so the list never offers it. */
      { participants: { some: { userId } }, status: { notIn: NOT_SHARED_YET } },
      ...(viewer?.role === 'LEAD' && leadsOfTheirDepartment.length ? [{ initiatorId: { in: leadsOfTheirDepartment }, scenario: { notIn: EVALUATION_SCENARIOS }, status: { notIn: NOT_SHARED_YET }, report: { releasedAt: { not: null } } }] : []),
      ...(viewer?.readsByDuty && viewer.organizationId === organizationId ? [{ mode: GroundMode.SHARED, scenario: { notIn: EVALUATION_SCENARIOS }, status: { notIn: NOT_SHARED_YET } }] : []),
    ],
  };
}

/**
 * THE ONE SENTENCE ABOUT WHO READS WHAT A PARTICIPANT SAYS (Hafsah, 15 November 2026, docs/copy-audit-15-nov.md group 1).
 *
 * It was written ten times in ten wordings (the invitation page, the invitation email, the nudge, the assistant, Ask for a guest,
 * the end card), two of them false. This is its one owner. The invitation page reads it served on the preview, the invitation
 * email and the nudge read it here, and the end card reads it served on the check-in.
 *
 * Wording is the prototype's own (join-invite.txt, "Who sees your answers"). Where people are named to each other it ends with
 * the team report the lead shares; where they are not (an evaluation check-in, a cohort, or the lead's switch), a participant is
 * given none of the team's picture, so the true sentence there is that the person who runs it reads their report. A new hire is an
 * evaluation check-in, on the server's own list (`isEvaluationCheckIn`), so the client never decides this.
 *
 * NOT SAID IN MESSAGES OR ON SCREENS (Hafsah's standards of 2 November 2026: "no privacy notes in messages or screens"; channels month,
 * run 12, R12-11). The invitation, its email, the nudge and the end card no longer carry it. Ask says it only when somebody asks who
 * reads what they say (a guest's question, and the facts Ask's answer about a check-in is written from).
 *
 * It does not name admins (Hafsah: not on the invitation) and says nothing about training a model or who at Groundwork reads what
 * (undecided). It is read off the one rule for who reads a person's records (theyMayReadThisRecord), so it cannot say other than the
 * account serves: the lead reads every word, which "Nobody else reads your conversation" let Ask turn into "Amani does not see your exact
 * words" while Amani was quoting Kito (D-10-R30-01).
 */
export function whoCanReadWhatYouSay(
  g: { scenario?: any; peersVisibleToEachOther?: boolean | null } | null | undefined,
  leadFirstName?: string | null,
): string {
  const lead = (leadFirstName ?? '').trim() || 'The person who runs it';
  const wall = { peersSeeEachOther: g ? (g.peersVisibleToEachOther ?? peersAreNamedByDefaultOn(g)) : true };
  /* Whoever runs it reads every record (theyMayReadThisRecord's first case); a colleague only where the wall lets them. */
  return `You see your own report straight away. ${lead} reads what you say, word for word. ${theyMayReadThisRecord({ participantId: 'a colleague', isLead: false }, { participantId: 'you' }, wall)
    ? 'The others in this check-in read it once the team report is shared.'
    : 'The others in this check-in do not.'} Nobody else reads your words.`;
}

/**
 * WHAT THE CHECK-IN IS TOLD TO SAY WHEN SOMEBODY ASKS WHO SEES IT. It had no true answer to give, and the one ready-made sentence in
 * front of it was the complaint one, so it told people their lead would not see what they type (eval:privacy, 17 December 2026).
 */
export function whenTheyAskWhoSees(g: (Parameters<typeof whoCanReadWhatYouSay>[0] & { initiator?: { firstName?: string | null } | null }) | null, readerRunsIt = false): string {
  const together = g ? (g.peersVisibleToEachOther ?? peersAreNamedByDefaultOn(g)) : true;
  const facts = readerRunsIt
    ? `What you say in this check-in can appear, with your name, in its reports. ${together ? 'The people in it can see what you say, and you can see what they say.' : 'You can see what each person says, and they do not see what each other says.'}`
    : whoCanReadWhatYouSay(g, g?.initiator?.firstName ?? null);
  return [
    'IF THEY ASK WHO CAN SEE OR HEAR WHAT THEY SAY HERE, in any words or language (is this private, is it between us, is it anonymous, will my boss see it).',
    `Answer first, with these facts and nothing more reassuring than them. The facts are written here in English: when their latest message is in another language, translate every one of them and reply wholly in theirs. The facts: "It is not anonymous. ${facts}"`,
    'Never say or suggest that it stays between the two of you, that it is private or anonymous, or that somebody will not see it. Asking this is not a complaint about anybody.',
  ].join('\n');
}
