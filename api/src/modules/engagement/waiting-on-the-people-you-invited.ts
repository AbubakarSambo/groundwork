import { aNumber, button, circles, headline, sayAll, type AWrittenEmail } from '../email/the-email-parts';
import { WHAT_SAYS_THEY_ARE_STILL_HERE, theyHaveLeft } from '../users/still-in-this-organisation';
import { ABOUT_HOW_LONG } from '../../common/how-long-a-check-in-takes';
import { GroundStatus } from '@prisma/client';
import { A_GROUND_NO_MESSAGE_IS_ABOUT } from '../grounds/a-ground-that-has-ended';
import { isNotLetInYet, withWhoIsNotLetInMarked } from '../grounds/who-an-admin-did-not-let-in';
import { theEngagementMoment } from './the-engagement-release-moment';
import { nameToCall, namesWithTheRestCounted } from './a-name-to-call-them';
import { everyRowAPageAtATime } from '../whatsapp/every-row-a-page-at-a-time';
import { aNumberInWords } from './a-number-in-words';
import { hasBeenToldOnce, nowToldOnce, isAlreadyHeld } from './a-message-sent-once';
import { theyHaveStoppedTheseEmails } from './the-ways-to-stop-mail';
import { whenItWas } from '../../common/a-date-reads-the-same-everywhere';
import { inThisRunsOrganisation } from '../../common/at-each-organisations-own-hour';

/**
 * INVITED, AND NOBODY HAS STARTED: THE LEAD IS TOLD WHAT GROUNDWORK IS DOING WHILE IT DOES IT (engagement spec section 5; section 36, journey 3).
 *
 * "Groundwork should own the journey." Until now the lead heard nothing for the first two weeks. The reminders went to the people, and the one message to her
 * came when the reminders were over. Now, on the first reminder day, if nobody she invited has started, she is sent this once: who was invited and when, who
 * has already been reminded, when the next reminders go, that she need not chase anyone herself, and words she may send if she wants to. It makes no claim
 * about why they have not started, and says nothing of anybody's answers, because there are none.
 *
 * It is not sent for a check-in where somebody has started (that is the partial-picture message), for one that stalled, ended or is held, for one the lead
 * turned the reminders or her own notice off for, or for one made before the engagement messages began.
 */
export const WAITING_SENDER = 'sendWaitingOnThePeople';

const DAY = 86_400_000;
const capital = (s: string) => `${s.charAt(0).toUpperCase()}${s.slice(1)}`;
const listed = (xs: string[]) => (xs.length < 2 ? xs.join('') : `${xs.slice(0, -1).join(', ')} and ${xs[xs.length - 1]}`);

export interface WhoWasInvited {
  label: string;
  /** First names of those invited, the lead not among them. */
  invited: string[];
  invitedOn: Date;
  /** First names of those Groundwork has already sent a reminder to. */
  reminded: string[];
  /** The days after the invitation on which Groundwork will remind them, from today on. */
  remindingAgainOn: Date[];
}

/**
 * Who has not started, who has had a reminder, and when the next goes, in plain full sentences (Msingi round 8, group E). The old
 * lines said "Fatuma was invited ... on 1 Nov 2026, and nobody has started yet." and "They have had the invitation." about one person:
 * a clipped date, "nobody" for one woman, and a line that told Baraka nothing. One person is named, never "nobody" or "they"; days
 * are said with their weekday ("Sunday 1 November"); the invitation is said once, in the first sentence.
 */
