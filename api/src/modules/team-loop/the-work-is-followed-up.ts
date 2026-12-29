import { theOrganisationsZone, THE_PRODUCTS_OWN_ZONE } from '../../common/the-organisations-own-day';
import { theDayIn } from '../grounds/when-a-handoff-is-due';
import { whoIsAwayOn } from '../suites/who-is-away';
import { itIsQuietNow, theHourThere } from '../suites/the-approvals-summary';
import { aWordOnTheWork, theWorkAskedFor, type WorkAskedFor } from '../assistant/the-work-asked-for';
import type { TheNudgePorts } from './a-nudge-that-helps';

/**
 * WORK SOMEBODY WAS ASKED TO DO IS FOLLOWED UP BEFORE ITS DAY IS MISSED (29 December 2026). A leader who asks for something should never have to
 * remember to ask again. The person doing it hears once, about everything that needs a word from them, on the working day before it is due, on the
 * day, or after three quiet days; and the leader hears once when its day has passed and nobody has said where it stands. It is the day's one
 * routine message, so nobody is written to more often than before. Nobody is asked at night, at a weekend or while they are away, and nobody is
 * asked about work that was stopped or set aside.
 */
const DAY = 86_400_000;
export const QUIET_FOR_WORK = 3;
const FROM_HOUR = 9;
const ROUND_UP_FROM = 16;
/* Work due today is asked about in the morning, while asking can still help. After that the day is left to run, and it is asked about the next working day if nothing was said. */
const DUE_TODAY_UNTIL = 12;

const listed = (xs: string[]) => (xs.length <= 1 ? xs.join('') : `${xs.slice(0, -1).join(', ')} and ${xs[xs.length - 1]}`);
const daysBetween = (a: Date, b: Date) => Math.round((b.getTime() - a.getTime()) / DAY);
const daySaid = (d: Date) => d.toLocaleDateString('en-GB', { weekday: 'long', day: 'numeric', month: 'long', timeZone: 'UTC' });
const nextWorkingDay = (today: Date) => new Date(today.getTime() + (today.getUTCDay() === 5 ? 3 : 1) * DAY);

/** Working days between two days, so a weekend is never counted as silence. */
export function workingDaysSince(then: Date, today: Date): number {
  let n = 0;
  for (let d = new Date(then.getTime() + DAY); d.getTime() <= today.getTime(); d = new Date(d.getTime() + DAY)) if (d.getUTCDay() % 6 !== 0) n++;
  return n;
}

/** `again`: a question their manager wants asked regularly, asked on its day whatever was said the day before. */
type Why = 'due' | 'late' | 'quiet' | 'again';

/** Whether one piece of work needs a word from the person doing it today, and why. */
export function whyAskToday(w: Pick<WorkAskedFor, 'dueAt' | 'stands' | 'askedOn' | 'lastFollowedUpAt' | 'updates' | 'every'>, today: Date, dayIn: (d: Date) => Date, hour = FROM_HOUR): Why | null {
  if (w.stands === 'on_hold') return null;
  const heard = w.updates.length ? dayIn(new Date(w.updates[w.updates.length - 1].on)) : dayIn(w.askedOn);
  const asked = w.lastFollowedUpAt ? dayIn(new Date(w.lastFollowedUpAt)) : null;
  const last = asked && asked > heard ? asked : heard;
  if (last.getTime() >= today.getTime()) return null;
  if (w.every) return w.every === 'weekday' || daysBetween(asked ?? dayIn(w.askedOn), today) >= 7 ? 'again' : null;
  if (w.dueAt && daysBetween(w.dueAt, today) > 0) return workingDaysSince(last, today) >= 1 ? 'late' : null;
  if (w.dueAt && daysBetween(w.dueAt, today) === 0 && hour >= DUE_TODAY_UNTIL) return null;
  if (w.dueAt && w.dueAt.getTime() <= nextWorkingDay(today).getTime()) return 'due';
  return workingDaysSince(last, today) >= QUIET_FOR_WORK ? 'quiet' : null;
}

