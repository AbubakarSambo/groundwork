import { usersWhoBelongAtHome } from '../participants/users-who-belong-at-home-for-specs';
import { BoardService } from './board.service';
import { ReportsService } from '../reports/reports.service';
import { GroundMode, GroundScenario, PartyType } from '@prisma/client';

/**
 * D-335W and D-346W (day 02 retest 9): A LEAD'S EXTRA CHECK-INS ARE NOT CHECK-IN 2 AND 3.
 *
 * Mombasa road: the lead's set-up is stored as her session 1, and each Check in again took the next number, so the board said "Check-in
 * 1 of 11" in its header, and "Check-in 3 has not opened yet" and "You have checked in for both check-ins so far" below it. Read through
 * the real board as the lead: every session line and the grid read the team's sessions only. (Harness copied from
 * a-story-not-yet-read-says-it-is-being-written.)
 */

const LEAD = {
  id: 'p-lead', userId: 'u-wairimu', partyType: PartyType.INITIATOR, email: 'w@baridi.test',
  roleAsDescribed: 'runs the sales team', nameGiven: null, organisationGiven: null, managingOnly: false,
  createdAt: new Date('2026-09-01T09:00:00Z'), user: { firstName: 'Wairimu', lastName: 'Kamau' },
};
const MIRIAM = {
  id: 'p-miriam', userId: 'u-miriam', partyType: PartyType.PARTICIPANT, email: 'm@baridi.test',
  roleAsDescribed: 'sales', nameGiven: null, organisationGiven: null, managingOnly: false,
  createdAt: new Date('2026-09-01T10:00:00Z'), user: { firstName: 'Miriam', lastName: 'Wanjiku' },
};
const AISHA = {
  id: 'p-aisha', userId: 'u-aisha', partyType: PartyType.PARTICIPANT, email: 'a@baridi.test',
  roleAsDescribed: 'sales', nameGiven: null, organisationGiven: null, managingOnly: false,
  createdAt: new Date('2026-09-01T10:00:00Z'), user: { firstName: 'Aisha', lastName: 'Otieno' },
};

const ready = (at: string | null) => ({ kind: 'assessment', version: 1, measure: { modelCalls: 1, msFromCloseToReady: 1, modelFailed: false, ...(at ? { readyAt: at } : {}) } });

let CHECK_INS: any[] = [
  /* Miriam's answers were rated "vague". The lead must never be able to read that. */
  /* The lead's set-up is her session 1, and each Check in again took the next number: 2, then 3. */
  { id: 's0', participantId: 'p-lead', sessionNumber: 1, status: 'COMPLETED', isSetup: true, optional: true, completedAt: new Date('2026-09-20T09:00:00Z'), createdAt: new Date('2026-09-20T09:00:00Z') },
  { id: 'c1', participantId: 'p-miriam', sessionNumber: 1, status: 'NOT_STARTED', isSetup: false, createdAt: new Date('2026-09-20T09:05:00Z') },
  { id: 'c2', participantId: 'p-aisha', sessionNumber: 1, status: 'NOT_STARTED', isSetup: false, createdAt: new Date('2026-09-20T09:05:00Z') },
  { id: 'x2', participantId: 'p-lead', sessionNumber: 2, status: 'COMPLETED', isSetup: false, optional: true, completedAt: new Date('2026-09-20T10:00:00Z'), createdAt: new Date('2026-09-20T09:50:00Z') },
  { id: 'x3', participantId: 'p-lead', sessionNumber: 3, status: 'COMPLETED', isSetup: false, optional: true, completedAt: new Date('2026-09-20T12:00:00Z'), createdAt: new Date('2026-09-20T11:50:00Z') },
];

