import { theSessionThatOpensThisMorningIsMade, theirOpeningThisMorning, theyAnsweredTheOneBeforeIt } from './one-conversation-a-week';
import { sendTheDirectMorningTo } from '../engagement/the-leads-daily-nudge';
import * as theMorning from '../engagement/the-direct-morning';
import * as theOpening from '../conversation/the-one-thing-today';
import { GroundsCron } from './grounds.cron';
import { theSessionsNobodyOpened } from './a-session-nobody-opened';

/**
 * A LEAD WHO MISSED LAST WEEK HAS THIS WEEK'S QUESTION IN THEIR SUMMARY (the Busara sweep: Jabali, 16 November; Rafiki, 30 November and
 * 7 December). The summary goes at 04:00 UTC, seven in Nairobi. This week's session was made when last week's closed, at 05:00, so the summary
 * had nothing to carry and the opening went on its own at 05:15.
 */
const SUMMARY = new Date('2026-11-16T04:00:00Z'); // a Monday
const OPENS = new Date('2026-11-16T05:00:00Z');

function world(last: Partial<any> = {}) {
  const lead = { id: 'p-jabali', userId: 'u-jabali', partyType: 'PARTICIPANT', managingOnly: false, cameThroughTheLink: false };
  const ground = {
    id: 'g1', label: 'Weekly FARM team check-in', brief: null, scenario: null, overWhatsApp: true, cadence: 'WEEKLY', cadenceDays: [1], cadenceAnchorDay: 1, workingDays: [1, 2, 3, 4, 5],
    startsAt: new Date('2026-10-01T00:00:00Z'), createdAt: new Date('2026-10-01T00:00:00Z'), organizationId: `o-${Math.random()}`, participants: [{ userId: 'u-imara', partyType: 'INITIATOR', managingOnly: true }, lead],
  };
  const row = (r: any) => ({ groundId: 'g1', participantId: lead.id, status: 'NOT_STARTED', sessionReadyNotifiedAt: null, openedAnnouncedAt: null, createdAt: new Date('2026-11-09T05:00:00Z'), participant: lead, ground, turns: [], ...r });
  const told = new Date('2026-11-09T05:15:00Z');
  const rows: any[] = [row({ id: 'last-week', sessionNumber: 6, availableFrom: new Date('2026-11-09T05:00:00Z'), sessionReadyNotifiedAt: told, openedAnnouncedAt: told, ...last })];
  const settings = new Map<string, any>();
  const tables: any = {
    organization: { findUnique: jest.fn(async () => ({ timeZone: 'Africa/Nairobi' })) },
    platformSetting: {
      findUnique: jest.fn(async ({ where }: any) => (where.key.startsWith('engagement.once.') ? (settings.has(where.key) ? { value: settings.get(where.key) } : null) : { value: { at: '2026-10-01T00:00:00Z' } })),
      create: jest.fn(async ({ data }: any) => { settings.set(data.key, data.value); return data; }),
    },
    user: { findMany: jest.fn(async (a: any) => (a?.where?.id?.in ?? []).map((id: string) => ({ id, passwordHash: 'set', googleId: null, welcomeCardSeenAt: null }))) },
    organizationMembership: { findMany: jest.fn(async () => []) },
    checkIn: {
      findMany: jest.fn(async ({ where }: any) => rows.filter((r) => (!where.id || r.id === where.id) && r.status === (where.status ?? r.status)
        && (!('sessionReadyNotifiedAt' in where) || (!r.sessionReadyNotifiedAt && !r.openedAnnouncedAt))
        && (!where.availableFrom?.lte || r.availableFrom <= where.availableFrom.lte)
        && (!where.OR || where.OR.some((o: any) => (o.availableFrom === null ? r.availableFrom === null : r.availableFrom <= o.availableFrom.lte))))),
      findFirst: jest.fn(async ({ where }: any) => rows.find((r) => r.sessionNumber === where.sessionNumber && r.turns.some((t: any) => t.role === 'PERSON' && t.createdAt >= where.turns.some.createdAt.gte)) ?? null),
      update: jest.fn(async ({ where, data }: any) => Object.assign(rows.find((r) => r.id === where.id), data)),
    },
    ground: { findFirst: jest.fn(async () => ({ id: 'g-0', organizationId: ground.organizationId })) },
  };
  /* Every other table is there and empty. */
  const prisma: any = new Proxy(tables, { get: (t: any, k) => (k in t ? t[k] : new Proxy({}, { get: () => async () => null })) });
  const makeTheNext = jest.fn(async (_g: string, _p: string, n: number) => { if (!rows.some((r) => r.sessionNumber === n + 1)) rows.push(row({ id: 'this-week', sessionNumber: n + 1, availableFrom: OPENS })); });
  return { prisma, rows, makeTheNext, who: { userId: lead.userId, organizationId: ground.organizationId } };
}

