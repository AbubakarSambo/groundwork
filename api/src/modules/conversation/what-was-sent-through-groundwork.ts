import { withoutBankDetails } from '../documents/bank-details-are-never-kept';
import { theOrganisationsZone, THE_PRODUCTS_OWN_ZONE } from '../../common/the-organisations-own-day';
import { QUIET_UNTIL_HOUR, theHourThere, itIsQuietNow } from '../suites/the-approvals-summary';

/** The kind every carried message is kept under (a-message-is-carried.ts writes it; the readers below read it). */
export const CARRY = 'carry:';

export interface AMessageSent {
  id: string;
  byUserId: string;
  toUserId: string;
  on: Date;
  words: string;
  /** How it went, as the send returned it: on WhatsApp, by email, or held by email for the night. */
  went: 'whatsapp' | 'email' | 'email-held' | null;
  /** For one held for the night, when it goes. */
  goesAt: Date | null;
  /** For one held for the night, when it went, read from its held mail's own send record (D-330A); null while it has not gone. */
  sentAt?: Date | null;
}

/** When a message held for the night goes: seven in the morning where the organisation is (the email door's quiet hours). Null by day, when the hold is not the night's. */
export function whenTheNightIsOver(now: Date, zone: string): Date | null {
  if (!itIsQuietNow(now, zone)) return null;
  let t = new Date(Math.ceil(now.getTime() / 3_600_000) * 3_600_000);
  for (let i = 0; i < 25 && theHourThere(t, zone) !== QUIET_UNTIL_HOUR; i++) t = new Date(t.getTime() + 3_600_000);
  return t;
}

/**
 * WHAT HAPPENED TO A MESSAGE, SAID FROM THE ONE RECORD OF IT (20-day run, day 01, retest 14, D-311A). Mercy read "goes as soon as Wanjiru can be
 * written to", then "I cannot tell you whether it was sent", then "no confirmation that it went out", while her commission message had gone at
 * 04:19Z. Every reply says it from the carry's own row: when it went and how, or that it is held for the night and when it goes.
 */
export function whatHappenedToIt(m: Pick<AMessageSent, 'went' | 'on' | 'goesAt' | 'sentAt'>, to: string, zone: string, now: Date = new Date()): string {
  const said = (d: Date) => aTimeSaid(d, zone);
  /* "Went" only from the held mail's own send record (D-330A): Mercy read that four went at 7am while every one still had sent_at empty. */
  if (m.went === 'email-held' && m.sentAt) return `It was held for the night, and it went to ${to} by email at ${said(m.sentAt)}.`;
  if (m.went === 'email-held' && m.goesAt && m.goesAt.getTime() <= now.getTime()) return `It was held until ${said(m.goesAt)}, and it has not gone to ${to} yet.`;
  if (m.went === 'email-held' && m.goesAt) return `It is held until ${said(m.goesAt)}, because it is night where ${to} is, and it goes to ${to} by email then.`;
  if (m.went === 'email-held') return `It is waiting to go to ${to} by email, and goes as soon as ${to} can be written to.`;
  if (m.went === 'whatsapp') return `It went to ${to} on WhatsApp at ${said(m.on)}.`;
  if (m.went === 'email') return `It went to ${to} by email at ${said(m.on)}.`;
  return `It went to ${to} at ${said(m.on)}.`;
}

/**
 * THE ONE WAY A SEND TIME IS SAID, IN THE ORGANISATION'S ZONE (D-356M). Ask read the send record through the product's own zone, an hour later
 * than Accra ("9:39 pm" for 20:39Z), and one reply said "held until 7am" while the next said "8:00 am". Every reply about a message sent says its
 * time here: "7am on Thursday 14 January", "9:39pm on Wednesday 13 January".
 */
export function aTimeSaid(d: Date, zone: string): string {
  const hour = new Intl.DateTimeFormat('en-GB', { hour: 'numeric', minute: '2-digit', hourCycle: 'h12', timeZone: zone }).format(d).replace(':00', '').replace(/\s/g, '').toLowerCase();
  const day = new Intl.DateTimeFormat('en-GB', { weekday: 'long', day: 'numeric', month: 'long', timeZone: zone }).format(d).replace(',', '');
  return `${hour} on ${day}`;
}

/**
 * WHAT PEOPLE TOLD EACH OTHER THROUGH GROUNDWORK, READ WHERE IT IS KEPT (channels month, run 12, R12-6). A message sent by the carry's one
 * road is kept on its own row and nowhere else. Amani wrote on WhatsApp "Tell Faith yes, waive the reconnection fee but only for the
 * December estimate cases", and it reached Faith at once; two days later his summary still said Faith was waiting on him for a yes or no,
 * because the risk writer read his carries (R11-13) and the reader of waits did not. Every part that reads the record reads the messages
 * sent from here, with no copy: oldest first, only those that went, bank details never kept.
 */
/* `withUserId`: the messages a person sent and the messages passed to them, their own both ways (D-12-R16-09: Ask offered Mercy a reminder to
   call Lilian about the float form, although Lilian's answer had been passed to her, because it read only what she sent). */
