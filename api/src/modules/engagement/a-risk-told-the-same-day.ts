import { WHAT_SAYS_THEY_ARE_STILL_HERE, theyHaveLeft } from '../users/still-in-this-organisation';
import { GroundStatus } from '@prisma/client';
import { theRisksAsThisReaderReadsThem, aRiskWriteIsUnderWay, type ARiskForAReader } from '../board/the-risk-writer';
import { aRiskAsAThingToDo, aRiskToldKey, dayAndMonth, theFactsUnder, whoIsToActOn } from './the-direct-morning';
import { theShortSentenceOn } from '../board/the-risk-writer';
import { button, headline, rows, say, theOneThing, theSteps, type AWrittenEmail } from '../email/the-email-parts';
import { whatIsNewToTell } from './what-the-morning-said';
import { hasBeenToldOnce, nowToldOnce, whenItWasTold, theFactsItWasToldIn } from './a-message-sent-once';
import { theOrganisationsZone, THE_PRODUCTS_OWN_ZONE } from '../../common/the-organisations-own-day';
import { organisationsWhereWhatsAppIsOn } from '../whatsapp/only-where-whatsapp-is-turned-on';
import { theirRosterEntry } from '../suites/a-roster-entry-and-its-sign-in';
import { keptOffThePhone } from '../whatsapp/a-check-in-kept-off-the-phone';
import { isEvaluationCheckIn } from '../reports/is-this-an-evaluation-check-in';
import { A_GROUND_NO_MESSAGE_IS_ABOUT } from '../grounds/a-ground-that-has-ended';
import { aNumberInWords } from './a-number-in-words';
import { THEY_SAID_NOT_NOW } from '../whatsapp/a-message-outside-the-window';
import { theyAnswerByEmail } from '../whatsapp/connect-whatsapp';
import { theNextSummarySaid, isAWorkingDay } from '../grounds/which-days-this-team-works';
import { inQuietHours } from '../email/nothing-lands-at-3am';

/**
 * A RISK WHOSE LATEST USEFUL DAY FALLS BEFORE THE NEXT MORNING GOES TO THE LEAD THE SAME DAY, AS ONE MESSAGE (Halden round 3, group 11;
 * Hafsah's decision D2, 1 December 2026). Everything else rides the morning summary, as it always has.
 *
 * Read from the one store (board/the-risk-writer.ts): every risk on her check-ins whose latest useful day is today or has passed, that
 * neither her morning nor this message has told her yet. All of them in one message, said in the same sentences the morning says, and
 * each told once (`risk.told.<item>`, the key the morning marks too). Before her morning has gone and before midday, nothing goes:
 * the morning will carry it.
 *
 * THE SEND PATH is the one every message to a lead takes, with its rules: on WhatsApp where she has a number, WhatsApp is on for her
 * organisation and she has not said stop (and her own "Not now" today holds it); where WhatsApp cannot take it (outside the 24 hours),
 * the same words go by email through the one door, with quiet hours and her own wishes.
 */
export const THE_SAME_DAY_KIND = 'risk-today';

export interface TheSameDayDoors {
  prisma: any;
  whatsapp: { sendFor: (organizationId: string, phone: string, text: string, ctx: { kind: string; params?: string[]; oneMessageKey?: string; mail?: AWrittenEmail }) => Promise<any>; isEnabled(): Promise<boolean>; hasSaidStop?: (phone: string) => Promise<boolean> };
  email: { sendTheMessageByEmail?: (email: string, subject: string, text: string | AWrittenEmail, linkLabel: string | null, linkUrl: string | null) => Promise<'sent' | 'held' | 'suppressed' | unknown> };
  frontendUrl: string;
}

const theDayIn = (now: Date, zone: string) => new Intl.DateTimeFormat('en-CA', { timeZone: zone, year: 'numeric', month: '2-digit', day: '2-digit' }).format(now);
const theHourIn = (now: Date, zone: string) => Number(new Intl.DateTimeFormat('en-GB', { timeZone: zone, hour: '2-digit', hourCycle: 'h23' }).format(now));
const theDirectMorningsKey = (userId: string, day: string) => `direct-morning.${userId}.${day}`;

