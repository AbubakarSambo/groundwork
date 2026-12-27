import { usersWhoBelongAtHome } from '../participants/users-who-belong-at-home-for-specs';
import { Logger } from '@nestjs/common';
import { ReportsService } from './reports.service';
import { ReportsController } from './reports.controller';
import {
  isThisSessionReleased, releasedSessionsOf, theLatestReleasedSession, withThisSessionReleased,
  whatReleasingThisSessionDoes, thisSessionIsNotSharedYet, youAreReadingAnEarlierSession,
} from './each-sessions-picture-is-released-on-its-own';

/**
 * DECISION 76, ITEM 4 (2 October 2026): EACH SESSION'S TEAM PICTURE IS RELEASED ON ITS OWN.
 *
 * Found by the review of "Sales team, Q3": the report was released once, for the whole check-in, so
 * Amani kept reading it as it grew into session 2 while session 2 had not been shared. Here two
 * sessions have been answered and only the first is released. Every reader reads the report, each
 * session's report and the rounds, as served; then the lead releases session 2 and they read again.
 *
 * What the team's picture of each session says is marked TEAM-ONE and TEAM-TWO; a person's own line
 * from session 2 is marked AMANI-OWN-TWO, which is hers to read whatever is released.
 */

const at = (d: string) => new Date(`2026-09-${d}T18:00:00Z`);

function aCheckIn(kind: 'sales' | 'review') {
  const sales = kind === 'sales';
  const participants = sales
    ? [
      { id: 'p-lead', userId: 'u-lead', partyType: 'INITIATOR', managingOnly: false, email: 'wairimu@sales.test', createdAt: at('01'), nameGiven: null, organisationGiven: null, roleAsDescribed: null, remitAsGiven: null, soloArtifact: null, user: { firstName: 'Wairimu', lastName: 'Kamau', email: 'wairimu@sales.test' } },
      { id: 'p-amani', userId: 'u-amani', partyType: 'PARTICIPANT', managingOnly: false, email: 'amani@sales.test', createdAt: at('02'), nameGiven: null, organisationGiven: null, roleAsDescribed: null, remitAsGiven: null, soloArtifact: null, user: { firstName: 'Amani', lastName: 'Otieno', email: 'amani@sales.test' } },
      { id: 'p-brian', userId: 'u-brian', partyType: 'PARTICIPANT', managingOnly: false, email: 'brian@sales.test', createdAt: at('03'), nameGiven: null, organisationGiven: null, roleAsDescribed: null, remitAsGiven: null, soloArtifact: null, user: { firstName: 'Brian', lastName: 'Mwangi', email: 'brian@sales.test' } },
    ]
    : [
      { id: 'p-lead', userId: 'u-lead', partyType: 'INITIATOR', managingOnly: false, email: 'wairimu@sales.test', createdAt: at('01'), nameGiven: null, organisationGiven: null, roleAsDescribed: null, remitAsGiven: null, soloArtifact: null, user: { firstName: 'Wairimu', lastName: 'Kamau', email: 'wairimu@sales.test' } },
      { id: 'p-amani', userId: 'u-amani', partyType: 'PARTICIPANT', managingOnly: false, email: 'amani@sales.test', createdAt: at('02'), nameGiven: null, organisationGiven: null, roleAsDescribed: null, remitAsGiven: null, soloArtifact: null, user: { firstName: 'Amani', lastName: 'Otieno', email: 'amani@sales.test' } },
    ];
  const report: any = {
    id: 'r1', groundId: 'g1', createdAt: at('15'), updatedAt: at('29'),
    sharedPicture: 'TEAM-TWO-PICTURE The Tuskys order slipped a week.',
    theOpening: 'TEAM-TWO-OPENING Two shops are signed.',
    agreements: ['TEAM-TWO-AGREED Two shops are signed.'],
    divergences: [{ topic: 'TEAM-TWO-DIFFERENCE When the fridge arrives.', positions: [] }],
    centralQuestion: 'TEAM-TWO-QUESTION What would bring the fridge forward?',
    findings: [{ text: 'TEAM-TWO-FINDING The fridge is late.' }],
    engagement: null, inferences: null, finalSynthesis: null, overTime: null, theJudgement: null, direction: null,
    releasedAt: at('15'), releasedSessions: [1],
  };
  const rounds: Record<number, any> = {
    1: { sessionNumber: 1, sharedPicture: 'TEAM-ONE-PICTURE Nothing is signed yet.', agreements: ['TEAM-ONE-AGREED The target is 12 shops.'], divergences: [], centralQuestion: 'TEAM-ONE-QUESTION Which shops come first?', takenAt: at('15'), amendedAt: null, amendedNote: null, finding: null },
    2: { sessionNumber: 2, sharedPicture: 'TEAM-TWO-PICTURE The Tuskys order slipped a week.', agreements: ['TEAM-TWO-AGREED Two shops are signed.'], divergences: [{ topic: 'TEAM-TWO-DIFFERENCE When the fridge arrives.', positions: [] }], centralQuestion: 'TEAM-TWO-QUESTION What would bring the fridge forward?', takenAt: at('29'), amendedAt: null, amendedNote: null, finding: null },
  };
  const ground: any = {
    id: 'g1', organizationId: 'org1', initiatorId: 'u-lead', createdByUserId: 'u-grace',
    scenario: sales ? 'OKR_ALIGNMENT' : 'PIP', cadence: 'WEEKLY', brief: null, label: sales ? 'Sales team, Q3' : 'Amani, the next 60 days',
    status: 'ACTIVE', approvedById: null, peersVisibleToEachOther: null, whoSeesTargets: 'EVERYBODY', timelineDays: 84, runsUntilEnded: false,
    groundAuditLog: null, participants, report, objectives: [],
  };
  const checkIns = participants.filter((p) => p.id !== 'p-lead').flatMap((p) => [1, 2].map((n) => ({
    id: `c-${p.id}-${n}`, participantId: p.id, sessionNumber: n, status: 'COMPLETED', isSetup: false, completedAt: at(n === 1 ? '15' : '29'),
  })));
  const entries = [
    { participantId: 'p-amani', session: 1, text: 'AMANI-OWN-ONE I visited four shops.' },
    { participantId: 'p-amani', session: 2, text: 'AMANI-OWN-TWO I signed Tuskys Westgate.' },
    ...(sales ? [
      { participantId: 'p-brian', session: 1, text: 'BRIAN-ONE I called Naivas.' },
      { participantId: 'p-brian', session: 2, text: 'BRIAN-TWO Naivas Karen wants a sample fridge.' },
    ] : []),
  ].map((e) => ({ ...e, type: 'PROGRESS', disputedAt: null, recallBased: false, anchoredOrigin: null, dimensionThreadKey: null, confirmedAt: null, anchoredDocumentId: null, checkIn: { sessionNumber: e.session } }));
  return { ground, report, rounds, checkIns, entries };
}