describe('the summary of a lead who missed last week', () => {
  it('finds this week\'s session, made on time for it, and last week\'s stays open until its round closes', async () => {
    const w = world();
    const closing = await theSessionThatOpensThisMorningIsMade(w.prisma, w.makeTheNext, w.who, SUMMARY);
    expect(closing).toEqual(['last-week']);
    expect((await theirOpeningThisMorning(w.prisma, w.who, SUMMARY, closing))?.checkInId).toBe('this-week');
    expect(w.rows.find((r) => r.id === 'last-week').status).toBe('NOT_STARTED');
  });

  it('never carries last week\'s in its place, where that one was never announced either', async () => {
    const w = world({ sessionReadyNotifiedAt: null, openedAnnouncedAt: null });
    const closing = await theSessionThatOpensThisMorningIsMade(w.prisma, w.makeTheNext, w.who, SUMMARY);
    expect((await theirOpeningThisMorning(w.prisma, w.who, SUMMARY, closing))?.checkInId).toBe('this-week');
  });

  it('on a day no round closes, nothing is made early', async () => {
    const w = world();
    const wednesday = new Date('2026-11-11T04:00:00Z');
    expect(await theSessionThatOpensThisMorningIsMade(w.prisma, w.makeTheNext, w.who, wednesday)).toEqual([]);
    expect(w.makeTheNext).not.toHaveBeenCalled();
  });

  it('the clock still closes last week\'s at its own hour', async () => {
    const w = world();
    const released = new Date('2026-10-01T00:00:00Z');
    expect(await theSessionsNobodyOpened(w.prisma, SUMMARY, released)).toEqual([]);
    expect((await theSessionsNobodyOpened(w.prisma, OPENS, released)).map((s) => [s.checkInId, s.closesAt.toISOString()])).toEqual([['last-week', OPENS.toISOString()]]);
  });

  it('where they answer in last week\'s before it closes, this week\'s is still to be asked', async () => {
    const w = world();
    const thisWeek = { participantId: 'p-jabali', sessionNumber: 7 };
    expect(await theyAnsweredTheOneBeforeIt(w.prisma, thisWeek, OPENS)).toBe(false);
    w.rows[0].turns.push({ role: 'PERSON', createdAt: new Date('2026-11-16T04:30:00Z') });
    expect(await theyAnsweredTheOneBeforeIt(w.prisma, thisWeek, OPENS)).toBe(true);
  });
});

describe('the morning itself', () => {
  let spies: jest.SpyInstance[] = [];
  beforeEach(() => {
    spies = [
      jest.spyOn(theMorning, 'theDirectMorningFor').mockImplementation(async () => ({ groundId: 'g-0', label: 'Kisumu study', parts: [{ key: 'needsYou', heading: 'What needs you today', lead: 'Needs you today:', lines: [{ text: 'Neema needs your yes on the budget.', rank: 2 }] }], keptInTheApp: false }) as any),
      jest.spyOn(theOpening, 'aTeamMembersOpeningFor').mockImplementation(async () => ({ text: 'How many farmers are still to visit?' }) as any),
    ];
  });
  afterEach(() => spies.forEach((s) => s.mockRestore()));

  const jabali = { email: 'jabali@x.test', phoneNumber: '+254700000101' };
  async function theMorningOf(w: ReturnType<typeof world>) {
    const sent: string[] = [];
    const doors: any = {
      prisma: w.prisma, frontendUrl: 'https://app.test', board: { get: async () => ({}) }, prepareTheOpening: async () => null, makeTheNextSession: w.makeTheNext, email: {},
      whatsapp: { isEnabled: async () => true, hasSaidStop: async () => false, sendFor: async (_o: string, _t: string, text: string) => { sent.push(text); return { sent: true }; } },
    };
    await sendTheDirectMorningTo(doors, { ...w.who, grounds: [{ id: 'g-0', scenario: 'ACCOUNTABILITY_LOOP' }] } as any, { firstName: 'Jabali', ...jabali }, SUMMARY, { onlyAt7: true });
    return sent;
  }
  /** What the opening sweep does at a quarter past five, and whether the opening is still marked as told. */
  async function theSweepAfter(w: ReturnType<typeof world>) {
    const emit = jest.fn();
    const cron: any = new GroundsCron(w.prisma, {} as any, { get: () => '' } as any, { emit } as any, {} as any, {} as any, {} as any);
    cron.logger = { log: jest.fn(), warn: jest.fn(), error: jest.fn() };
    const session = w.rows.find((r) => r.id === 'this-week');
    w.prisma.checkIn.findMany.mockImplementationOnce(async () => [{ ...session, participant: { ...session.participant, email: jabali.email, ground: session.ground } }]);
    await cron.announceOpenedSessions(new Date('2026-11-16T06:30:00Z'));
    return session;
  }

  it('one message: the summary asks this week\'s question, and its opening is not sent after it', async () => {
    const w = world();
    const sent = await theMorningOf(w);
    expect(sent).toHaveLength(1);
    expect(sent[0]).toContain('Your own check-in “Weekly FARM team check-in” is open today. How many farmers are still to visit? Reply here to answer it.');
    const session = await theSweepAfter(w);
    expect(session.sessionReadyNotifiedAt).toEqual(SUMMARY);
    expect(session.openedAnnouncedAt).not.toBeNull();
  });

  it('and where they replied while last week\'s was still open, this week\'s is opened to them another day', async () => {
    const w = world();
    await theMorningOf(w);
    w.rows[0].turns.push({ role: 'PERSON', createdAt: new Date('2026-11-16T04:30:00Z') });
    expect((await theSweepAfter(w)).sessionReadyNotifiedAt).toBeNull();
  });
});
