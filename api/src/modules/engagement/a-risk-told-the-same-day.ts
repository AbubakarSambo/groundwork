import { GroundStatus } from '@prisma/client';
import { theRisksAsThisReaderReadsThem, type ARiskForAReader } from '../board/the-risk-writer';
import { aRiskToldKey } from './the-direct-morning';
import { hasBeenToldOnce, nowToldOnce, whenItWasTold } from './a-message-sent-once';
import { theOrganisationsZone, THE_PRODUCTS_OWN_ZONE } from '../../common/the-organisations-own-day';
import { organisationsThatTurnedWhatsAppOn } from '../whatsapp/only-where-whatsapp-is-turned-on';
import { theirRosterEntry } from '../suites/a-roster-entry-and-its-sign-in';
import { keptOffThePhone } from '../whatsapp/a-check-in-kept-off-the-phone';
import { isEvaluationCheckIn } from '../reports/is-this-an-evaluation-check-in';
import { A_GROUND_NO_MESSAGE_IS_ABOUT } from '../grounds/a-ground-that-has-ended';
import { aNumberInWords } from './a-number-in-words';
import { THEY_SAID_NOT_NOW } from '../whatsapp/a-message-outside-the-window';

/**
 * A RISK WHOSE LATEST USEFUL DAY FALLS BEFORE THE NEXT MORNING GOES TO THE LEAD THE SAME DAY, AS ONE MESSAGE (Halden round 3, group 11;
 * Hafsah's decision D2, 1 December 2026). Everything else rides the morning summary, as it always has.
 *
 * Read from the one store (board/the-risk-writer.ts): every risk on her check-ins whose latest useful day is today or has passed, that
 * neither her morning nor this message has told her yet. All of them in one message, said in the same sentences the morning says, and
 * each told once (`risk.told.<item>.<key>`, the key the morning marks too). Before her morning has gone and before midday, nothing goes:
 * the morning will carry it.
 *
 * THE SEND PATH is the one every message to a lead takes, with its rules: on WhatsApp where she has a number, WhatsApp is on for her
 * organisation and she has not said stop (and her own "Not now" today holds it); where WhatsApp cannot take it (outside the 24 hours),
 * the same words go by email through the one door, with quiet hours and her own wishes.
 */
export const THE_SAME_DAY_KIND = 'risk-today';

export interface TheSameDayDoors {
  prisma: any;
  whatsapp: { sendFor: (organizationId: string, phone: string, text: string, ctx: { kind: string; params?: string[]; oneMessageKey?: string }) => Promise<any>; isEnabled(): Promise<boolean>; hasSaidStop?: (phone: string) => Promise<boolean> };
  email: { sendTheMessageByEmail?: (email: string, subject: string, text: string, linkLabel: string | null, linkUrl: string | null) => Promise<'sent' | 'held' | 'suppressed' | unknown> };
  frontendUrl: string;
}

const theDayIn = (now: Date, zone: string) => new Intl.DateTimeFormat('en-CA', { timeZone: zone, year: 'numeric', month: '2-digit', day: '2-digit' }).format(now);
const theHourIn = (now: Date, zone: string) => Number(new Intl.DateTimeFormat('en-GB', { timeZone: zone, hour: '2-digit', hourCycle: 'h23' }).format(now));
const theDirectMorningsKey = (userId: string, day: string) => `direct-morning.${userId}.${day}`;

/** The one message: who it is for, how many things need her today, each risk in full, and where to see it with the rest. */
export function theSameDayMessage(firstName: string | null | undefined, risks: (ARiskForAReader & { label?: string })[], link: string, several: boolean): string {
  const name = String(firstName ?? '').trim();
  const n = risks.length;
  const opening = n === 1
    ? `${name ? `${name}, this` : 'This'} needs you today, before tomorrow's summary.`
    : `${name ? `${name}, ` : ''}${n <= 10 ? aNumberInWords(n) : n} things need you today, before tomorrow's summary.`;
  const lines = risks.map((r) => (several && r.label ? `In “${r.label}”, ${r.text.charAt(0).toLowerCase()}${r.text.slice(1)}` : r.text));
  return [opening.charAt(0).toUpperCase() + opening.slice(1), ...lines, `You can see it with everything else on your board here ${link}`].join('\n\n');
}