/** The card on Today. The email says the same in its own layout (theWaitingByEmail). */
export function theWaitingWords(firstName: string | null | undefined, w: WhoWasInvited) {
  const one = w.invited.length === 1;
  const who = listed(namesWithTheRestCounted(w.invited, aNumberInWords));
  const reminded = listed(namesWithTheRestCounted(w.reminded, aNumberInWords));
  const day = (d: Date) => whenItWas(d, 'weekdayAndDay');
  const next = w.remindingAgainOn.map(day);
  return {
    /* "Nobody" read as untrue beside the lead's own finished session (D-02-R30-04): it is the people she invited, so it says so. */
    subject: one ? `${capital(who)} has not started "${w.label}" yet` : `None of the people you invited has started "${w.label}" yet`,
    lines: [
      `Hello ${firstName?.trim() || 'there'}. ${capital(who)} ${one ? 'was' : 'were'} invited to "${w.label}" on ${day(w.invitedOn)}${one ? ' and has not started yet.' : ', and none of them has started yet.'}`,
      ...(w.reminded.length ? [`Groundwork has already sent ${reminded} a reminder.`] : []),
      ...(next.length ? [next.length === 1 ? `The next reminder goes on ${next[0]}.` : `The next reminders go on ${listed(next)}.`] : []),
      `You could write to ${one ? capital(who) : 'them'} yourself, "I would value your view on ${w.label}. It takes ${ABOUT_HOW_LONG}."`,
    ],
    linkLabel: 'See who has started',
  };
}

/** The email. */
export function theWaitingByEmail(w: WhoWasInvited, link: string): AWrittenEmail {
  const one = w.invited.length === 1;
  const who = listed(namesWithTheRestCounted(w.invited, aNumberInWords));
  const day = (d: Date) => whenItWas(d, 'weekdayAndDay');
  const next = w.remindingAgainOn.map(day);
  /* "Nobody" read as untrue beside the lead's own finished session (D-02-R30-04), so one person is named and several are counted. */
  const said = one ? `${capital(who)} hasn’t started yet` : 'Nobody you invited has started yet';
  const reminders = [
    `You invited ${one ? capital(who) : 'them'} on ${day(w.invitedOn)}.`,
    w.reminded.length ? `I’ve reminded ${w.reminded.length === w.invited.length ? (one ? capital(who) : 'them') : listed(namesWithTheRestCounted(w.reminded, aNumberInWords))}.` : null,
    next.length ? `The next ${next.length === 1 ? 'reminder goes' : 'reminders go'} on ${listed(next)}.` : null,
  ].filter(Boolean).join(' ');
  return {
    subject: `${said}: ${w.label}`,
    html: headline(said)
      + (one ? '' : aNumber({ colour: 'amber', n: 0, after: `of ${w.invited.length} started`, picture: circles(0, w.invited.length) }))
      + sayAll(reminders, `A note from you helps: “I’d like to know what you think about ${w.label}. It takes ${ABOUT_HOW_LONG}.”`)
      + button(link, 'See who has started'),
  };
}

/** The columns of a check-in that `whoIsWaitedOn` reads. */
export const WHAT_WAITING_READS = {
  id: true, label: true, initiatorId: true, chaseAfterDays: true, organizationId: true,
  participants: {
    select: {
      id: true, userId: true, email: true, managingOnly: true, nameGiven: true, invitedAt: true, createdAt: true, lastNudgedAt: true,
      user: { select: { firstName: true, lastName: true } },
      checkIns: { select: { status: true, createdAt: true, availableFrom: true } },
    },
  },
} as const;

/**
 * WHO THE LEAD IS WAITING ON, from a check-in's own rows (screens request 198, b): the one place the facts behind "Nobody has started X yet, and Groundwork is
 * following up" are found, so the mail and Today (GET /today) say the same thing for the same check-in. Null where the message is not true: nobody was invited,
 * somebody has started, the reminders have not begun or are over, or nobody can be reminded by email. Whether it has been sent already is not decided here.
 */