const GROUND: any = {
  id: 'g-sales', scenario: GroundScenario.OKR_ALIGNMENT, mode: GroundMode.SHARED,
  initiatorId: 'u-wairimu', createdByUserId: 'u-setup', organizationId: 'org-1',
  peopleWorkTogether: true, peersVisibleToEachOther: true, timelineDays: 90, cadence: 'WEEKLY',
  whoSeesTargets: 'THEIR_OWN', label: 'Sales team, Q3',
  participants: [LEAD, MIRIAM, AISHA],
  checkIns: CHECK_INS,
  report: {
    releasedAt: new Date('2026-09-23T17:00:00Z'), sharedAs: null, theOpening: 'Miriam Wanjiku has answered, and Aisha Otieno has not answered yet.', networkPicture: null,
    sharedPicture: 'Participant A has answered, and Participant B has not answered yet.', agreements: [],
    divergences: [{ topic: 'Whether a price range counts as a budget', positions: [
      { participantLabel: 'Participant A', view: 'A range is a budget.' },
      { participantLabel: 'Participant Z', view: 'Only a figure is a budget.' },
    ] }], centralQuestion: null,
    engagement: {}, findings: [],
    createdAt: new Date('2026-09-20T09:00:00Z'), updatedAt: new Date('2026-09-23T15:02:00Z'),
  },
  objectives: [
    { id: 'o-team', name: 'Sales', target: 25, count: 21, prevCount: 20, ownerParticipantId: null, sortOrder: 0,
      assumes: ['6 reps each close about 4 sales.', 'Stock arrives within a week of an order.'],
      createdAt: new Date('2026-09-01T09:00:00Z'), updatedAt: new Date('2026-09-10T09:00:00Z') },
    { id: 'o-aisha', name: 'Aisha’s sales', target: 5, count: 4, prevCount: 4, ownerParticipantId: 'p-aisha', sortOrder: 1,
      assumes: ['Aisha keeps her two supermarket buyers.'],
      createdAt: new Date('2026-09-01T09:00:00Z'), updatedAt: new Date('2026-09-02T09:00:00Z') },
  ],
  dependencies: [],
  reportRounds: [{ sessionNumber: 1, sharedPicture: 'Participant A has answered, and Participant B has not answered yet.' }],
  poll: null,
};

const WRITES = ['create', 'createMany', 'update', 'updateMany', 'upsert', 'delete', 'deleteMany'];

function boardFor(requestingUserId: string, viewerRole = 'MEMBER', opts: { mayWordNewLines?: boolean } = {}, theGround: any = GROUND) {
  const writes: string[] = [];
  const reads = {
    findMany: jest.fn(async () => []),
    findFirst: jest.fn(async () => null),
    findUnique: jest.fn(async () => null),
    count: jest.fn(async () => 0),
    aggregate: jest.fn(async () => ({ _max: { sessionNumber: 1 } })),
  };
  const model = (name: string, own: Record<string, any> = {}) => new Proxy({ ...reads, ...own }, {
    get(target: any, prop: string) {
      if (WRITES.includes(prop)) return jest.fn(async () => { writes.push(`${name}.${prop}`); return {}; });
      return target[prop];
    },
  });
  const prisma: any = new Proxy({
    ground: model('ground', { findUnique: jest.fn(async () => JSON.parse(JSON.stringify(theGround))) }),
    ...usersWhoBelongAtHome(model('user', {
      findUnique: jest.fn(async () => ({ role: viewerRole, organizationId: 'org-1' })),
      findMany: jest.fn(async () => [{ id: 'u-juma', firstName: 'Juma', lastName: 'Mwangi' }]),
    })),
    membershipRequest: model('membershipRequest', {
      findMany: jest.fn(async () => [{ userId: 'u-faraji', status: 'DECLINED', decidedByUserId: 'u-juma', decidedAt: new Date('2026-09-29T10:00:00Z') }]),
    }),
    report: model('report', { findUnique: jest.fn(async () => (theGround.report ? { builtAt: theGround.report.builtAt ?? null } : null)) }),
    checkIn: model('checkIn', { findMany: jest.fn(async () => JSON.parse(JSON.stringify(CHECK_INS))) }),
    groundDocument: model('groundDocument', {
      findMany: jest.fn(async () => [{ createdAt: new Date('2026-09-21T09:00:00Z') }]),
    }),
  }, {
    get(target: any, prop: string) {
      if (!(prop in target) && typeof prop === 'string' && !prop.startsWith('$')) target[prop] = model(prop);
      return target[prop];
    },
  });
  const respond = jest.fn(async () => null);
  const reports = Object.create(ReportsService.prototype) as ReportsService;
  const svc = new BoardService(prisma, { respond } as any, { getSessionProgress: async () => null } as any, reports);
  return { board: svc.get('g-sales', requestingUserId, undefined, opts) as Promise<any>, writes, respond, prisma };
}







describe('a lead who checked in again twice before the team began', () => {
  it('reads one session on the board, in the header, the session lines and the grid alike', async () => {
    const b = await boardFor('u-wairimu').board;
    const text = JSON.stringify(b);
    expect(text).not.toMatch(/Check-in [23]\b/);
    expect(b.checkInGrid.sessions).toEqual([1]);
    expect(b.phaseSpine.sessions.length).toBe(1);
  });

  /* D-353W, retest 9: with only the lead on record, her own plan read as "Everybody agrees on this.". */
  it('reads no agreement while fewer than two people have answered', async () => {
    const g = { ...GROUND, report: { ...GROUND.report, agreements: ['The initiator scheduled weekly Tuesday sessions through 31 March.'] } };
    const b = await boardFor('u-wairimu', 'MEMBER', {}, g).board;
    expect(b.divergence).toBeDefined();
    expect(b.divergence.agreements).toEqual([]);
  });
});