/**
 * ONE MESSAGE TO ONE PERSON THE SAME DAY, BY THE ONE SEND PATH (Halden round 3, groups 11 and 12; decision D2). Used by the risk sweep
 * below and by a message somebody asked Groundwork to carry (assistant/a-message-is-carried.ts), so there is one sender, not two.
 *
 * On WhatsApp where the person has a number, WhatsApp is on for the organisation, they have not said stop and the message may go to a
 * phone; where WhatsApp could not take it (outside the 24 hours), its own door sends the same words by email. Otherwise, the one email
 * door. Her own "Not now" today, or the night, holds the WhatsApp message: the risk sweep then waits for its next run, and a carried
 * message goes by email instead. What it returns is what happened, so whoever asked is told only that.
 *
 * "By email" is said only where the WhatsApp door says its email went (SendResult.byEmail), never from WhatsApp's reason alone (Halden round
 * 3, group 12 review): its email sends nothing for a number nobody on the roster has, for a message already sent once, or where the email door
 * holds it back, and Musa read "I have sent Ebele your message by email" while nothing went. Where its email did not go, this door's own
 * email is tried, and where that does not go either, it says nothing went.
 */
export interface HowItWent {
  /** How it went: on WhatsApp, by email, held by the email door until the person's quiet hours end, or not at all. */
  went: 'whatsapp' | 'email' | 'email-held' | null;
  /** WhatsApp held it (her "Not now" today, or the night). */
  heldOnThePhone: boolean;
}
export async function sendTheSameDay(doors: TheSameDayDoors, a: {
  organizationId: string; phone: string | null; email: string | null; text: string; subject: string; link: string | null; linkLabel: string | null;
  kind: string; mayGoToAPhone: boolean; emailWhenThePhoneHoldsIt: boolean;
  /** What makes this one message (a carried message's own id), so its email instead is sent once for it, not once a day. */
  oneMessageKey?: string;
}): Promise<HowItWent> {
  const stopped = a.phone && doors.whatsapp.hasSaidStop ? await doors.whatsapp.hasSaidStop(a.phone).catch(() => false) : false;
  const turnedOn = await organisationsThatTurnedWhatsAppOn(doors.prisma, doors.whatsapp as any, [a.organizationId]).catch(() => new Set<string>());
  let heldOnThePhone = false;
  if (a.phone && !stopped && turnedOn.has(a.organizationId) && a.mayGoToAPhone) {
    const result: any = await doors.whatsapp.sendFor(a.organizationId, a.phone, a.text, { kind: a.kind, ...(a.oneMessageKey ? { oneMessageKey: a.oneMessageKey } : {}) }).catch((e: any) => ({ sent: false, error: String(e?.message ?? e) }));
    /* Sent; or WhatsApp could not take it (outside the 24 hours) and its own door says what its email did. */
    if (result?.sent !== false) return { went: 'whatsapp', heldOnThePhone };
    if (result?.byEmail === 'sent') return { went: 'email', heldOnThePhone };
    if (result?.byEmail === 'held') return { went: 'email-held', heldOnThePhone };
    if (result?.error === THEY_SAID_NOT_NOW || /night|quiet/i.test(String(result?.error ?? ''))) {
      heldOnThePhone = true;
      if (!a.emailWhenThePhoneHoldsIt) return { went: null, heldOnThePhone };
    }
  }
  if (a.email && doors.email.sendTheMessageByEmail) {
    const r = await doors.email.sendTheMessageByEmail(a.email, a.subject, a.text, a.linkLabel, a.link).catch(() => 'suppressed');
    if (r === 'held') return { went: 'email-held', heldOnThePhone };
    if (r !== 'suppressed') return { went: 'email', heldOnThePhone };
  }
  return { went: null, heldOnThePhone };
}

const toldAgainKey = (itemId: string, day: string) => `risk.told-again.${itemId}.${day}`;

/**
 * A RISK SHE WAS TOLD OF, WRITTEN AGAIN FROM SOMETHING SAID SINCE, IS NEWS (Msingi round 9, R9-17). Baraka was told on 14 November that the cold
 * room was warm. On 16 November Tobi wrote that its compressor had failed and the room was at 14. A risk is told once for its item and its
 * day, and it keeps its day (R9-14), so the failure would not have gone. Whether the risk comes from what was just said is the risk writer's
 * own reading (`cameFrom`). At most once a day for one item, so an hour of messages about it is not an hour of alerts.
 */
async function somethingNewWasSaidSince(prisma: any, r: ARiskForAReader, today: string): Promise<boolean> {
  if (!r.risk.cameFrom) return false;
  const at = await whenItWasTold(prisma, aRiskToldKey(r.itemId, r.risk.key));
  return !!at && new Date(r.risk.cameFrom).getTime() > at.getTime() && !(await hasBeenToldOnce(prisma, toldAgainKey(r.itemId, today)));
}