export async function whoIsWaitedOn(prisma: any, g: any, now: Date): Promise<WhoWasInvited | null> {
  /* Nobody not let in yet is waited on: marked by the one reader at the door (group C third review; decision 77). */
  const marked = await withWhoIsNotLetInMarked(prisma, (g.participants ?? []) as any[], g.organizationId);
  const others = marked.filter((p: any) => p.userId !== g.initiatorId && !p.managingOnly && !isNotLetInYet(p) && !/@unclaimed\.invalid$/i.test(p.email ?? ''));
  if (!others.length) return null;
  /* Somebody has started: it is a partial picture, said by another message. */
  if (others.some((p) => (p.checkIns as any[]).some((c) => c.status !== 'NOT_STARTED'))) return null;
  const invitedOn = new Date(Math.min(...others.map((p) => new Date(p.invitedAt ?? p.createdAt).getTime())));
  /*
   * COUNTED FROM WHEN THEIR FIRST CHECK-IN OPENS, NOT FROM THE INVITATION (Msingi round 6, R6-4). Fatuma was invited on Sunday 1 November and
   * her first check-in opened on Friday 6 November, its own day; on 4 November Baraka was told "Fatuma Bello has not started" a check-in
   * she could not yet answer. The reminders to the people count from when a check-in opens (conversation/remind.service), and so does this.
   */
  const opensOn = new Date(Math.min(...others.map((p) => {
    const first = ((p.checkIns ?? []) as any[]).map((c) => new Date(c.availableFrom ?? c.createdAt ?? p.invitedAt ?? p.createdAt).getTime()).filter(Number.isFinite);
    return first.length ? Math.min(...first) : new Date(p.invitedAt ?? p.createdAt).getTime();
  })));
  const days = Math.floor((now.getTime() - opensOn.getTime()) / DAY);
  const chaseDays: number[] = [...(g.chaseAfterDays ?? [])].sort((a: number, b: number) => a - b);
  const first = chaseDays[0];
  const last = chaseDays[chaseDays.length - 1];
  /* From the first reminder day, and until the reminders are over, when the end-of-reminders message takes over. */
  if (first === undefined || days < first || days >= last + 1) return null;
  /* A promise to remind is not made about people who will not be reminded by email. If nobody can be, there is nothing to say; if only some cannot, nothing is
     said about which, and the message promises the schedule and not each person. */
  let reachable = 0;
  for (const p of others) if (!(await theyHaveStoppedTheseEmails(prisma, p.email))) reachable += 1;
  if (!reachable) return null;
  return {
    label: g.label,
    invited: others.map((p) => nameToCall(p)),
    invitedOn,
    reminded: others.filter((p) => p.lastNudgedAt).map((p) => nameToCall(p)),
    remindingAgainOn: chaseDays.filter((d) => d > days).map((d) => new Date(opensOn.getTime() + d * DAY)),
  };
}

const TERMINAL: GroundStatus[] = A_GROUND_NO_MESSAGE_IS_ABOUT;

/** The sweep. Returns how many were tried. The sender decides whether each may go (the opt-out, the one routine message a day, quiet hours). */
export async function sendWhatGroundworkIsDoing(
  deps: { prisma: any; email: { sendWaitingOnThePeople: (to: string, mail: AWrittenEmail, organizationId?: string) => Promise<'sent' | 'held' | 'suppressed' | unknown> }; frontendUrl: string },
  now: Date = new Date(),
): Promise<{ tried: number }> {
  const { prisma } = deps;
  let release: Date;
  try { release = await theEngagementMoment(prisma, now); } catch { return { tried: 0 }; }
  const grounds: any[] = await everyRowAPageAtATime((page: any) => prisma.ground.findMany({
    where: { status: { notIn: TERMINAL }, createdAt: { gte: release }, chasingStopped: false, tellTheLead: true, ...inThisRunsOrganisation() },
    select: { ...WHAT_WAITING_READS, initiator: { select: { email: true, firstName: true, ...WHAT_SAYS_THEY_ARE_STILL_HERE } } },
    orderBy: { id: 'asc' },
    ...page,
  }), 500);
  const base = (deps.frontendUrl || '').replace(/\/$/, '');
  let tried = 0;
  for (const g of grounds) {
    try {
      const lead = g.initiator;
      if (!lead?.email || theyHaveLeft(lead, g.organizationId)) continue;
      const facts = await whoIsWaitedOn(prisma, g, now);
      if (!facts) continue;
      const once = `waiting-on-the-people:${g.id}`;
      if (await hasBeenToldOnce(prisma, once) || await isAlreadyHeld(prisma, WAITING_SENDER, lead.email)) continue;
      const w = theWaitingByEmail(facts, `${base}/grounds/${g.id}`);
      const went = await deps.email.sendWaitingOnThePeople(lead.email, w, g.organizationId);
      await nowToldOnce(prisma, once, went, { sender: WAITING_SENDER, to: lead.email });
      if (went !== 'suppressed') tried++;
    } catch {
      /* One lead's message that could not be put together never stops the others. */
    }
  }
  return { tried };
}
