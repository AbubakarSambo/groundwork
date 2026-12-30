import { GroundStatus } from '@prisma/client';
import { owesThisSession } from '../grounds/the-lead-checks-in-when-they-choose';
import type { PrismaService } from '../prisma/prisma.service';
import type { WhatsAppService } from './whatsapp.service';
import { TEMPLATES, fill } from './a-message-outside-the-window';
import { keptOffThePhone } from './a-check-in-kept-off-the-phone';
import { organisationsWhereWhatsAppIsOn } from './only-where-whatsapp-is-turned-on';
import { A_GROUND_NO_MESSAGE_IS_ABOUT } from '../grounds/a-ground-that-has-ended';
import { theirApprovedLeave, fallsInLeave } from '../suites/who-is-away';
import { theirRosterEntry } from '../suites/a-roster-entry-and-its-sign-in';
import { theAnchorScenarioIsOn } from '../admin/what-is-hidden-at-release';
import { WHERE_A_GROUND_IS_THE_ANCHORS, aGroundIsTheAnchors } from '../conversation/the-anchor-weekly-check-in';
import { readTheMonthRecord, type TheMonthRecord } from '../board/the-anchor-month-record';
import { aContributionSaid, aWaitInAWords, aNumber, capital } from '../board/the-anchor-month-board';
import { whichRoundIsOpen } from '../board/which-round-is-open';
import { isNotLetInYet, withWhoIsNotLetInMarked } from '../grounds/who-an-admin-did-not-let-in';
import { inThisRunsOrganisation } from '../../common/at-each-organisations-own-hour';

/**
 * THE WEEKLY LEAD WHATSAPP INSIGHT (anchor piece 28; section 23; decision 105 item 2).
 *
 * "Every week, WhatsApp delivers a useful insight, not a notification." It follows the spec, names included ("Lucy
 * surfaced a customer risk nobody else had raised"), and on one chosen day a week (Friday) it replaces that day's
 * daily summary: it goes at half past six in Lagos, before the summary, and it counts as Groundwork writing first, so
 * `howOftenToday` holds the summary back that day. Only to the lead, only where the organisation has WhatsApp on.
 *
 * WHAT IT HOLDS, AND WHAT IT NEVER HOLDS. Only what the lead already reads on the month board: counts, the people in
 * that check-in by name for one thing each did (the same sentence as the board, piece 22), and one thing still in the
 * way. Never anybody's words quoted: a person's promise is said in our voice, as a sentence about what they did.
 * Never a name of somebody outside that check-in.
 */
export const THE_INSIGHT_KIND = 'anchor-weekly-insight';

/** The paragraph, from the month's record. Null when nobody has checked in, because there is nothing worth a message. */
export function theWeeklyInsightParagraph(r: TheMonthRecord): string | null {
  /* "This week" is the round that is open (review of piece 28): only its check-ins and only the promises said in it. */
  const inIt = r.checkedInThisRound ?? 0;
  const said = r.saidWhatTheyWillDoThisRound ?? 0;
  if (inIt === 0) return null;
  const out: string[] = [];
  const moved = said > 0 || r.commitmentsDone > 0;
  if (moved) out.push('Your team is starting to move.');
  out.push(`This week, ${aNumber(inIt)} of ${aNumber(r.ofHowMany)} ${r.ofHowMany === 1 ? 'person' : 'people'} checked in${said > 0 ? `, and ${aNumber(said)} ${said === 1 ? 'has' : 'have'} said what they will do themselves` : ''}.`);
  const named = (r.doneByPerson ?? [])[0];
  if (named) out.push(aContributionSaid(named.name, named.clause, named.settledBy));
  const stuck = r.waiting[0];
  if (stuck) {
    out.push(`One thing still needs attention. ${aWaitInAWords(stuck)}`);
    out.push('Groundwork is working on that with them.');
  }
  return out.map((s) => capital(s)).join(' ');
}