/**
 * THE SWEEP: every lead, every risk due by today that nobody has told her, one message. Returns how many leads were told. Never throws for
 * one lead: one that cannot be told never stops the others.
 */
export async function tellTheLeadsTheSameDay(doors: TheSameDayDoors, now: Date = new Date()): Promise<{ told: number }> {
  const { prisma } = doors;
  const grounds: any[] = ((await Promise.resolve(prisma.ground?.findMany?.({
    where: { status: { notIn: [...A_GROUND_NO_MESSAGE_IS_ABOUT, GroundStatus.AWAITING_APPROVAL] }, workItems: { some: {} } },
    select: { id: true, label: true, organizationId: true, initiatorId: true, scenario: true, overWhatsApp: true },
  })).catch(() => [])) ?? []) as any[];
  const byLead = new Map<string, { userId: string; organizationId: string; grounds: any[] }>();
  for (const g of grounds.filter((x) => !isEvaluationCheckIn(x.scenario))) {
    const key = `${g.organizationId}|${g.initiatorId}`;
    const l: { userId: string; organizationId: string; grounds: any[] } = byLead.get(key) ?? { userId: g.initiatorId, organizationId: g.organizationId, grounds: [] };
    l.grounds.push(g);
    byLead.set(key, l);
  }
  const base = (doors.frontendUrl || '').replace(/\/$/, '');
  let told = 0;
  for (const lead of byLead.values()) {
    try {
      const zone = (await theOrganisationsZone(prisma, lead.organizationId).catch(() => null)) ?? THE_PRODUCTS_OWN_ZONE;
      const today = theDayIn(now, zone);
      /* Her morning carries what is due today: before it has gone, and before midday, wait for it. */
      if (!(await hasBeenToldOnce(prisma, theDirectMorningsKey(lead.userId, today))) && theHourIn(now, zone) < 12) continue;
      const again = new Set<string>();
      const due: (ARiskForAReader & { label: string; groundId: string; kept: boolean })[] = [];
      for (const g of lead.grounds) {
        for (const r of await theRisksAsThisReaderReadsThem(prisma, g.id, { runsIt: true, participantId: null }, now).catch(() => [] as ARiskForAReader[])) {
          if (r.risk.actBy > today) continue;
          const told = await hasBeenToldOnce(prisma, aRiskToldKey(r.itemId, r.risk.key));
          if (told && !(await somethingNewWasSaidSince(prisma, r, today))) continue;
          if (told) again.add(r.itemId);
          due.push({ ...r, label: g.label, groundId: g.id, kept: keptOffThePhone(g) });
        }
      }
      if (!due.length) continue;
      const user: any = await prisma.user.findUnique({ where: { id: lead.userId }, select: { firstName: true, email: true, phoneNumber: true, deletedAt: true, isActive: true } });
      if (!user || user.deletedAt || user.isActive === false) continue;
      const several = new Set(due.map((d) => d.groundId)).size > 1;
      const link = `${base}/grounds/${due[0].groundId}/board`;
      const entry = await theirRosterEntry(prisma, lead.organizationId, lead.userId, { phone: true }).catch(() => null);
      const subject = due.length === 1 ? `${due[0].itemName} needs you today` : `${aNumberInWords(due.length).replace(/^./, (c) => c.toUpperCase())} things need you today`;
      const how = await sendTheSameDay(doors, {
        organizationId: lead.organizationId, phone: entry?.phone ?? user.phoneNumber ?? null, email: user.email ?? null,
        text: theSameDayMessage(user.firstName, due, link, several), subject, link, linkLabel: 'Open your board', kind: THE_SAME_DAY_KIND,
        /* Only what may go to a phone goes on WhatsApp; her own "Not now" today, or the night, holds it for the next sweep. */
        mayGoToAPhone: due.every((d) => !d.kept), emailWhenThePhoneHoldsIt: false,
      });
      const went = how.went !== null;
      if (!went) continue;
      for (const d of due) {
        await nowToldOnce(prisma, aRiskToldKey(d.itemId, d.risk.key), 'sent');
        if (again.has(d.itemId)) await nowToldOnce(prisma, toldAgainKey(d.itemId, today), 'sent');
      }
      told += 1;
    } catch {
      /* One lead who could not be told never stops the others. */
    }
  }
  return { told };
}
