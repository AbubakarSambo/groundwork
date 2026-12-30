import { usersWhoBelongAtHome } from '../participants/users-who-belong-at-home-for-specs';
import { BoardService } from './board.service';
import { ReportsService } from '../reports/reports.service';
import { GroundMode, GroundScenario, PartyType } from '@prisma/client';

/**
 * D-320A (day 01 retest, 17 December 2026): A STORY THAT HAS NOT READ THE LATEST ANSWER SAYS THE REPORT IS BEING WRITTEN.
 *
 * On Water points the board said "Grace Akello has checked in" beside a story, written before her answer, that still had no reply
 * from her. Read through the real board: the report was written from Miriam's answer, and Aisha's answer came in after it. The lead
 * reads that the report is being written with what both said, in every place the board reads the story. When the report has read
 * Aisha's answer, the story is the report's own again. A participant reads the report as it was shared, as before.
 * (Harness copied from the-story-counts-in-one-form-of-number.)
 */

const LEAD = {
  id: 'p-lead', userId: 'u-wairimu', partyType: PartyType.INITIATOR, email: 'w@baridi.test',
  roleAsDescribed: 'runs the sales team', nameGiven: null, organisationGiven: null, managingOnly: true,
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
  { id: 'c1', participantId: 'p-miriam', sessionNumber: 1, status: 'COMPLETED', isSetup: false, completedAt: new Date('2026-09-22T16:10:00Z'), sessionReport: ready('2026-09-22T16:12:00Z') },
  { id: 'c2', participantId: 'p-aisha', sessionNumber: 1, status: 'COMPLETED', isSetup: false, completedAt: new Date('2026-09-23T15:00:00Z'), sessionReport: ready('2026-09-23T15:03:00Z') },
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
    sharedPicture: 'Participant A has answered, and Participant B has not answered yet.', builtAt: new Date('2026-09-22T16:12:00Z'), agreements: [],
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

function boardFor(requestingUserId: string, viewerRole = 'MEMBER', opts: { mayWordNewLines?: boolean } = {}, theGround: any = GROUND, aWriteIsOut = true) {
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
  /* The report service's own record of a write out or waiting (ReportsService.isBeingWritten). */
  (reports as any).isBeingWritten = () => aWriteIsOut;
  const svc = new BoardService(prisma, { respond } as any, { getSessionProgress: async () => null } as any, reports);
  return { board: svc.get('g-sales', requestingUserId, undefined, opts) as Promise<any>, writes, respond, prisma };
}






const BEING_WRITTEN = 'The report is being written with what Miriam Wanjiku and Aisha Otieno said. It will include everyone in a few minutes.';

describe('a story that has not read the latest answer', () => {
  afterEach(() => { CHECK_INS[1].sessionReport = ready('2026-09-23T15:03:00Z'); CHECK_INS[1].completedAt = new Date('2026-09-23T15:00:00Z'); });

  it('tells the lead the report is being written, with who has answered, and never the old story', async () => {
    const b = await boardFor('u-wairimu').board;
    expect(b.howItIsGoing.latestSummary).toBe(BEING_WRITTEN);
    expect(JSON.stringify(b)).not.toContain('has not answered yet');
  });

  it('counts an answer still being read, which has no ready time and closed after the report, as not read yet', async () => {
    CHECK_INS[1].sessionReport = ready(null);
    expect((await boardFor('u-wairimu').board).howItIsGoing.latestSummary).toBe(BEING_WRITTEN);
  });

  /* Retest 17: Grace's row said finished minutes before the end card set its time, and the board never said it was being written. */
  it('counts a finish still being taken in, which has no time yet, as not read yet', async () => {
    CHECK_INS[1].sessionReport = ready(null);
    CHECK_INS[1].completedAt = null;
    expect((await boardFor('u-wairimu').board).howItIsGoing.latestSummary).toBe(BEING_WRITTEN);
  });

  it('serves the report\'s own story once the report has read every answer', async () => {
    const g = { ...GROUND, report: { ...GROUND.report, builtAt: new Date('2026-09-23T15:03:00Z') } };
    expect((await boardFor('u-wairimu', 'MEMBER', {}, g).board).howItIsGoing.latestSummary).toBe('Miriam Wanjiku has answered, and Aisha Otieno has not answered yet.');
  });

  /* D-02-R13-05 (retest 13, D2U2): Musa's assessment was ready after the report read the record, and the write it asked for failed.
     Achieng read "The report is being written" for as long as nothing wrote it, beside the opening Wairimu read. With no write out or
     waiting, the story is the report's own, until the hourly catch-up writes it again. An answer still being read is still waited for. */
  it('serves the report\'s own story when no write is out, though an answer was ready after it', async () => {
    expect((await boardFor('u-wairimu', 'MEMBER', {}, GROUND, false).board).howItIsGoing.latestSummary).toBe('Miriam Wanjiku has answered, and Aisha Otieno has not answered yet.');
  });

  it('still says it is being written while an answer is being read, with no write out yet', async () => {
    CHECK_INS[1].sessionReport = ready(null);
    expect((await boardFor('u-wairimu', 'MEMBER', {}, GROUND, false).board).howItIsGoing.latestSummary).toBe(BEING_WRITTEN);
  });

  it('leaves a participant with the report as it was shared', async () => {
    expect(JSON.stringify(await boardFor('u-miriam').board)).not.toContain('The report is being written');
  });
});
