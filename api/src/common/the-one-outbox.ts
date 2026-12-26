import { createHash } from 'crypto';

/**
 * THE ONE OUTBOX (fix plan, pattern 6; quarter test, October 2026 to January 2027).
 *
 * People got the same message more than once: "your check-in is open" twice four minutes apart, "your report is ready" three times, the
 * same apology three times in twenty seconds, and a re-sent invitation for each check-in, every day. Each path checked whether it had sent
 * and then sent, and two paths, two timers or two copies of the server all passed the check. Now every email and WhatsApp claims one key
 * before it goes; a key already claimed was already sent, and the message is not sent again.
 *
 * The key is the channel, who it is to, what kind of message, what it is about, and when:
 *  - a message about something (a check-in, a report, a request) goes once a day for that thing;
 *  - an invitation goes to one person once a day for each check-in, however it was sent;
 *  - an apology that something failed goes to one person once in half an hour;
 *  - a reply to what somebody wrote is never held, except the very same words twice within a minute.
 */
export type AChannel = 'email' | 'whatsapp';

const DAY = 86_400_000;
const hash = (t: string) => createHash('sha1').update(String(t ?? '')).digest('hex').slice(0, 16);
const bucket = (at: Date, ms: number) => Math.floor(at.getTime() / ms);

/**
 * Kinds that are an invitation to a check-in, sent once a day to a person for each check-in, by whichever path. Only those: the mail that adds
 * somebody to the organisation (sendUserInvite) and the notices to a lead about an invitation (bounced, lapsed, about to lapse) are not an
 * invitation to a check-in, and used to be folded into one. Olu was added to Msingi as a guest at 20:03 and to "Sales team, Q4" at 20:05;
 * the second mail met the first one's key and never went, while his row said he was invited by email (release test, 21 November 2026, bug 17).
 *
 * EVERY CHECK-IN'S INVITATION GOES (20-day run, D-049). The key used to be one invitation a person a day, whichever check-in it was for, so
 * Kevin, invited to App release at 06:54, never got Mercy's "Launch campaign photos" at 08:01, while Mercy was told he had been invited. The
 * check-in is in the key now: the same invitation twice in a day is still one, and a second check-in's invitation is its own mail.
 */
const AN_INVITATION = /^(?:sendParticipantInvite|sendLeadInvite|PARTICIPANT_INVITE|LEAD_INVITE)$|your-view-matters|would-like-your-take/i;
/** Words of an apology that something on our side failed. */
const AN_APOLOGY = /could not be reached|cannot continue this minute|a problem on my side/i;

export function theOutboxKey(m: { channel: AChannel; to: string; kind?: string | null; about?: string | null; text?: string | null; answering?: string | null; at?: Date }): string | null {
  const to = String(m.to ?? '').trim().toLowerCase();
  if (!to) return null;
  const at = m.at ?? new Date();
  const text = String(m.text ?? '');
  if (AN_APOLOGY.test(text)) return `${m.channel}|${to}|apology|${bucket(at, 30 * 60_000)}`;
  const kind = String(m.kind ?? '').trim();
  if (!kind || /^reply$/i.test(kind)) return `${m.channel}|${to}|reply|${hash(`${m.answering ?? ''}|${text}`)}|${bucket(at, 60_000)}`;
  /* A reply is to something somebody said: two replies to two messages are two replies, even in the same words (Ebele typed her list twice and was told nothing the second time, Ebele round 1, I-16). `answering` is the id of what is being answered. */
  /* The year-end files go once for one job, version and person, however many days later it is asked, and a complaint about a lead goes
     once to each person who hears it, however often the conversation it was said in is read: the key carries no day. */
  if (/^(?:year-end-files|complaint)$/.test(kind) && m.about) return `${m.channel}|${to}|${kind}|${m.about}`;
  if (AN_INVITATION.test(kind)) return `${m.channel}|${to}|invitation|${m.about ? m.about : hash(text)}|${bucket(at, DAY)}`;
  return `${m.channel}|${to}|${kind}|${m.about ? m.about : hash(text)}|${bucket(at, DAY)}`;
}

/**
 * Claims the key; true when this message may go, false when it already went. A key it cannot claim for any other reason (the table is not
 * there yet, the database blinked) lets the message go: a message lost is worse than one sent twice. A key already claimed is skipped by the
 * database itself (ON CONFLICT DO NOTHING), so a sweep asking every minute about the same message logs no error (group C eighth review).
 */
export async function mayItGo(prisma: any, key: string | null): Promise<boolean> {
  if (!key || !prisma?.outboxClaim?.createMany) return true;
  try {
    /* A reply's minute is a sliding one: the same words twelve seconds apart across the turn of a minute are the same reply (two-week check). */
    const reply = /\|reply\|[0-9a-f]+\|(\d+)$/.exec(key);
    if (reply && prisma.outboxClaim.findUnique) {
      const before = await prisma.outboxClaim.findUnique({ where: { key: key.replace(/\d+$/, String(Number(reply[1]) - 1)) } }).catch(() => null);
      if (before && Date.now() - new Date(before.createdAt).getTime() < 60_000) return false;
    }
    const claimed = await prisma.outboxClaim.createMany({ data: [{ key }], skipDuplicates: true });
    return (claimed?.count ?? 1) > 0;
  } catch {
    return true;
  }
}

/** A message the provider refused gives its key back, so it can be tried again. Never throws. */
export async function letItGoAgain(prisma: any, key: string | null): Promise<void> {
  if (!key || !prisma?.outboxClaim?.deleteMany) return;
  await prisma.outboxClaim.deleteMany({ where: { key } }).catch(() => undefined);
}

/**
 * A MARK THAT SOMETHING WENT, READ AND WRITTEN AFTER THE SEND (the complaint to whoever hears it, R7-16 and R7-17). Where losing a message is
 * worse than sending it twice, the sender asks first whether it already went (wasItSent), sends, and only then marks it (itWent), so a send
 * that never happened is never marked. Where the outbox cannot be read, it did not go. Neither ever throws.
 */
export async function wasItSent(prisma: any, key: string | null): Promise<boolean> {
  if (!key || !prisma?.outboxClaim?.findUnique) return false;
  return !!(await Promise.resolve().then(() => prisma.outboxClaim.findUnique({ where: { key } })).catch(() => null));
}

export async function itWent(prisma: any, key: string | null): Promise<void> {
  if (!key || !prisma?.outboxClaim?.createMany) return;
  await Promise.resolve().then(() => prisma.outboxClaim.createMany({ data: [{ key }], skipDuplicates: true })).catch(() => undefined);
}