/** The message as the lead reads it, in the proposed `anchor_weekly_insight` template with its three blanks filled. */
export function theWeeklyInsight(firstName: string | null | undefined, paragraph: string, link: string) {
  const params = [firstName?.trim() || 'there', paragraph, link];
  return { kind: THE_INSIGHT_KIND, text: fill(TEMPLATES[THE_INSIGHT_KIND].body, params), params };
}

const TERMINAL: GroundStatus[] = A_GROUND_NO_MESSAGE_IS_ABOUT;

/**
 * The round that is open, by the board's own rule (whichRoundIsOpen), over the people who give a check-in: never
 * anybody only managing or not yet let in (decision 77). The same clock the board's active line reads.
 */
export async function theOpenRoundOf(prisma: any, groundId: string): Promise<number> {
  const [people, rows] = await Promise.all([
    prisma.groundParticipant.findMany({ where: { groundId }, select: { id: true, managingOnly: true, partyType: true, leftAt: true, userId: true } }).then((rows: any[]) => withWhoIsNotLetInMarked(prisma, rows ?? [])),
    prisma.checkIn.findMany({ where: { groundId, isSetup: false }, select: { participantId: true, sessionNumber: true, status: true } }),
  ]);
  /* Decision 133: the clock is the team's; the lead checks in when they choose. */
  const givers = new Set((people as any[]).filter((p) => owesThisSession(p, people as any[]) && !isNotLetInYet(p)).map((p) => p.id));
  const mine = (rows as any[]).filter((c) => givers.has(c.participantId));
  return mine.length ? whichRoundIsOpen(mine as any) : Math.max(1, ...(rows as any[]).map((c) => c.sessionNumber ?? 1));
}

/** Friday's sweep: one message per anchor check-in's lead, only while the anchor switch is on. Returns how many were tried. */
export async function sendTheAnchorWeeklyInsights(
  deps: { prisma: PrismaService; whatsapp: WhatsAppService; frontendUrl: string },
  now: Date = new Date(),
): Promise<{ tried: number }> {
  const { prisma } = deps;
  if (!(await theAnchorScenarioIsOn(prisma))) return { tried: 0 };
  const grounds: any[] = await (prisma as any).ground.findMany({
    where: { ...WHERE_A_GROUND_IS_THE_ANCHORS, status: { notIn: TERMINAL }, ...inThisRunsOrganisation() },
    select: { id: true, organizationId: true, overWhatsApp: true, initiatorId: true, startedFrom: true, scenario: true },
  });
  const anchor = grounds.filter((g) => aGroundIsTheAnchors(g) && !keptOffThePhone(g));
  const turnedOn = await organisationsWhereWhatsAppIsOn(deps.whatsapp, anchor.map((g) => g.organizationId));
  const base = (deps.frontendUrl || '').replace(/\/$/, '');
  let tried = 0;
  for (const g of anchor) {
    try {
      if (!turnedOn.has(g.organizationId)) continue;
      const user = await prisma.user.findUnique({ where: { id: g.initiatorId }, select: { firstName: true, phoneNumber: true, deletedAt: true } });
      if (!user || user.deletedAt) continue;
      if (fallsInLeave(now, await theirApprovedLeave(prisma, g.initiatorId, g.organizationId))) continue;
      const entry = await theirRosterEntry(prisma, g.organizationId, g.initiatorId, { phone: true }).catch(() => null);
      const phone = entry?.phone ?? user.phoneNumber ?? null;
      if (!phone) continue;
      const paragraph = theWeeklyInsightParagraph(await readTheMonthRecord(prisma, g.id, await theOpenRoundOf(prisma, g.id)));
      if (!paragraph) continue;
      const message = theWeeklyInsight(user.firstName, paragraph, `${base}/grounds/${g.id}/board`);
      await deps.whatsapp.sendFor(g.organizationId, phone, message.text, { kind: message.kind, params: message.params });
      tried++;
    } catch {
      /* One lead's insight that could not be put together never stops the others. */
    }
  }
  return { tried };
}