/** Whether a row matches the parts of a `where` this read uses. */
function matches(e: any, where: any): boolean {
  if (!where) return true;
  if (where.OR) return where.OR.some((w: any) => matches(e, w)) && matches(e, { ...where, OR: undefined });
  if (where.participantId?.in && !where.participantId.in.includes(e.participantId)) return false;
  if (typeof where.participantId === 'string' && where.participantId !== e.participantId) return false;
  const s = where.checkIn?.sessionNumber;
  if (typeof s === 'number' && e.session !== s) return false;
  if (s?.lte !== undefined && !(e.session <= s.lte)) return false;
  if (s?.in && !s.in.includes(e.session)) return false;
  return true;
}

function serviceFor(kind: 'sales' | 'review') {
  const w = aCheckIn(kind);
  const none = { findMany: async () => [], findFirst: async () => null, findUnique: async () => null, count: async () => 0, aggregate: async () => ({ _max: {} }), update: async () => null, updateMany: async () => ({ count: 0 }), create: async () => null, upsert: async () => null };
  const users: Record<string, any> = {
    'u-lead': { id: 'u-lead', role: 'ADMIN', organizationId: 'org1', isActive: true, firstName: 'Wairimu', lastName: 'Kamau' },
    'u-amani': { id: 'u-amani', role: 'MEMBER', organizationId: 'org1', isActive: true },
    'u-brian': { id: 'u-brian', role: 'MEMBER', organizationId: 'org1', isActive: true },
    /* An admin who only reads, and the admin who set the check-in up for Wairimu. */
    'u-juma': { id: 'u-juma', role: 'ADMIN', organizationId: 'org1', isActive: true },
    'u-grace': { id: 'u-grace', role: 'ADMIN', organizationId: 'org1', isActive: true },
  };
  const prisma: any = new Proxy({
    /* A fresh copy on every read, as the database gives one: a read must not change what the next reads. */
    /* The check-ins come with the check-in where they are asked for, as the database gives them (the round's one count reads them so). */
    ground: { ...none, findUnique: async (args: any) => structuredClone({ ...w.ground, report: w.report, ...(args?.select?.checkIns ? { checkIns: w.checkIns } : {}) }), findFirst: async ({ where }: any) => (where?.id === 'g1' && (!where.organizationId || where.organizationId === 'org1') ? structuredClone({ ...w.ground, report: w.report }) : null), update: async ({ data }: any) => Object.assign(w.ground, data) },
    report: { ...none, findUnique: async () => w.report, update: jest.fn(async ({ data }: any) => Object.assign(w.report, data)) },
    reportRound: {
      ...none,
      findUnique: async ({ where }: any) => w.rounds[where.groundId_sessionNumber.sessionNumber] ?? null,
      findMany: async () => Object.values(w.rounds),
    },
    checkIn: {
      ...none,
      findMany: async ({ where }: any = {}) => w.checkIns.filter((c) => !where?.participantId || c.participantId === where.participantId),
      count: async () => 1,
      aggregate: async () => ({ _max: { sessionNumber: 2 } }),
    },
    recordEntry: { ...none, findMany: async ({ where }: any) => w.entries.filter((e) => matches(e, where)) },
    ...usersWhoBelongAtHome({ ...none, findUnique: async ({ where }: any) => users[where.id] ?? null }),
  } as any, { get: (t: any, k: string) => (typeof k === 'string' && !k.startsWith('$') ? (t[k] ??= { ...none }) : t[k]) });
  const svc = Object.create(ReportsService.prototype) as any;
  svc.prisma = prisma;
  svc.logger = new Logger('test');
  svc.config = { get: () => false };
  svc.grounds = {
    getSessionProgress: async () => ({ completed: 2, total: 2, missingParticipantIds: [], declinedParticipantIds: [] }),
    isSessionReadyForReport: async () => true,
  };
  svc.usage = { emit: async () => undefined };
  svc.tellThemTheReportIsReady = jest.fn(async () => ({ attempted: 0, failed: 0 }));
  svc.wordTheReadsFor = jest.fn(async () => []);
  svc.generatePostReportGuides = jest.fn(async () => undefined);
  return { svc: svc as ReportsService, controller: new ReportsController(svc), w };
}