const whole = (t: string) => { const s = t.trim(); return /[.?!]$/.test(s) ? s : `${s}.`; };

export function theFollowUpSaid(a: { first: string; items: { what: string; askedBy: string; dueAt: Date | null; why: Why }[]; today: Date }): string {
  const day = (x: { dueAt: Date | null; why: Why }) => (!x.dueAt || x.why === 'quiet' ? '' : x.why === 'late' ? ` It was due on ${daySaid(x.dueAt)}.` : x.dueAt.getTime() === a.today.getTime() ? ' It is due today.' : ` It is due on ${daySaid(x.dueAt)}.`);
  const from = listed([...new Set(a.items.map((x) => x.askedBy))]);
  if (a.items.every((x) => x.why === 'again')) return `Hi ${a.first}. This is what ${from} would like to hear from you now.\n${a.items.map((x) => x.what.trim()).join('\n')}\nReply here in your own words or by voice note.`;
  const one = a.items.length === 1;
  return `Hi ${a.first}. How ${one ? 'is this' : 'are these'} going for ${from}?\n${a.items.map((x, i) => `${one ? '' : `${i + 1}. `}${whole(x.what)}${day(x)}`).join('\n')}\n${one ? '' : 'One line on each is enough. '}If anything is in your way, tell me and I will help or let ${from} know.`;
}

