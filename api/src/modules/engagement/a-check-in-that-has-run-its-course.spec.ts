import { anEmailAsRead } from './an-email-as-it-is-read-for-specs';
import { aFoldedItemIsOnNoList } from '../prisma/a-folded-item-is-on-no-list';
/**
 * A CHECK-IN THAT HAS RUN ITS COURSE, AS THE LEAD READS IT IN HER MORNING (Hafsah's list, gap B).
 *
 * Read as Wanjiru reads it: the morning message and her email, built through theDirectMorningFor, for a check-in nobody has answered in
 * three weeks, one whose items are all done, and one still in use, which says nothing about ending.
 */
import { theDirectMorningFor, theParagraph } from './the-direct-morning';
import { theMorningByEmail } from './the-morning-by-email';
import { nobodyAnsweredTheLastThree } from './a-check-in-that-has-run-its-course';
import { theSessionAndItsCount } from '../grounds/this-sessions-count';
import { CLOSED_BY_THE_CLOCK } from '../../common/closed-by-the-clock';

const NOW = new Date('2026-12-10T07:00:00Z');
const DAY = 86_400_000;

function aWorld(o: { label: string; answeredIn: number[]; items: { stage: string | null; mergedIntoId?: string | null }[]; status?: string }) {
  const ground = {
    id: 'g-1', label: o.label, organizationId: 'org-1', initiatorId: 'u-wanjiru', kindOfWork: 'operations', scenario: 'WORKPLAN', workingDays: null, overWhatsApp: true,
    cadence: 'WEEKLY', cadenceDays: null, status: o.status ?? 'ACTIVE',
    participants: [
      { id: 'pa-w', userId: 'u-wanjiru', partyType: 'INITIATOR', nameGiven: null, managingOnly: false, leftAt: null, joinedAt: null, user: { firstName: 'Wanjiru', lastName: 'Kamau' } },
      { id: 'pa-o', userId: 'u-otieno', partyType: 'PARTICIPANT', nameGiven: null, managingOnly: false, leftAt: null, joinedAt: null, user: { firstName: 'Otieno', lastName: 'Ouma' } },
      { id: 'pa-a', userId: 'u-akinyi', partyType: 'PARTICIPANT', nameGiven: null, managingOnly: false, leftAt: null, joinedAt: null, user: { firstName: 'Akinyi', lastName: 'Njeri' } },
    ],
  };
  /* Five weekly rounds: 1 to 4 over, 5 opened this morning and not answered yet. */
  const checkIns: any[] = [];
  for (let n = 1; n <= 5; n += 1) {
    const opened = new Date(NOW.getTime() - (5 - n) * 7 * DAY);
    for (const pid of ['pa-o', 'pa-a']) {
      const answered = o.answeredIn.includes(n) && pid === 'pa-o';
      checkIns.push({
        id: `ci-${pid}-${n}`, groundId: 'g-1', participantId: pid, sessionNumber: n, isSetup: false, availableFrom: opened, createdAt: opened,
        status: n === 5 ? (answered ? 'IN_PROGRESS' : 'NOT_STARTED') : 'COMPLETED', startedAt: answered ? new Date(opened.getTime() + 3600_000) : null, completedAt: n === 5 ? null : new Date(opened.getTime() + 6 * DAY),
        closedReason: n === 5 || answered ? null : CLOSED_BY_THE_CLOCK, turns: answered ? [{ id: `t-${n}`, createdAt: new Date(opened.getTime() + 3600_000) }] : [],
      });
    }
  }
  return {
    /* With its check-ins where they are asked for, as the database gives them (the round's one count reads them so). */
    ground: { findUnique: async (args: any) => (args?.select?.checkIns ? { ...ground, checkIns } : ground) },
    checkIn: { findMany: async ({ where }: any) => checkIns.filter((c) => c.groundId === where.groundId) },
    /* A folded item is left off every list by the one rule on the database client (prisma/a-folded-item-is-on-no-list.ts), run here as Prisma runs it. */
    workItem: { findMany: async (args: any) => (aFoldedItemIsOnNoList({ model: 'WorkItem', action: 'findMany', args }).args.where ? o.items.filter((i) => !i.mergedIntoId) : o.items).map((i) => ({ kind: 'task', name: 'An item', dueAt: null, ownerParticipantId: null, mergedIntoId: null, ...i })) },
  } as any;
}