/** The one message: who it is for, how many things need her today, each risk in full, and where to see it with the rest. */
/* `nextSummary` is the schedule's own words for her next summary (theNextSummarySaid): "tomorrow's summary", or "Monday's summary" on a Friday. */
export function theSameDayMessage(firstName: string | null | undefined, risks: (ARiskForAReader & { label?: string })[], link: string, several: boolean, nextSummary = "tomorrow's summary"): string {
  const name = String(firstName ?? '').trim();
  const n = risks.length;
  const opening = n === 1
    ? `${name ? `${name}, this` : 'This'} needs you today, before ${nextSummary}.`
    : `${name ? `${name}, ` : ''}${n <= 10 ? aNumberInWords(n) : n} things need you today, before ${nextSummary}.`;
  /* A risk that opens with its item's name keeps the name's own capitals: "import Duty Exemption Certificate" and "tED/IDEC/2026/0418" went
     to Fatima (recording 13, F5.E5). Only a sentence's own first word is made small after "In ...,". */
  const after = (r: ARiskForAReader) => (r.itemName && r.text.startsWith(r.itemName) ? r.text : `${r.text.charAt(0).toLowerCase()}${r.text.slice(1)}`);
  const lines = risks.map((r) => (several && r.label ? `In “${r.label}”, ${after(r)}` : r.text));
  return [opening.charAt(0).toUpperCase() + opening.slice(1), ...lines, `You can see it with everything else on your board here ${link}`].join('\n\n');
}

/**
 * THE SAME MESSAGE AS ITS EMAIL (Hafsah, 30 December 2026). One thing is said with what has happened to it, from days the record holds and no
 * others; several are a row each. The words of each are the risk writer's short sentence, as her morning email says them.
 */
export function theSameDayByEmail(firstName: string | null | undefined, risks: (ARiskForAReader & { label?: string; dueOn?: string | null })[], link: string, several: boolean, today: string, whoActs: ReadonlyMap<string, string> = new Map()): AWrittenEmail {
  const name = String(firstName ?? '').trim();
  const to = name ? `${name}: ` : '';
  const each = risks.map((r) => ({ r, name: r.itemName.trim().replace(/[.\s]+$/, ''), says: theShortSentenceOn(r.risk, today) ?? r.says.trim().split(/(?<=[.!?])\s+/)[0], who: whoActs.get(r.risk.actsParticipantId ?? '') ?? null }));
  if (each.length === 1) {
    const [x] = each;
    const short = x.says.replace(/[.!\s]+$/, '');
    const what = x.name.replace(/^The /, 'the ');
    return {
      subject: `${to}${short.length <= 70 ? short : `${x.name} can’t wait`}`,
      html: headline(name ? `${name}, this one can’t wait` : 'This one can’t wait')
        + theOneThing({ about: x.name, says: x.says, picture: x.r.dueOn && x.r.dueOn < today ? theSteps([{ what: 'It was due', when: dayAndMonth(x.r.dueOn) }, { what: 'Still not done', when: 'Today' }]) : '' })
        + say(x.who ? `Ask ${x.who} about ${what} today, then reply and tell me what they said. I’ll update your board.` : 'Deal with it today, then reply and tell me what happened. I’ll update your board.')
        + button(link, 'Open your board'),
    };
  }
  const n = each.length <= 10 ? aNumberInWords(each.length) : String(each.length);
  return {
    subject: `${to}${n} things can’t wait`,
    html: headline(name ? `${name}, ${n} things can’t wait` : `${n.charAt(0).toUpperCase()}${n.slice(1)} things can’t wait`)
      + rows(each.map((x) => { const d = aRiskAsAThingToDo(x.r, x.who, today); return { title: d.title, line: `${d.line ?? ''}${several && x.r.label ? ` In ${x.r.label}.` : ''}`.trim(), icon: d.icon }; }))
      + say('Reply and tell me what happened with each one. I’ll update your board.')
      + button(link, 'Open your board'),
  };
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
  /** The same message as its email, where it has a page of its own. Otherwise its words are the email. */
  mail?: AWrittenEmail;
}): Promise<HowItWent> {
  const stopped = a.phone && doors.whatsapp.hasSaidStop ? await doors.whatsapp.hasSaidStop(a.phone).catch(() => false) : false;
  const turnedOn = await organisationsWhereWhatsAppIsOn(doors.whatsapp as any, [a.organizationId]).catch(() => new Set<string>());
  let heldOnThePhone = false;
  if (a.phone && !stopped && turnedOn.has(a.organizationId) && a.mayGoToAPhone) {
    const result: any = await doors.whatsapp.sendFor(a.organizationId, a.phone, a.text, { kind: a.kind, ...(a.oneMessageKey ? { oneMessageKey: a.oneMessageKey } : {}), ...(a.mail ? { mail: a.mail } : {}) }).catch((e: any) => ({ sent: false, error: String(e?.message ?? e) }));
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
    const r = await doors.email.sendTheMessageByEmail(a.email, a.mail?.subject ?? a.subject, a.mail ?? a.text, a.linkLabel, a.link).catch(() => 'suppressed');
    if (r === 'held') return { went: 'email-held', heldOnThePhone };
    if (r !== 'suppressed') return { went: 'email', heldOnThePhone };
  }
  return { went: null, heldOnThePhone };
}

