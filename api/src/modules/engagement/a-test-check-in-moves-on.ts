import { b, button, headline, say, t, type AWrittenEmail } from '../email/the-email-parts';
import type { DeliveryContext } from '../email/delivery.service';
import { withTheDoorMarkedOn } from './who-has-gone-quiet';
import { CheckInStatus, GroundStatus } from '@prisma/client';
import { isNotLetInYet } from '../grounds/who-an-admin-did-not-let-in';
import { A_GROUND_NO_MESSAGE_IS_ABOUT } from '../grounds/a-ground-that-has-ended';
import { isAlreadyHeld } from './a-message-sent-once';
import { theEngagementMoment } from './the-engagement-release-moment';
import { everyRowAPageAtATime } from '../whatsapp/every-row-a-page-at-a-time';
import { aGroundIsTheAnchors, STARTED_FROM_THE_ANCHOR } from '../conversation/the-anchor-weekly-check-in';
import { theAnchorScenarioIsOn } from '../admin/what-is-hidden-at-release';
import { inThisRunsOrganisation } from '../../common/at-each-organisations-own-hour';

/**
 * A TEST CHECK-IN MOVES TOWARD ONE SMALL REAL ONE (decision 109 item 8; engagement spec sections 8 and 9).
 *
 * WHAT A TEST CHECK-IN IS, in the two ways Hafsah named: a check-in where ONLY THE LEAD has taken part, a week after it was made, and the anchor's
 * trial, which is a test the same way but is not left a week (three days). And NOBODY ELSE WAS EVER ADDED: a person invited, answered or not, makes it a
 * real check-in that is waiting for them, which is the other journeys' business.
 *
 * WHAT THEY ARE SENT. One email, once, and never a feature list. It starts from what they tried, in their own check-in's name and kind, and asks for
 * the next small thing: one real situation and three to five real people. It does not say "roll it out" and it never mentions the organisation.
 *
 * EXISTING CLIENTS ONLY GET BETTER (decision 109 item 2). Only a check-in made at or after the release is looked at. One that was already running,
 * stalled or not, is left alone.
 */
export const TEST_SENDER = 'sendTestCheckInMovesOn';
export const A_WEEK_DAYS = 7;
export const THE_TRIAL_DAYS = 3;
const DAY = 86_400_000;


const kindOf = (g: { label: string; scenario?: string | null }): 'sales' | 'project' | 'new hire' | 'other' => {
  if (/\bsales?\b/i.test(g.label)) return 'sales';
  if (g.scenario === 'NEW_HIRE' || g.scenario === 'NEW_MANAGER') return 'new hire';
  if (g.scenario === 'NEW_PROJECT' || g.scenario === 'WORKPLAN_BUDGET' || g.scenario === 'OKR_ALIGNMENT') return 'project';
  return 'other';
};

/** What the lead reads. Built from the name and kind of what she tried, nothing more. */
export function theTestWords(g: { label: string; scenario?: string | null }, link: string): AWrittenEmail {
  const [team, pick] = {
    sales: ['your sales team', 'Pick one live sales target and add 3 to 5 people working on it.'],
    project: ['a live project', 'Pick one live project and add 3 to 5 people working on it.'],
    'new hire': ['a new hire', 'Pick one person who has just joined, and add the few people who work with them.'],
    other: ['your team', 'Pick one real situation and add 3 to 5 people.'],
  }[kindOf(g)];
  return {
    subject: `Try it with your real ${team.replace(/^(?:your|a) /, '')}`,
    html: headline(`Now try it with ${team}`) + say(t`You tried ${b(g.label)} on your own. ${pick} I’ll ask each of them privately, and show you where they agree and where they don’t.`) + button(link, 'Start'),
  };
}