/** Everything one reader is sent: the whole report, each session's report, and the rounds. */
async function everythingSentTo(svc: ReportsService, userId: string) {
  const tryIt = async (f: () => Promise<any>) => { try { return await f(); } catch (e: any) { return { refused: e?.constructor?.name ?? 'Error' }; } };
  const whole: any = await tryIt(() => svc.get('g1', userId, 'org1'));
  const one: any = await tryIt(() => svc.sessionReport('g1', 1, userId, 'org1'));
  const two: any = await tryIt(() => svc.sessionReport('g1', 2, userId, 'org1'));
  const rounds: any = await tryIt(() => svc.rounds('g1', userId, 'org1'));
  return { whole, one, two, rounds, all: JSON.stringify({ whole, one, two, rounds }) };
}

const SESSION_TWO_OF_THE_TEAM = /TEAM-TWO|BRIAN-TWO/;

describe('the rule, as plain functions', () => {
  it('a session is released only once it is in the list, and an old row with no list reads as before', () => {
    const r = { releasedAt: at('15'), releasedSessions: [1] };
    expect(isThisSessionReleased(r, 1)).toBe(true);
    expect(isThisSessionReleased(r, 2)).toBe(false);
    expect(isThisSessionReleased({ releasedAt: null, releasedSessions: [] }, 1)).toBe(false);
    expect(isThisSessionReleased({ releasedAt: at('15') }, 2)).toBe(true);
    expect(theLatestReleasedSession(r, 2)).toBe(1);
    expect(withThisSessionReleased(r, 2)).toEqual([1, 2]);
    expect(releasedSessionsOf({ releasedAt: at('15'), releasedSessions: [2, 1, 2] })).toEqual([1, 2]);
  });

  it('says plainly what is released and what is not', () => {
    expect(whatReleasingThisSessionDoes(2)).toBe("This shares the team's picture of check-in 2 with everyone in the check-in.");
    expect(thisSessionIsNotSharedYet(2)).toBe("The team's picture of check-in 2 is not shared yet.");
    expect(youAreReadingAnEarlierSession(1, 2)).toBe("You are reading the team's picture of check-in 1. The team's picture of check-in 2 is not shared yet.");
  });
});

