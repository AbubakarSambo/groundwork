import { aTimeSaid } from '../conversation/what-was-sent-through-groundwork';
import { theYearIfNotThisOne } from '../board/a-day-said-in-full';
import { inQuietHours, nextAllowedMoment } from '../email/nothing-lands-at-3am';
import { theClockThere } from '../../common/at-each-organisations-own-hour';
import { theOrganisationsZone, THE_PRODUCTS_OWN_ZONE } from '../../common/the-organisations-own-day';
import { SERVICE_WINDOW_MS } from '../whatsapp/a-message-outside-the-window';
import { KEY } from '../engagement/a-message-sent-once';
import { sendTheSameDay, type TheSameDayDoors } from '../engagement/a-risk-told-the-same-day';

/**
 * A REMINDER SOMEBODY ASKED FOR (Hafsah, 31 December 2026: "Yes, when asked"). One message, on the day they choose, and nothing they did not ask
 * for. It is a to-do of theirs with a moment on it, and `source` says where it goes, so there is no second store. The model reads what and when;
 * the code decides only the moment it goes, that it goes once, and to whom. Nobody else reads it, their lead included.
 */
const REMINDER = 'reminder:';
export const itIsAReminder = (t: { source?: string | null }): boolean => String(t.source ?? '').startsWith(REMINDER);
/** When in the day it goes where they gave no time: the start of a working morning. */
const THE_START_OF_THE_MORNING = '08:00';
const HOUR = 3_600_000;

export const A_REMINDER_PROMPT = `Somebody wrote to Groundwork, their work assistant, about being reminded of something. Read their message beside what was said just before, the reminders they have, and the day and time it is where they are, and say what they want done. Give one entry for each reminder they speak of, in their order.

- does: set, for a new reminder, or for the answer to a question about which day or what a new one is for; move, to change the day or the time of one they have; cancel, when they no longer want it; done, when the thing itself is done.
- which: for move, cancel and done, the number of the reminder they mean. "That" and "it" are the one spoken of last.
- what: for set, what they are to be reminded to do, as the words that follow "remind you to", spoken to them ("call the bank about your loan"). Where they say "remind me of that", it is what was spoken of just before. Leave it out when neither says what.
- day: the day they mean, as YYYY-MM-DD, worked out from the day it is. A weekday on its own is the next one to come. When the only day they give is the day the thing is due, it is that day. Leave it out when they gave no day; never choose one for them.
- time: the time they gave, as HH:MM on a 24-hour clock. Leave it out when they gave none.`;

export const A_REMINDER_SCHEMA = {
  name: 'the_reminders_they_mean',
  description: 'What they want done with each reminder they speak of.',
  input_schema: {
    type: 'object',
    properties: {
      reminders: {
        type: 'array',
        items: {
          type: 'object',
          properties: {
            does: { type: 'string', enum: ['set', 'move', 'cancel', 'done'] },
            which: { type: 'integer', description: 'The number of the reminder they mean, for move, cancel and done.' },
            what: { type: 'string', description: 'For set: the words that follow "remind you to".' },
            day: { type: 'string', description: 'YYYY-MM-DD. Left out when they gave no day.' },
            time: { type: 'string', description: 'HH:MM. Left out when they gave no time.' },
          },
          required: ['does'],
        },
      },
    },
    required: ['reminders'],
  },
};

type AReminder = { id: string; text: string; dueAt: Date };

/** The moment a clock there shows this day and time. Asked twice, so a day the clocks change is right too. */
export function theMomentThere(day: string, time: string, zone: string): Date {
  const wanted = Date.parse(`${day}T${time}:00Z`);
  let at = wanted;
  for (let i = 0; i < 2; i++) {
    const there = theClockThere(new Date(at), zone);
    at += wanted - (Date.parse(`${there.day}T00:00:00Z`) + there.minute * 60_000);
  }
  return new Date(at);
}

/** Their reminders still open: the ones to come, and the ones sent this last week, which they may still say are done or move. */
export async function theirReminders(prisma: any, organizationId: string, externalId: string, now: Date = new Date()): Promise<AReminder[]> {
  const rows: any[] = (await Promise.resolve(prisma.todo?.findMany?.({
    where: { organizationId, personExternalId: externalId, state: 'OPEN', source: { startsWith: REMINDER }, dueAt: { gt: new Date(now.getTime() - 7 * 24 * HOUR) } }, orderBy: { dueAt: 'asc' }, take: 30,
  })).catch(() => [])) ?? [];
  return rows.filter(itIsAReminder);
}

const whenSaid = (at: Date, zone: string, now: Date): string => `${aTimeSaid(at, zone)}${theYearIfNotThisOne(Number(theClockThere(at, zone).day.slice(0, 4)), now)}`;