/** Whether this check-in is a test: only the lead took part, and it has been long enough. */
export function isATestCheckIn(
  g: { startedFrom?: string | null; scenario?: unknown; createdAt: Date },
  tookPart: { participantId: string; userId: string | null }[],
  leadUserId: string,
  now: Date,
  /* The anchor's switch. A check-in started from the anchor link keeps the anchor's clock either way; one that is the anchor's only by its scenario has it only while the switch is on (decision 114). */
  anchorIsOn = false,
): boolean {
  const days = g.startedFrom === STARTED_FROM_THE_ANCHOR || (anchorIsOn && aGroundIsTheAnchors(g)) ? THE_TRIAL_DAYS : A_WEEK_DAYS;
  if (now.getTime() - g.createdAt.getTime() < days * DAY) return false;
  if (!tookPart.length) return false;
  return tookPart.every((p) => p.userId === leadUserId);
}

const TERMINAL: GroundStatus[] = A_GROUND_NO_MESSAGE_IS_ABOUT;

/**
 * The sweep. One email to a lead, once ever, for the oldest check-in of theirs that is a test. Returns how many were tried. The sender decides
 * whether each may go (the opt-out, the one routine message a day, quiet hours).
 */
export async function sendTheTestCheckInMessages(
  deps: { prisma: any; email: { sendTestCheckInMovesOn: (to: string, mail: AWrittenEmail, context?: DeliveryContext) => Promise<unknown> }; frontendUrl: string },
  now: Date = new Date(),
): Promise<{ tried: number }> {
  const { prisma } = deps;
  let release: Date;
  try { release = await theEngagementMoment(prisma, now); } catch { return { tried: 0 }; }
  const grounds: any[] = await everyRowAPageAtATime((page: any) => prisma.ground.findMany({
    where: { status: { notIn: TERMINAL }, createdAt: { gte: release, lte: new Date(now.getTime() - THE_TRIAL_DAYS * DAY) }, ...inThisRunsOrganisation() },
    select: { id: true, label: true, scenario: true, startedFrom: true, createdAt: true, initiatorId: true },
    orderBy: { createdAt: 'asc' },
    ...page,
  }), 1000);
  const anchorIsOn = await theAnchorScenarioIsOn(prisma).catch(() => false);
  const seen = new Set<string>();
  const base = (deps.frontendUrl || '').replace(/\/$/, '');
  let tried = 0;
  for (const g of grounds) {
    if (seen.has(g.initiatorId)) continue;
    try {
      /* Marked by the one reader at the door (group C third review). */
      const rows: any[] = await withTheDoorMarkedOn(prisma, await prisma.checkIn.findMany({
        where: { groundId: g.id, status: { not: CheckInStatus.NOT_STARTED } },
        select: { participantId: true, participant: { select: { userId: true, managingOnly: true } } },
      }));
      const tookPart = rows
        .filter((r) => !r.participant?.managingOnly && !isNotLetInYet(r.participant))
        .map((r) => ({ participantId: r.participantId as string, userId: (r.participant?.userId ?? null) as string | null }));
      if (!isATestCheckIn(g, tookPart, g.initiatorId, now, anchorIsOn)) continue;
      /* NOBODY ELSE WAS EVER ADDED (decision 109 review): a check-in with a person invited, even one who never answered, is a real one that is waiting, not a test. */
      const others = await prisma.groundParticipant.count({ where: { groundId: g.id, OR: [{ userId: null }, { userId: { not: g.initiatorId } }] } });
      if (others > 0) continue;
      seen.add(g.initiatorId);
      const user = await prisma.user.findUnique({ where: { id: g.initiatorId }, select: { email: true, deletedAt: true } });
      if (!user?.email || user.deletedAt) continue;
      /* Once, ever: a lead who has had this is not written to again. */
      const had = await prisma.notification.findFirst({ where: { channel: 'email', sender: TEST_SENDER, toAddress: user.email.trim().toLowerCase(), outcome: 'sent' }, select: { id: true } });
      if (had || await isAlreadyHeld(prisma, TEST_SENDER, user.email)) continue;
      const w = theTestWords(g, `${base}/start`);
      await deps.email.sendTestCheckInMovesOn(user.email, w, { kind: 'OTHER', groundId: g.id });
      tried++;
    } catch {
      /* One lead's message that could not be put together never stops the others. */
    }
  }
  return { tried };
}