describe('a sales check-in, two sessions answered, only session 1 released', () => {
  it('Amani, a participant, reads session 1’s picture and nothing of session 2’s, and her own session 2 line', async () => {
    const { svc } = serviceFor('sales');
    const read = await everythingSentTo(svc, 'u-amani');
    expect(read.all).not.toMatch(SESSION_TWO_OF_THE_TEAM);
    expect(read.whole.sharedPicture).toBe('TEAM-ONE-PICTURE Nothing is signed yet.');
    expect(read.whole.agreements).toEqual(['TEAM-ONE-AGREED The target is 12 shops.']);
    expect(read.whole.readingSession).toEqual({ sessionNumber: 1, saying: "You are reading the team's picture of check-in 1. The team's picture of check-in 2 is not shared yet." });
    expect(read.whole.teamPicture).toEqual({ shared: false, sessionNumber: 2, says: "The team's picture of check-in 2 is not shared yet." });
    expect(read.whole.releasedSessions).toEqual([1]);
    expect(read.whole).not.toHaveProperty('releaseThisSession');
    /* Session 1's own report, in full. */
    expect(read.one.released).toBe(true);
    expect(read.one.writtenPicture).toBe('TEAM-ONE-PICTURE Nothing is signed yet.');
    expect(JSON.stringify(read.one)).toMatch(/BRIAN-ONE/);
    /* Session 2's: her own words, and the plain sentence, nothing of the team's. */
    expect(read.two.released).toBe(false);
    expect(read.two.teamPicture).toEqual({ shared: false, sessionNumber: 2, says: "The team's picture of check-in 2 is not shared yet." });
    expect(JSON.stringify(read.two)).toMatch(/AMANI-OWN-TWO/);
    expect(read.two.writtenPicture).toBeFalsy();
    expect(read.rounds.rounds.map((r: any) => r.sessionNumber)).toEqual([1]);
  });

  it('Wairimu, the lead, reads everything as before, and is told what releasing would share', async () => {
    const { svc } = serviceFor('sales');
    const read = await everythingSentTo(svc, 'u-lead');
    expect(read.whole.sharedPicture).toBe('TEAM-TWO-PICTURE The Tuskys order slipped a week.');
    expect(read.whole.releaseThisSession).toEqual({ sessionNumber: 2, saying: "This shares the team's picture of check-in 2 with everyone in the check-in." });
    expect(read.whole).not.toHaveProperty('readingSession');
    expect(read.two.writtenPicture).toBe('TEAM-TWO-PICTURE The Tuskys order slipped a week.');
    expect(JSON.stringify(read.two)).toMatch(/BRIAN-TWO/);
    expect(read.two.releaseThisSession).toEqual({ sessionNumber: 2, saying: "This shares the team's picture of check-in 2 with everyone in the check-in." });
    expect(read.rounds.rounds.map((r: any) => r.sessionNumber)).toEqual([1, 2]);
  });

  it.each([['Juma, an admin who only reads', 'u-juma'], ['Grace, the admin who set it up', 'u-grace']])('%s reads as before', async (_who, userId) => {
    const { svc } = serviceFor('sales');
    const read = await everythingSentTo(svc, userId);
    expect(read.whole.sharedPicture).toBe('TEAM-TWO-PICTURE The Tuskys order slipped a week.');
    expect(read.two.writtenPicture).toBe('TEAM-TWO-PICTURE The Tuskys order slipped a week.');
    expect(read.rounds.rounds.map((r: any) => r.sessionNumber)).toEqual([1, 2]);
    /* Only the lead releases, so only the lead is told what releasing would share. */
    expect(read.whole).not.toHaveProperty('releaseThisSession');
  });

  it('Zainab, who looks after finance and is not in it, reads the shared picture by her duty, never one not shared or anybody\'s words, and nothing once she loses it', async () => {
    const { svc, controller, w } = serviceFor('sales');
    const db = (svc as any).prisma;
    const duties: any = { finance: 'u-zainab' };
    db.organizationSuite.findUnique = async () => ({ answers: duties });
    db.organizationMembership.findUnique = async () => ({ role: 'MEMBER', heldForASeat: false });
    w.ground.mode = 'SHARED';
    const readsAll = async () => {
      const got: any[] = [];
      for (const f of [() => controller.get('g1', 'u-zainab', 'org1'), () => controller.sessionReport('g1', 1, 'u-zainab', 'org1'), () => controller.sessionReport('g1', 2, 'u-zainab', 'org1'), () => controller.rounds('g1', 'u-zainab', 'org1')]) {
        got.push(await Promise.resolve().then(f as any).catch((e: any) => ({ refused: e?.constructor?.name })));
      }
      return got;
    };
    const [whole, one, two, rounds] = await readsAll();
    expect(whole.sharedPicture).toBe('TEAM-ONE-PICTURE Nothing is signed yet.');
    expect(one.writtenPicture).toBe('TEAM-ONE-PICTURE Nothing is signed yet.');
    expect(rounds.rounds.map((r: any) => r.sessionNumber)).toEqual([1]);
    expect(JSON.stringify(two)).toContain("The team's picture of check-in 2 is not shared yet.");
    expect(JSON.stringify([whole, one, two, rounds])).not.toMatch(/TEAM-TWO|BRIAN-|AMANI-OWN/);
    /* Kept private by its lead, or about a person, or the duty given to somebody else: nothing at all. */
    const nothing = async () => { for (const r of await readsAll()) expect(r.refused).toBeTruthy(); };
    w.ground.mode = 'PRIVATE'; await nothing();
    Object.assign(w.ground, { mode: 'SHARED', scenario: 'PIP' }); await nothing();
    w.ground.scenario = 'OKR_ALIGNMENT'; duties.finance = 'u-somebody-else'; await nothing();
  });

  it('after Wairimu releases session 2, Amani reads both, and the lead is told what was shared', async () => {
    const { svc, controller, w } = serviceFor('sales');
    /* Changed 25 December 2026: the press is a job the server finishes, so this is the work itself; what the press answers is checked below. */
    await svc.releaseAsTheLead('g1', 'u-lead', 'org1');
    expect(w.report.releasedSessions).toEqual([1, 2]);
    /* The first release's moment stays; only the session is added. */
    expect(w.report.releasedAt).toEqual(at('15'));
    const read = await everythingSentTo(svc, 'u-amani');
    expect(read.whole.sharedPicture).toBe('TEAM-TWO-PICTURE The Tuskys order slipped a week.');
    expect(read.whole).not.toHaveProperty('readingSession');
    expect(read.whole).not.toHaveProperty('teamPicture');
    expect(read.one.writtenPicture).toBe('TEAM-ONE-PICTURE Nothing is signed yet.');
    expect(read.two.released).toBe(true);
    expect(read.two.writtenPicture).toBe('TEAM-TWO-PICTURE The Tuskys order slipped a week.');
    expect(read.two.whereThingsStand.open).toEqual(['TEAM-TWO-DIFFERENCE When the fridge arrives.']);
    expect(JSON.stringify(read.two)).toMatch(/BRIAN-TWO/);
    expect(read.rounds.rounds.map((r: any) => r.sessionNumber)).toEqual([1, 2]);
    /* And releasing it again changes nothing. */
    await svc.releaseAsTheLead('g1', 'u-lead', 'org1');
    expect(w.report.releasedSessions).toEqual([1, 2]);
  });

  it('a participant cannot release it', async () => {
    const { controller, w } = serviceFor('sales');
    await expect(controller.release('g1', 'u-brian', 'org1')).rejects.toBeTruthy();
    expect(w.report.releasedSessions).toEqual([1]);
  });
});