/** The reminders, as the reading of a message is told of them. */
export async function theirRemindersSaid(prisma: any, organizationId: string, externalId: string, now: Date = new Date()): Promise<string[]> {
  const theirs = await theirReminders(prisma, organizationId, externalId, now);
  if (!theirs.length) return [];
  const zone = (await theOrganisationsZone(prisma, organizationId).catch(() => null)) ?? THE_PRODUCTS_OWN_ZONE;
  return theirs.map((r) => `${r.text}, ${new Date(r.dueAt) <= now ? 'sent' : 'to be sent'} at ${whenSaid(new Date(r.dueAt), zone, now)}`);
}

/** What they asked for, done, and said back with the exact day. */
export async function whatTheyAskedOfTheirReminders(
  deps: { prisma: any; engine: { extract?: (p: string, h: any[], t: any, o?: any) => Promise<any> } | null | undefined },
  a: { organizationId: string; person: { externalId: string; email?: string | null; timezone?: string | null }; message: string; before: { from: 'them' | 'groundwork'; said: string }[]; channel: 'whatsapp' | 'email' | 'web'; now?: Date },
): Promise<string> {
  const { prisma } = deps;
  const now = a.now ?? new Date();
  const zone = a.person.timezone || (await theOrganisationsZone(prisma, a.organizationId).catch(() => null)) || THE_PRODUCTS_OWN_ZONE;
  const theirs = await theirReminders(prisma, a.organizationId, a.person.externalId, now);
  const clock = theClockThere(now, zone);
  const said = (r: AReminder) => `to ${r.text} at ${whenSaid(new Date(r.dueAt), zone, now)}`;
  const read: any = await Promise.resolve(deps.engine?.extract?.(A_REMINDER_PROMPT, [{ role: 'user', content: [
    `It is ${whenSaid(now, zone, now)}, ${clock.day}.`,
    ...(theirs.length ? ['', 'The reminders they have:', ...theirs.map((r, i) => `${i + 1}. ${r.text}, ${new Date(r.dueAt) <= now ? 'sent' : 'to be sent'} at ${whenSaid(new Date(r.dueAt), zone, now)}`)] : ['', 'They have no reminders.']),
    ...(a.before.length ? ['', 'Said just before, oldest first:', ...a.before.slice(-8).map((t) => `${t.from === 'them' ? 'They' : 'Groundwork'}: ${t.said.slice(0, 600)}`)] : []),
    '', `Their message: ${a.message}`,
  ].join('\n') }], A_REMINDER_SCHEMA, { fast: true })).catch(() => null);
  const asked: any[] = Array.isArray(read?.reminders) ? read.reminders : [];
  if (!asked.length) return 'I could not read which reminder you mean, so I have changed nothing. Please tell me what it is about, and the day.';

  const where = a.channel === 'whatsapp' ? 'here on WhatsApp' : `by email${a.person.email ? ` to ${a.person.email}` : ''}`;
  let farthest = 0;
  /* The moment it goes, or the one question that is still needed. Never at night: then it is the next morning, and the day said is that one. */
  const theMoment = (day: string | undefined, time: string | undefined, what: string): { at: Date } | { ask: string } => {
    if (!/^\d{4}-\d{2}-\d{2}$/.test(day ?? '') || Number.isNaN(Date.parse(day!))) return { ask: `Which day should I remind you to ${what}?` };
    const at = theMomentThere(day!, /^([01]\d|2[0-3]):[0-5]\d$/.test(time ?? '') ? time! : THE_START_OF_THE_MORNING, zone);
    if (at <= now) return { ask: day === clock.day ? `What time today should I remind you to ${what}?` : `${whenSaid(at, zone, now).replace(/^\S+ on /, '')} has already passed. Which day should I remind you to ${what}?` };
    return { at: inQuietHours(at, zone, null) ? nextAllowedMoment(at, zone, null) : at };
  };
  const out: string[] = [];
  for (const x of asked) {
    if (x.does === 'set') {
      const what = String(x.what ?? '').trim().replace(/[.!]+$/, '');
      if (!what) { out.push('What should I remind you about?'); continue; }
      const m = theMoment(x.day, x.time, what);
      if ('ask' in m) { out.push(m.ask); continue; }
      const dueSaid = whenSaid(m.at, zone, now);
      if (!theirs.some((r) => r.text.toLowerCase() === what.toLowerCase() && new Date(r.dueAt).getTime() === m.at.getTime())) {
        await prisma.todo.create({ data: { organizationId: a.organizationId, personExternalId: a.person.externalId, text: what, dueSaid: `at ${dueSaid}`, dueAt: m.at, source: `${REMINDER}${a.channel === 'whatsapp' ? 'whatsapp' : 'email'}` } });
      }
      farthest = Math.max(farthest, m.at.getTime());
      out.push(`I will remind you to ${what} at ${dueSaid}, ${where}.`);
      continue;
    }
    const r = theirs[Number(x.which) - 1] ?? (theirs.length === 1 ? theirs[0] : null);
    if (!r) { out.push(theirs.length ? `Which reminder do you mean? You have one ${theirs.map(said).join(', and one ')}.` : 'You have no reminder set, so there is nothing to change.'); continue; }
    const change = (data: any) => prisma.todo.updateMany({ where: { id: r.id, organizationId: a.organizationId, personExternalId: a.person.externalId, state: 'OPEN' }, data });
    if (x.does === 'cancel') { await change({ state: 'DROPPED' }); out.push(`I have cancelled your reminder to ${r.text}.`); continue; }
    if (x.does === 'done') { await change({ state: 'DONE', doneAt: now }); out.push(`I have marked it as done, so I will not remind you to ${r.text}.`); continue; }
    /* Only the part they changed moves: a new day keeps its time, and a new time keeps its day. */
    const was = theClockThere(new Date(r.dueAt), zone);
    const m = x.day || x.time
      ? theMoment(x.day || was.day, x.time || `${String(Math.floor(was.minute / 60)).padStart(2, '0')}:${String(was.minute % 60).padStart(2, '0')}`, r.text)
      : theMoment(undefined, undefined, r.text);
    if ('ask' in m) { out.push(m.ask); continue; }
    await change({ dueAt: m.at, dueSaid: `at ${whenSaid(m.at, zone, now)}` });
    farthest = Math.max(farthest, m.at.getTime());
    out.push(`I have moved it. I will remind you to ${r.text} at ${whenSaid(m.at, zone, now)}.`);
  }
  /* WhatsApp lets Groundwork write first only within a day of their last message; past that it goes by email, and they are told so now. */
  if (a.channel === 'whatsapp' && farthest - now.getTime() >= SERVICE_WINDOW_MS) {
    out.push(a.person.email
      ? `I can only write to you first on WhatsApp within a day of your last message here. After that I will send it to ${a.person.email} by email.`
      : 'I can only write to you first on WhatsApp within a day of your last message here. I have no email address for you. Please send me your email address, or write to me here the day before.');
  }
  return out.join('\n');
}