const toldAgainKey = (itemId: string, day: string) => `risk.told-again.${itemId}.${day}`;

/**
 * A RISK SHE WAS TOLD OF IS TOLD AGAIN WHEN THE FACTS UNDER IT MOVED (Msingi round 9, R9-17; recording 11, F4.E4). A risk is told by its
 * item, so Tobi's failed compressor, or the IDEC letters filed after her morning said "only on somebody's word", would not have
 * gone. What it was told in is how its item stood, kept with the telling; new words on the same facts are not news. At most once a day for
 * one item; a telling kept with no facts counts as told in the facts as they are.
 */
async function theFactsMovedSince(prisma: any, key: string, facts: string | undefined, itemId: string, today: string): Promise<boolean> {
  const then = await theFactsItWasToldIn(prisma, key);
  return !!then && !!facts && then !== facts && !(await hasBeenToldOnce(prisma, toldAgainKey(itemId, today)));
}

/** The risks on these check-ins that the lead has not been told, or whose facts moved since; and today, in her organisation's zone. */
export interface TheRisksNotToldYet { userId: string; today: string; risks: (ARiskForAReader & { label: string; groundId: string; facts?: string; again: boolean })[] }

/**
 * WHAT THE LEAD HAS NOT BEEN TOLD YET, ONE OWNER FOR EVERY MESSAGE THAT TELLS HER A RISK (recording 13, F4: at seven on Friday Fatima's close
 * message and her morning summary said the same risks in the same minute; recording 14, F2.6: again on Tuesday and Wednesday, for risks not
 * due yet). Her morning tells every risk and marks each told; this message and the close message tell only what is still untold
 * (`risk.told.<item>`), or told in facts that have moved since.
 *
 * Her morning carries everything: before it has gone, and before midday, nothing is untold yet (null), so nothing is said ahead of it. The
 * night is before her morning too: a message written then is held to seven, beside it. Only a morning on record counts as gone; a read that
 * failed used to count as one (the 19 December demo recording, issue 9: the demurrage risk went on its own at seven, a moment before
 * Fatima's morning was on record).
 */
export async function theRisksTheLeadHasNotBeenTold(prisma: any, userId: string, grounds: readonly { id: string; label?: string | null }[], zone: string, now: Date): Promise<TheRisksNotToldYet | null> {
  const today = theDayIn(now, zone);
  if (inQuietHours(now, zone, null) || (!(await whenItWasTold(prisma, theDirectMorningsKey(userId, today))) && theHourIn(now, zone) < 12)) return null;
  const untold: TheRisksNotToldYet['risks'] = [];
  for (const g of grounds) {
    const risks = await theRisksAsThisReaderReadsThem(prisma, g.id, { runsIt: true, participantId: null }, now).catch(() => [] as ARiskForAReader[]);
    const facts = risks.length ? await theFactsUnder(prisma, g.id, risks) : {};
    for (const r of risks) {
      const key = aRiskToldKey(r.itemId);
      const told = await hasBeenToldOnce(prisma, key);
      if (told && !(await theFactsMovedSince(prisma, key, facts[key], r.itemId, today))) continue;
      untold.push({ ...r, label: String(g.label ?? ''), groundId: g.id, facts: facts[key], again: told });
    }
  }
  return { userId, today, risks: untold };
}