describe('an evaluation check-in (a performance plan), the same two sessions, only session 1 released', () => {
  it('Amani, the person reviewed, reads session 1’s picture and nothing of session 2’s, then both once it is released', async () => {
    const { svc, controller } = serviceFor('review');
    const before = await everythingSentTo(svc, 'u-amani');
    expect(before.all).not.toMatch(SESSION_TWO_OF_THE_TEAM);
    expect(before.whole.sharedPicture).toMatch(/TEAM-ONE-PICTURE/);
    expect(before.two.teamPicture.says).toBe("The team's picture of check-in 2 is not shared yet.");
    expect(before.rounds.rounds.map((r: any) => r.sessionNumber)).toEqual([1]);

    await svc.releaseAsTheLead('g1', 'u-lead', 'org1');
    const after = await everythingSentTo(svc, 'u-amani');
    expect(after.whole.sharedPicture).toMatch(/TEAM-TWO-PICTURE/);
    expect(after.rounds.rounds.map((r: any) => r.sessionNumber)).toEqual([1, 2]);
  });

  it('the lead and the admin who set it up read session 2 before it is released, as before', async () => {
    const { svc } = serviceFor('review');
    for (const userId of ['u-lead', 'u-grace']) {
      const read = await everythingSentTo(svc, userId);
      expect(read.whole.sharedPicture).toMatch(/TEAM-TWO-PICTURE/);
      expect(read.rounds.rounds.map((r: any) => r.sessionNumber)).toEqual([1, 2]);
    }
  });

  it('an admin who was not given access reads nothing of it, before or after', async () => {
    const { svc, controller } = serviceFor('review');
    const before = await everythingSentTo(svc, 'u-juma');
    expect(before.all).not.toMatch(/TEAM-ONE|TEAM-TWO|AMANI-OWN/);
    await svc.releaseAsTheLead('g1', 'u-lead', 'org1');
    const after = await everythingSentTo(svc, 'u-juma');
    expect(after.all).not.toMatch(/TEAM-ONE|TEAM-TWO|AMANI-OWN/);
  });
});