/**
 * THE REMINDERS WHOSE MOMENT HAS COME, EACH SENT ONCE. Its key is claimed before it goes, so two runs, or two copies of the server, send one. The
 * key names the moment, so one that was moved is sent at its new moment. A send that failed gives its key back and is tried again within the hour.
 */
export async function sendTheRemindersDue(doors: TheSameDayDoors, now: Date = new Date()): Promise<number> {
  const { prisma } = doors;
  const due: any[] = (await prisma.todo.findMany({ where: { state: 'OPEN', source: { startsWith: REMINDER }, dueAt: { lte: now, gt: new Date(now.getTime() - 24 * HOUR) } }, orderBy: { dueAt: 'asc' }, take: 500 })) ?? [];
  let went = 0;
  for (const t of due) {
    const key = KEY(`reminder.${t.id}.${new Date(t.dueAt).toISOString()}`);
    if (!(await prisma.platformSetting.create({ data: { key, value: { at: now.toISOString() }, updatedBy: 'a reminder' } }).then(() => true, () => false))) continue;
    /* Read again once it is ours: cancelled, done or moved a moment ago, it does not go. */
    const still = await prisma.todo.findFirst({ where: { id: t.id, state: 'OPEN', dueAt: t.dueAt }, select: { id: true } });
    const p = still ? await prisma.person.findFirst({ where: { organizationId: t.organizationId, externalId: t.personExternalId, active: true }, select: { phone: true, email: true } }) : null;
    if (!p) continue;
    const how = await sendTheSameDay(doors, {
      organizationId: t.organizationId, phone: p.phone ?? null, email: p.email ?? null, subject: `Your reminder to ${t.text}`, link: null, linkLabel: null,
      text: `You asked me to remind you to ${t.text} today. Tell me when it is done, or give me another day.`,
      kind: 'reminder', mayGoToAPhone: t.source === `${REMINDER}whatsapp`, emailWhenThePhoneHoldsIt: false, oneMessageKey: `reminder.${t.id}`,
    });
    if (how.went) went++;
    else if (!how.heldOnThePhone && now.getTime() - new Date(t.dueAt).getTime() < HOUR) await prisma.platformSetting.deleteMany({ where: { key } }).catch(() => undefined);
  }
  return went;
}