export async function theMessagesSentThroughGroundwork(db: any, where: { organizationId: string | null | undefined; byUserId?: string | null; withUserId?: string | null }, take = 200): Promise<AMessageSent[]> {
  if (!where.organizationId) return [];
  const whose = where.withUserId
    ? { OR: [{ principalUserId: where.withUserId }, { details: { path: ['to', 'userId'], equals: where.withUserId } }] }
    : where.byUserId ? { principalUserId: where.byUserId } : {};
  const rows: any[] = ((await Promise.resolve(db?.persistentJob?.findMany?.({
    where: { organizationId: where.organizationId, ...whose, state: 'done', kind: { startsWith: CARRY } },
    select: { id: true, principalUserId: true, details: true, createdAt: true }, orderBy: { createdAt: 'desc' }, take,
  })).catch(() => [])) ?? []) as any[];
  /* A message held before its row kept when it goes is read the one way it is decided, from when it was held (D-326A: two of Mercy's had no
     time, so her mail could only say it could not confirm them). */
  const zone = rows.some((r) => r.details?.went === 'email-held' && !r.details?.goesAt) ? (await theOrganisationsZone(db, String(where.organizationId)).catch(() => null)) ?? THE_PRODUCTS_OWN_ZONE : THE_PRODUCTS_OWN_ZONE;
  /* Each held one's own mail, written by the email door as it was held (scheduled_emails), is the one record of whether it went. */
  const heldTo = [...new Set(rows.filter((r) => r.details?.went === 'email-held' && r.details?.to?.email).map((r) => String(r.details.to.email)))];
  const heldMail: any[] = heldTo.length ? ((await Promise.resolve(db?.scheduledEmail?.findMany?.({ where: { toAddress: { in: heldTo } }, select: { toAddress: true, createdAt: true, sentAt: true } })).catch(() => [])) ?? []) : [];
  const itsMail = (r: any) => {
    const at = new Date(r.details?.confirmedAt ?? r.createdAt).getTime();
    return heldMail
      .filter((x) => x.toAddress === r.details?.to?.email && Math.abs(new Date(x.createdAt).getTime() - at) <= 10 * 60_000)
      .sort((a, b) => Math.abs(new Date(a.createdAt).getTime() - at) - Math.abs(new Date(b.createdAt).getTime() - at))[0] ?? null;
  };
  return rows
    .map((r) => {
      const on = new Date(r.details?.confirmedAt ?? r.createdAt);
      const went = (['whatsapp', 'email', 'email-held'].includes(r.details?.went) ? r.details.went : null) as AMessageSent['went'];
      return {
        id: String(r.id), byUserId: String(r.principalUserId ?? ''), toUserId: String(r.details?.to?.userId ?? ''),
        on, words: withoutBankDetails(String(r.details?.words ?? '')).replace(/\s+/g, ' ').trim(), went,
        goesAt: r.details?.goesAt ? new Date(r.details.goesAt) : went === 'email-held' ? whenTheNightIsOver(on, zone) : null,
        ...(went === 'email-held' ? { sentAt: itsMail(r)?.sentAt ? new Date(itsMail(r).sentAt) : null } : {}),
      };
    })
    .filter((m) => m.byUserId && m.toUserId && m.words)
    .reverse();
}

/** One message passed through Groundwork between two people in a check-in, by their places in it. */
export interface AMessagePassedOn { id: string; byParticipantId: string; toParticipantId: string; on: Date; words: string }

/**
 * WHAT PEOPLE IN A CHECK-IN PASSED TO EACH OTHER THROUGH GROUNDWORK (20-day run, retest 17, D-12-R17-04; decided for the client: a message
 * passed through Groundwork is something its sender said in that check-in). Lilian's answer to Mercy about retyping the float form went only as
 * a passed-on message: the risk writer read it and said she would retype it, while the judgement and What to do read the check-in's lines
 * alone and said Mercy was waiting for her to decide. Every writer of the lead's reading reads it here, oldest first: a message whose sender
 * and receiver are both in this check-in. Only the sender, the receiver and the check-in's lead may read it, so it is given to the lead's
 * readings alone, never to the team's or to anything another person reads.
 */
export async function whatWasPassedOnInTheCheckIn(db: any, ground: { organizationId?: string | null; participants?: { id: string; userId?: string | null; leftAt?: Date | string | null }[] | null }, take = 200): Promise<AMessagePassedOn[]> {
  const place = new Map(((ground.participants ?? []) as any[]).filter((p) => p.userId && !p.leftAt).map((p) => [String(p.userId), String(p.id)]));
  if (place.size < 2) return [];
  return (await theMessagesSentThroughGroundwork(db, { organizationId: ground.organizationId }, take))
    .map((m) => ({ id: m.id, byParticipantId: place.get(m.byUserId) ?? '', toParticipantId: place.get(m.toUserId) ?? '', on: m.on, words: m.words }))
    .filter((m) => m.byParticipantId && m.toParticipantId && m.byParticipantId !== m.toParticipantId);
}