/** Each risk a message told her, kept as told in the facts it was told in: what the morning and every other message read. */
export async function markTheRisksTold(prisma: any, told: TheRisksNotToldYet | null | undefined): Promise<void> {
  for (const d of told?.risks ?? []) {
    await nowToldOnce(prisma, aRiskToldKey(d.itemId), 'sent', null, d.facts);
    if (d.again) await nowToldOnce(prisma, toldAgainKey(d.itemId, told!.today), 'sent');
  }
  /* Her next morning does not say it as news either (what-the-morning-said.ts). */
  if (told?.risks.length) await (await whatIsNewToTell(prisma, told.userId, told.risks.map((d) => ({ groundId: d.groundId, is: [`risk:${d.itemId}`], dueOn: d.risk.actBy, text: d.text })), told.today)).keep();
}

/**
 * THE SWEEP: every lead, every risk due by today that nobody has told her, one message. Returns how many leads were told. Never throws for
 * one lead: one that cannot be told never stops the others.
 */
export async function tellTheLeadsTheSameDay(doors: TheSameDayDoors, now: Date = new Date()): Promise<{ told: number }> {
  const { prisma } = doors;
  const grounds: any[] = ((await Promise.resolve(prisma.ground?.findMany?.({
    where: { status: { notIn: [...A_GROUND_NO_MESSAGE_IS_ABOUT, GroundStatus.AWAITING_APPROVAL] }, workItems: { some: {} } },
    select: { id: true, label: true, organizationId: true, initiatorId: true, scenario: true, overWhatsApp: true, workingDays: true },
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
      /* A write of her risks under way would make what is kept old: this run never waits for it, the next run sends from what it kept (recording 11). */
      /* Only on a day the check-in works, as everything else that check-in sends (the DIL recording: a Monday to Friday check-in's risks went
         on Saturday). A risk on it waits for its next working morning, which tells it. */
      const working = lead.grounds.filter((g) => isAWorkingDay(now, g.workingDays, zone));
      if (!working.length || working.some((g) => aRiskWriteIsUnderWay(g.id))) continue;
      const untold = await theRisksTheLeadHasNotBeenTold(prisma, lead.userId, working, zone, now);
      /* Only what cannot wait for her next morning goes the same day: a risk due by today. */
      const due = (untold?.risks ?? []).filter((r) => r.risk.actBy <= today).map((r) => ({ ...r, kept: keptOffThePhone(working.find((g) => g.id === r.groundId)) }));
      if (!untold || !due.length) continue;
      const user: any = await prisma.user.findUnique({ where: { id: lead.userId }, select: { firstName: true, email: true, phoneNumber: true, ...WHAT_SAYS_THEY_ARE_STILL_HERE } });
      if (!user || theyHaveLeft(user, lead.organizationId)) continue;
      const several = new Set(due.map((d) => d.groundId)).size > 1;
      const link = `${base}/grounds/${due[0].groundId}/board`;
      const entry = await theirRosterEntry(prisma, lead.organizationId, lead.userId, { phone: true }).catch(() => null);
      const items: any[] = (await Promise.resolve(prisma.workItem?.findMany?.({ where: { id: { in: due.map((d) => d.itemId) } }, select: { id: true, dueAt: true } })).catch(() => [])) ?? [];
      const dueOn = new Map((Array.isArray(items) ? items : []).filter((i) => i.dueAt).map((i) => [i.id, theDayIn(new Date(i.dueAt), zone)] as const));
      const mail = theSameDayByEmail(user.firstName, due.map((d) => ({ ...d, dueOn: dueOn.get(d.itemId) ?? null })), link, several, today, await whoIsToActOn(prisma, due, lead.userId));
      const how = await sendTheSameDay(doors, {
        mail,
        organizationId: lead.organizationId, phone: entry?.phone ?? user.phoneNumber ?? null, email: user.email ?? null,
        text: theSameDayMessage(user.firstName, due, link, several, theNextSummarySaid(now, lead.grounds, zone)), subject: mail.subject, link, linkLabel: 'Open your board', kind: THE_SAME_DAY_KIND,
        /* Only what may go to a phone goes on WhatsApp; her own "Not now" today, or the night, holds it for the next sweep. */
        mayGoToAPhone: due.every((d) => !d.kept) && !(await theyAnswerByEmail(prisma, { organizationId: lead.organizationId, userId: lead.userId, email: user.email })), emailWhenThePhoneHoldsIt: false,
      });
      const went = how.went !== null;
      if (!went) continue;
      await markTheRisksTold(prisma, { userId: lead.userId, today, risks: due });
      told += 1;
    } catch {
      /* One lead who could not be told never stops the others. */
    }
  }
  return { told };
}