export async function theWorkIsFollowedUp(prisma: any, ports: TheNudgePorts, now: Date): Promise<{ asked: string[]; told: string[] }> {
  const run = { asked: [] as string[], told: [] as string[] };
  const orgs: any[] = (await prisma.commitment.findMany({ where: { state: 'OPEN', askedByExternalId: { not: null } }, distinct: ['organizationId'], select: { organizationId: true } })) ?? [];
  for (const { organizationId } of orgs) {
    const zone = (await theOrganisationsZone(prisma, organizationId).catch(() => null)) ?? THE_PRODUCTS_OWN_ZONE;
    const dayIn = (d: Date) => theDayIn(zone, d);
    const today = dayIn(now);
    if (today.getUTCDay() % 6 === 0 || itIsQuietNow(now, zone) || theHourThere(now, zone) < FROM_HOUR) continue;
    const work = await theWorkAskedFor(prisma, organizationId, { openOnly: true });
    const people: any[] = await prisma.person.findMany({ where: { organizationId, active: true, externalId: { in: [...new Set(work.flatMap((w) => [w.doer, w.askedBy]))] } }, select: { externalId: true, displayName: true, givenName: true, phone: true, email: true, linkedUserId: true } });
    const away = await whoIsAwayOn(prisma, people.map((p) => p.linkedUserId).filter(Boolean), organizationId, now).catch(() => new Map<string, string>());
    const personOf = (id: string) => people.find((p) => p.externalId === id);
    const first = (id: string) => String(personOf(id)?.givenName || personOf(id)?.displayName || 'somebody').split(/\s+/)[0];
    const isAway = (id: string) => !!personOf(id)?.linkedUserId && away.has(personOf(id).linkedUserId);
    const send = async (id: string, text: string, subject: string, askedFor = false): Promise<boolean> => {
      const p = personOf(id);
      if (!p) return false;
      const key = `work-asked:${id}:${today.toISOString().slice(0, 10)}`;
      if (p.phone && (await ports.whatsapp.send({ organizationId, phone: p.phone, text, kind: askedFor ? 'carried' : 'team-nudge', sendKey: key }).catch(() => ({ sent: false }))).sent) return true;
      return p.email ? ports.email.send({ organizationId, to: p.email, subject, text, replyTo: (await ports.replyTo?.(organizationId)) ?? '', askKey: key }).then((r: any) => r !== 'suppressed' && r !== false, () => false) : false;
    };
    for (const doer of new Set(work.map((w) => w.doer))) {
      if (!personOf(doer) || isAway(doer)) continue;
      const theirs = work.filter((w) => w.doer === doer).map((w) => ({ w, why: whyAskToday(w, today, dayIn, theHourThere(now, zone)) })).filter((x) => x.why);
      if (!theirs.length) continue;
      const text = theFollowUpSaid({ first: first(doer), today, items: theirs.map(({ w, why }) => ({ what: w.what, askedBy: first(w.askedBy), dueAt: w.dueAt, why: why! })) });
      if (!(await send(doer, text, 'How is this going?'))) continue;
      await prisma.commitment.updateMany({ where: { id: { in: theirs.map((x) => x.w.id) } }, data: { lastFollowedUpAt: now } });
      run.asked.push(doer);
    }
    /* What a manager has asked every day comes back to them once, together, at the end of that day, with who has not answered. They asked for it, so it is not the day's routine message. */
    if (theHourThere(now, zone) >= ROUND_UP_FROM) for (const askedBy of new Set(work.filter((w) => w.every).map((w) => w.askedBy))) {
      if (!personOf(askedBy) || isAway(askedBy)) continue;
      const theirs = work.filter((w) => w.every && w.askedBy === askedBy && w.stands !== 'on_hold' && !isAway(w.doer));
      const today_ = theirs.map((w) => ({ w, said: w.updates.filter((u) => u.by === w.doer && dayIn(new Date(u.on)).getTime() === today.getTime()).map((u) => u.says) }));
      if (!today_.some((x) => x.said.length) || theirs.some((w) => w.updates.some((u) => u.by === 'groundwork' && dayIn(new Date(u.on)).getTime() === today.getTime()))) continue;
      const quiet = [...new Set(today_.filter((x) => !x.said.length).map((x) => first(x.w.doer)))];
      const text = [`Hi ${first(askedBy)}. Here is what your team told me today.`, ...today_.flatMap((x) => x.said.map((s) => `- ${whole(s)}`)), ...(quiet.length ? [`${listed(quiet)} ${quiet.length === 1 ? 'has' : 'have'} not answered today.`] : []), 'Ask me anything about it, or tell me if you want a different question asked.'].join('\n');
      if (!(await send(askedBy, text, 'What your team said today', true))) continue;
      await aWordOnTheWork(prisma, theirs[0], { on: now.toISOString(), by: 'groundwork', says: `${first(askedBy)} was told what the team said today.` });
      run.told.push(askedBy);
    }
    /* Its day has passed, the person was asked and has not said: whoever asked for it is told once, so they are not surprised later. */
    const silent = work.filter((w) => w.dueAt && w.dueAt < today && w.stands !== 'on_hold' && !isAway(w.doer) && w.lastFollowedUpAt && dayIn(new Date(w.lastFollowedUpAt)) < today
      && !w.updates.some((u) => new Date(u.on) > new Date(w.lastFollowedUpAt!)) && !w.updates.some((u) => u.by === 'groundwork'));
    for (const askedBy of new Set(silent.map((w) => w.askedBy))) {
      if (!personOf(askedBy) || isAway(askedBy)) continue;
      const theirs = silent.filter((w) => w.askedBy === askedBy);
      const text = `${first(askedBy)}, I asked and have not heard back about ${theirs.length === 1 ? 'this' : 'these'}, and the day has passed.\n${theirs.map((w) => `- ${first(w.doer)} was asked this. ${whole(w.what)} It was due on ${daySaid(w.dueAt!)}.`).join('\n')}\nTell me if you want to give more time, ask somebody else, or speak to them yourself.`;
      if (!(await send(askedBy, text, 'I have not heard back about something you asked for'))) continue;
      for (const w of theirs) await aWordOnTheWork(prisma, w, { on: now.toISOString(), by: 'groundwork', says: `Groundwork asked ${first(w.doer)} about this after its day passed, heard nothing, and told ${first(askedBy)}.` });
      run.told.push(askedBy);
    }
  }
  return run;
}