describe('nothing released yet', () => {
  it('a participant who has answered is told the picture is not shared yet, and keeps their own things', async () => {
    const { svc, w } = serviceFor('sales');
    w.report.releasedAt = null;
    w.report.releasedSessions = [];
    const read = await everythingSentTo(svc, 'u-amani');
    expect(read.all).not.toMatch(/TEAM-ONE|TEAM-TWO|BRIAN-/);
    expect(read.whole.saying).toBe("The team's picture of check-in 2 is not shared yet.");
    expect(read.whole).toHaveProperty('myRows');
    expect(read.rounds.rounds).toEqual([]);
  });
});

/**
 * SHARE SHARES THE REPORT IT WAS PRESSED ON, AND THE SERVER FINISHES IT (25 December 2026). The lead read check-in 1's report, pressed
 * "Share with the team", and check-in 3's was shared: the press named no check-in and the server took the newest. And the whole share ran
 * inside the press, about six minutes, so leaving the page lost sight of it and pressing twice ran it twice.
 */
describe('the lead presses Share on one check-in\'s report', () => {
  /** The table of shares, as the database keeps it: one row for each check-in number. */
  const theShares = () => {
    const rows: any[] = [];
    const is = (r: any, w: any = {}): boolean => Object.entries(w).every(([k, v]: any) => {
      if (k === 'OR') return v.some((x: any) => is(r, x));
      const mine = r[k] ?? null;
      if (v && typeof v === 'object' && 'not' in v) return mine !== v.not;
      if (k === 'NOT') return !is(r, v);
      if (v && typeof v === 'object' && 'lt' in v) return mine !== null && mine < v.lt;
      return mine === v;
    });
    const change = (r: any, data: any) => Object.assign(r, data);
    return {
      rows,
      createMany: async ({ data }: any) => {
        if (rows.some((r) => r.groundId === data.groundId && r.sessionNumber === data.sessionNumber)) return { count: 0 };
        rows.push({ id: `s${rows.length + 1}`, ...data }); return { count: 1 };
      },
      updateMany: async ({ where, data }: any) => { const hit = rows.filter((r) => is(r, where)); hit.forEach((r) => change(r, data)); return { count: hit.length }; },
      update: async ({ where, data }: any) => change(rows.find((r) => r.id === where.id), data),
      findUnique: async ({ where }: any) => rows.find((r) => is(r, where.groundId_sessionNumber)) ?? null,
      findMany: async ({ where }: any) => rows.filter((r) => is(r, where)).map((r) => ({ ...r, ground: { organizationId: 'org1', initiatorId: 'u-lead' } })),
    };
  };
  const nothingSharedYet = () => {
    const h = serviceFor('sales');
    Object.assign(h.w.report, { releasedAt: null, releasedSessions: [], sharedAs: null });
    const shares = theShares();
    const svc = h.svc as any;
    svc.prisma.reportShare = shares;
    svc.prisma.report.count = async () => 1;
    svc.writeTheStoryAgain = jest.fn(async () => undefined);
    svc.logger = { log: jest.fn(), warn: jest.fn(), error: jest.fn() };
    const press = (body: { as?: string; sessionNumber?: number } = {}) => h.controller.sendToEveryone('g1', 'u-lead', 'org1', body);
    const howItIsGoing = (n: number) => h.controller.share('g1', 'u-lead', 'org1', String(n));
    /** Until the server has finished what it was asked. */
    const settled = async () => { for (let i = 0; i < 200 && shares.rows.some((r) => !r.finishedAt && !r.failedAt); i++) await new Promise((r) => setImmediate(r)); };
    return { ...h, svc, shares, press, howItIsGoing, settled };
  };

  it('shares check-in 1 when it is pressed on check-in 1, and check-in 2 stays unshared', async () => {
    const { svc, w, press, howItIsGoing, settled } = nothingSharedYet();
    expect(await press({ as: 'NAMED', sessionNumber: 1 })).toMatchObject({ sessionNumber: 1, state: 'SHARING' });
    await settled();
    expect(await howItIsGoing(1)).toMatchObject({ state: 'SHARED', says: 'The report of check-in 1 is shared with the team.' });
    expect(await howItIsGoing(2)).toMatchObject({ state: 'NOT_SHARED' });
    expect(w.report.releasedSessions).toEqual([1]);
    expect(svc.tellThemTheReportIsReady.mock.calls.every((c: any[]) => c[1] === 1)).toBe(true);
    /* Check-in 1's picture is the one kept when it closed, and no guide is written from the newer report. */
    expect(svc.writeTheStoryAgain).not.toHaveBeenCalled();
    expect(svc.generatePostReportGuides).not.toHaveBeenCalled();
    const read = await everythingSentTo(svc, 'u-amani');
    expect(read.all).not.toMatch(SESSION_TWO_OF_THE_TEAM);
    expect(read.one.released).toBe(true);
    expect(read.two.released).toBe(false);
  });

  it.each([[{ sessionNumber: 2 }], [{}]])('shares check-in 2 when it is pressed there or the page names none (%j)', async (body) => {
    const { w, press, settled } = nothingSharedYet();
    expect((await press(body)).sessionNumber).toBe(2);
    await settled();
    expect(w.report.releasedSessions).toEqual([2]);
  });

  it('shares both when both are pressed together', async () => {
    const { w, press, settled } = nothingSharedYet();
    await Promise.all([press({ sessionNumber: 1 }), press({ sessionNumber: 2 })]);
    await settled();
    expect(w.report.releasedSessions).toEqual([1, 2]);
  });

  it.each([0, 3, 1.5, '1' as any])('refuses check-in %p, which has no report, and shares nothing', async (n) => {
    const { svc, w, shares, press } = nothingSharedYet();
    await expect(press({ as: 'ANONYMOUS', sessionNumber: n })).rejects.toThrow('to share yet');
    expect(w.report).toMatchObject({ releasedSessions: [], sharedAs: null });
    expect(shares.rows).toEqual([]);
    expect(svc.tellThemTheReportIsReady).not.toHaveBeenCalled();
  });

  it('keeps "without names" before anybody is told, so no mail goes out with the names in', async () => {
    const { svc, w, press, settled } = nothingSharedYet();
    const asTheyWereTold = new Set<unknown>();
    svc.tellThemTheReportIsReady = jest.fn(async () => { asTheyWereTold.add((w.report as any).sharedAs); return { attempted: 0, failed: 0 }; });
    await press({ as: 'ANONYMOUS', sessionNumber: 1 });
    await settled();
    expect([...asTheyWereTold]).toEqual(['ANONYMOUS']);
  });

  /**
   * EACH REPORT KEEPS ITS OWN CHOICE ABOUT NAMES (Hafsah, 25 December 2026). The choice was one for the whole check-in, so a later share with
   * names put the names back on a report shared without them, and a report shared without names went on naming colleagues on its own page.
   */
  it.each([[1, 2], [2, 1]])('a report shared without names (check-in %i) stays without them when check-in %i is shared with names', async (without, withNames) => {
    const { svc, w, press, settled } = nothingSharedYet();
    w.rounds[1].sharedPicture = 'TEAM-ONE-PICTURE Brian said Naivas is not signed yet.';
    w.report.sharedPicture = w.rounds[2].sharedPicture = 'TEAM-TWO-PICTURE Brian said the Tuskys order slipped a week.';
    await press({ as: 'ANONYMOUS', sessionNumber: without });
    await settled();
    await press({ as: 'NAMED', sessionNumber: withNames });
    await settled();
    expect(w.report.releasedSessions).toEqual([1, 2]);
    const read = await everythingSentTo(svc, 'u-amani');
    const of = (n: number) => JSON.stringify(n === 1 ? read.one : read.two);
    expect(of(without)).not.toMatch(/Brian|Kiptoo/);
    expect(of(withNames)).toMatch(/Brian/);
    /* A page that reads several reports together names nobody, because one of them was shared so. */
    expect(JSON.stringify(read.whole)).not.toMatch(/Brian/);
    expect(JSON.stringify(read.rounds)).not.toMatch(/Brian/);
    /* The lead who runs it reads the names in both. */
    const theLead = await everythingSentTo(svc, 'u-lead');
    expect(JSON.stringify(theLead.one)).toMatch(/Brian/);
    expect(JSON.stringify(theLead.two)).toMatch(/Brian/);
  });

  it('a press that names no choice leaves the one already made for that report', async () => {
    const { controller, shares, press, settled } = nothingSharedYet();
    await press({ as: 'ANONYMOUS', sessionNumber: 1 });
    await settled();
    await controller.release('g1', 'u-lead', 'org1', { sessionNumber: 1 });
    await settled();
    expect(shares.rows[0].sharedAs).toBe('ANONYMOUS');
  });

  /* The guide was written only on the very first share, so sharing check-in 1's report first left nobody a guide from check-in 2's. */
  it('writes the guide to the next conversation when the newest report is shared, whichever was shared first', async () => {
    const { svc, press, settled } = nothingSharedYet();
    await press({ sessionNumber: 1 });
    await settled();
    expect(svc.generatePostReportGuides).not.toHaveBeenCalled();
    await press({ sessionNumber: 2 });
    await settled();
    expect(svc.generatePostReportGuides).toHaveBeenCalledTimes(1);
    expect(svc.generatePostReportGuides.mock.calls[0][0].sharedPicture).toMatch(/TEAM-TWO/);
  });

  it('answers at once while the share goes on, and a second press while it does starts nothing', async () => {
    const { svc, press, howItIsGoing, settled } = nothingSharedYet();
    let finish = () => {};
    const sending = jest.spyOn(svc, 'sendToEveryone').mockImplementation(async () => { await new Promise<void>((r) => { finish = r; }); return (ReportsService.prototype as any).sendToEveryone.apply(svc, sending.mock.calls[0]); });
    await press({ sessionNumber: 1 });
    await new Promise((r) => setImmediate(r));
    expect(await press({ sessionNumber: 1 })).toMatchObject({ state: 'SHARING', says: 'The report of check-in 1 is being shared. You can leave this page and it will still be shared.' });
    await new Promise((r) => setImmediate(r));
    expect(sending).toHaveBeenCalledTimes(1);
    finish();
    await settled();
    expect(await howItIsGoing(1)).toMatchObject({ state: 'SHARED' });
  });

  it('says it failed when it did, and pressing again shares it', async () => {
    const { svc, w, press, howItIsGoing, settled } = nothingSharedYet();
    const told = svc.tellThemTheReportIsReady;
    svc.tellThemTheReportIsReady = jest.fn(async () => ({ attempted: 2, failed: 2 }));
    await press({ sessionNumber: 1 });
    await settled();
    expect(await howItIsGoing(1)).toMatchObject({ state: 'FAILED', says: 'The report of check-in 1 was not shared, because something went wrong on our side. Press Share to try again.' });
    expect(w.report.releasedSessions).toEqual([]);
    svc.tellThemTheReportIsReady = told;
    expect(await press({ sessionNumber: 1 })).toMatchObject({ state: 'SHARING' });
    await settled();
    expect(await howItIsGoing(1)).toMatchObject({ state: 'SHARED' });
  });

  it('takes up a share a stopped server left, never one still being worked on, and waits while an answer is being read', async () => {
    const { svc, w, shares, howItIsGoing } = nothingSharedYet();
    const row = { groundId: 'g1', sessionNumber: 1, sharedAs: 'NAMED', askedByUserId: 'u-lead', finishedAt: null, failedAt: null };
    await shares.createMany({ data: { ...row, workingAt: new Date() } });
    await svc.finishTheSharesAskedFor();
    expect(w.report.releasedSessions).toEqual([]);
    shares.rows[0].workingAt = new Date(Date.now() - 6 * 60 * 1000);
    svc.itHoldsEveryAnswerOf = async () => false;
    await svc.finishTheSharesAskedFor();
    expect(await howItIsGoing(1)).toMatchObject({ state: 'SHARING' });
    svc.itHoldsEveryAnswerOf = async () => true;
    await svc.finishTheSharesAskedFor();
    expect(await howItIsGoing(1)).toMatchObject({ state: 'SHARED' });
    expect(w.report.releasedSessions).toEqual([1]);
  });

  it('is asked, and read, only by whoever may share it', async () => {
    const { controller } = nothingSharedYet();
    for (const who of ['u-amani', 'u-juma', 'u-grace']) {
      await expect(controller.sendToEveryone('g1', who, 'org1', { sessionNumber: 1 })).rejects.toThrow('Only the person');
      await expect(controller.release('g1', who, 'org1')).rejects.toThrow();
      await expect(controller.share('g1', who, 'org1', '1')).rejects.toThrow();
    }
  });
});