async function theMorningOf(o: Parameters<typeof aWorld>[0]) {
  const m = await theDirectMorningFor(aWorld(o), { groundId: 'g-1', leadUserId: 'u-wanjiru', board: null, now: NOW });
  return { message: theParagraph([m!], 4000).text, email: anEmailAsRead(theMorningByEmail('Wanjiru', [m!], 'https://app.test/b')) };
}

describe('a check-in that has run its course, in the lead’s morning', () => {
  it('nobody has answered in its last three weeks: the morning says so and offers the step', async () => {
    const { message, email } = await theMorningOf({ label: 'Market stalls, weekly', answeredIn: [1], items: [] });
    const line = 'Nobody has answered "Market stalls, weekly" for three weeks. If it is no longer needed, you can end it on the People page, or tell me who should be asked instead.';
    /* Each thing that needs her has its number, in the message and the email alike (the 19 December demo recording, issue 8). */
    expect(message).toContain(`Needs you today: 1. ${line}`);
    const toDo = email.lines.slice(email.lines.indexOf('Do today') + 1).join(' ');
    expect(email.lines).toContain('Do today');
    expect(toDo).toContain('Market stalls, weekly');
    expect(toDo).toMatch(/for three weeks/);
    expect(toDo).toMatch(/end it|who should be asked instead/);
  });

  it('somebody is answering today’s round after three quiet ones: it is in use again, so nothing is said about ending it', async () => {
    const { message } = await theMorningOf({ label: 'Market stalls, weekly', answeredIn: [1, 5], items: [] });
    expect(message).not.toContain('Nobody has answered');
  });

  it('everything it set out to track is done: the morning says so and offers the step', async () => {
    const { message } = await theMorningOf({ label: 'Site supervisors, weekly', answeredIn: [1, 2, 3, 4], items: [{ stage: 'Done' }, { stage: 'Done' }, { stage: 'In progress', mergedIntoId: 'x' }] });
    expect(message).toContain('Everything "Site supervisors, weekly" set out to track is done. You can end it on the People page, or keep it running if there is more to come.');
  });

  it('a check-in still in use says nothing about ending it, and nothing is ended', async () => {
    const answered = await theMorningOf({ label: 'Market stalls, weekly', answeredIn: [1, 2, 3, 4], items: [{ stage: 'Done' }, { stage: 'In progress' }] });
    expect(answered.message).not.toMatch(/end it|Nobody has answered|set out to track/);
    /* One answer in the last three rounds is enough: it is still in use. */
    const once = await theMorningOf({ label: 'Market stalls, weekly', answeredIn: [3], items: [] });
    expect(once.message).not.toMatch(/end it|Nobody has answered/);
    /* Already over: nothing to suggest. */
    const over = await theMorningOf({ label: 'Market stalls, weekly', answeredIn: [], items: [], status: 'STALLED' });
    expect(over.message).not.toMatch(/end it|Nobody has answered/);
  });

  it('a round still open today is not counted against them, and fewer than three rounds over says nothing', () => {
    /* Read as the one count of the round reads it (theSessionAndItsCount), from the same rows. */
    const s = (n: number, status: string, closedReason: string | null = CLOSED_BY_THE_CLOCK) => ({ id: `c-${n}`, participantId: 'p', sessionNumber: n, status, closedReason, availableFrom: new Date(NOW.getTime() - (4 - n) * 7 * DAY), createdAt: new Date(NOW.getTime() - (4 - n) * 7 * DAY), turns: [] });
    const round = (rows: any[]) => theSessionAndItsCount({ sent: null, participants: [{ id: 'p', userId: 'u-p', partyType: 'PARTICIPANT' }], checkIns: rows, cadence: 'WEEKLY' }, { now: NOW });
    expect(nobodyAnsweredTheLastThree(round([s(1, 'COMPLETED'), s(2, 'COMPLETED'), s(3, 'NOT_STARTED', null)]))).toBe(false);
    expect(nobodyAnsweredTheLastThree(round([s(1, 'COMPLETED'), s(2, 'COMPLETED'), s(3, 'COMPLETED')]))).toBe(true);
  });
});
