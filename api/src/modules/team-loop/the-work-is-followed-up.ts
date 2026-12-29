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

/** Whether one piece of work needs a word from the person doing it today, and why. */
export function whyAskToday(w: Pick<WorkAskedFor, 'dueAt' | 'stands' | 'askedOn' | 'lastFollowedUpAt' | 'updates'>, today: Date, dayIn: (d: Date) => Date): 'due' | 'late' | 'quiet' | null {
  if (w.stands === 'on_hold') return null;
  const heard = w.updates.length ? dayIn(new Date(w.updates[w.updates.length - 1].on)) : dayIn(w.askedOn);
  const asked = w.lastFollowedUpAt ? dayIn(new Date(w.lastFollowedUpAt)) : null;
  const last = asked && asked > heard ? asked : heard;
  if (last.getTime() >= today.getTime()) return null;
  if (w.dueAt && daysBetween(w.dueAt, today) > 0) return workingDaysSince(last, today) >= 1 ? 'late' : null;
  if (w.dueAt && w.dueAt.getTime() <= nextWorkingDay(today).getTime()) return 'due';
  return workingDaysSince(last, today) >= QUIET_FOR_WORK ? 'quiet' : null;
}

const bare = (t: string) => t.trim().replace(/[.!]+$/, '');

export function theFollowUpSaid(a: { first: string; items: { what: string; askedBy: string; dueAt: Date | null; why: 'due' | 'late' | 'quiet' }[]; today: Date }): string {
  const day = (x: { dueAt: Date | null; why: string }) => (!x.dueAt ? '' : x.why === 'late' ? `, which was due on ${daySaid(x.dueAt)}` : x.dueAt.getTime() === a.today.getTime() ? ', which is due today' : x.dueAt.getTime() < nextWorkingDay(a.today).getTime() + 1 && x.why === 'due' ? `, which is due on ${daySaid(x.dueAt)}` : '');
  const from = [...new Set(a.items.map((x) => x.askedBy))];
  if (a.items.length === 1) return `Hi ${a.first}. How is this going for ${from[0]}${day(a.items[0])}? ${bare(a.items[0].what)}. If anything is in your way, tell me and I will help or let ${from[0]} know.`;
  return `Hi ${a.first}. How are these going for ${listed(from)}?\n${a.items.map((x, i) => `${i + 1}. ${bare(x.what)}${day(x)}.`).join('\n')}\nOne line on each is enough. If anything is in your way, tell me and I will help or let ${listed(from)} know.`;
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
    const send = async (id: string, text: string, subject: string): Promise<boolean> => {
      const p = personOf(id);
      if (!p) return false;
      const key = `work-asked:${id}:${today.toISOString().slice(0, 10)}`;
      if (p.phone && (await ports.whatsapp.send({ organizationId, phone: p.phone, text, kind: 'team-nudge', sendKey: key }).catch(() => ({ sent: false }))).sent) return true;
      return p.email ? ports.email.send({ organizationId, to: p.email, subject, text, replyTo: (await ports.replyTo?.(organizationId)) ?? '', askKey: key }).then((r: any) => r !== 'suppressed' && r !== false, () => false) : false;
    };
    for (const doer of new Set(work.map((w) => w.doer))) {
      if (!personOf(doer) || isAway(doer)) continue;
      const theirs = work.filter((w) => w.doer === doer).map((w) => ({ w, why: whyAskToday(w, today, dayIn) })).filter((x) => x.why);
      if (!theirs.length) continue;
      const text = theFollowUpSaid({ first: first(doer), today, items: theirs.map(({ w, why }) => ({ what: w.what, askedBy: first(w.askedBy), dueAt: w.dueAt, why: why! })) });
      if (!(await send(doer, text, 'How is this going?'))) continue;
      await prisma.commitment.updateMany({ where: { id: { in: theirs.map((x) => x.w.id) } }, data: { lastFollowedUpAt: now } });
      run.asked.push(doer);
    }
    /* Its day has passed, the person was asked and has not said: whoever asked for it is told once, so they are not surprised later. */
    const silent = work.filter((w) => w.dueAt && w.dueAt < today && w.stands !== 'on_hold' && !isAway(w.doer) && w.lastFollowedUpAt && dayIn(new Date(w.lastFollowedUpAt)) < today
      && !w.updates.some((u) => new Date(u.on) > new Date(w.lastFollowedUpAt!)) && !w.updates.some((u) => u.by === 'groundwork'));
    for (const askedBy of new Set(silent.map((w) => w.askedBy))) {
      if (!personOf(askedBy) || isAway(askedBy)) continue;
      const theirs = silent.filter((w) => w.askedBy === askedBy);
      const text = `${first(askedBy)}, I asked and have not heard back about ${theirs.length === 1 ? 'this' : 'these'}, and the day has passed.\n${theirs.map((w) => `- ${first(w.doer)}: ${bare(w.what)}, due on ${daySaid(w.dueAt!)}.`).join('\n')}\nTell me if you want to give more time, ask somebody else, or speak to them yourself.`;
      if (!(await send(askedBy, text, 'I have not heard back about something you asked for'))) continue;
      for (const w of theirs) await aWordOnTheWork(prisma, w, { on: now.toISOString(), by: 'groundwork', says: `Groundwork asked ${first(w.doer)} about this after its day passed, heard nothing, and told ${first(askedBy)}.` });
      run.told.push(askedBy);
    }
  }
  return run;
}
