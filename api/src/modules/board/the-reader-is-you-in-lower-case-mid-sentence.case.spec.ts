import { usersWhoBelongAtHome } from '../participants/users-who-belong-at-home-for-specs';
import { BoardService } from './board.service';
import { ReportsService } from '../reports/reports.service';
import { GroundMode, GroundScenario, PartyType } from '@prisma/client';
import { whenTheBoardLastChanged, whatAReaderWhoOnlyReadsIsTold } from './when-the-board-last-changed';

/**
 * SCREENS REQUEST 87: 'YOU' IN THE MIDDLE OF A SENTENCE, AND '1 SESSIONS', ON THE BOARD'S RECORD OVER TIME.
 *
 * Read through the real board as the lead, the admin who set it up, and a participant.
 *
 * (Harness copied from the contribution spec.)
 *
 * A real board is assembled through `BoardService.get`, with the report's real name resolution,
 * and the test reads what each person is served:
 *  - when it last changed, taken from the record, the same for everybody;
 *  - the read-only note, only for an admin who neither runs the check-in nor takes part;
 *  - what a target assumes, only to whoever may read the target;
 *  - never how a person's answers were rated, not even to the lead;
 *  - and opening it rebuilds nothing: no write to the record, no report written, and the model
 *    is not asked for anything.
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

const CHECK_INS = [
  /* Miriam's answers were rated "vague". The lead must never be able to read that. */
  { id: 'c1', participantId: 'p-miriam', sessionNumber: 1, status: 'COMPLETED', isSetup: false, completedAt: new Date('2026-09-22T16:10:00Z'), specificityLevel: 'vague', specificityDimensions: { checkable: 'vague' } },
  { id: 'c2', participantId: 'p-aisha', sessionNumber: 1, status: 'COMPLETED', isSetup: false, completedAt: new Date('2026-09-23T15:00:00Z'), specificityLevel: 'specific', specificityDimensions: { checkable: 'specific' } },
];

const GROUND: any = {
  id: 'g-sales', scenario: GroundScenario.OKR_ALIGNMENT, mode: GroundMode.SHARED,
  initiatorId: 'u-wairimu', createdByUserId: 'u-setup', organizationId: 'org-1',
  peopleWorkTogether: true, peersVisibleToEachOther: true, timelineDays: 90, cadence: 'WEEKLY',
  whoSeesTargets: 'THEIR_OWN', label: 'Sales team, Q3',
  participants: [LEAD, MIRIAM, AISHA],
  checkIns: CHECK_INS,
  report: {
    releasedAt: new Date('2026-09-23T17:00:00Z'), sharedAs: null, theOpening: null, networkPicture: null,
    sharedPicture: 'Both have checked in.', agreements: [],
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
    checkIn: model('checkIn', { findMany: jest.fn(async () => JSON.parse(JSON.stringify(theGround.checkIns ?? CHECK_INS))) }),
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




const STORED = (who: string) => ({ sessions: 1, commitments: [
  { participantId: 'p-lead', who, what: 'call the client', when: 'on Wednesday 30 September', statedInSession: 1, restatedIn: [], theySaidIt: true, status: 'UNKNOWN',
    saidWordForWord: false, whenSaidWordForWord: false, say: 'stored sentence, rebuilt on every read' },
], dependencies: [], patterns: [], gaps: [], stillOpen: [], cannotTellYou: [], toSettleFirst: [] });
const withOverTime = (who: string) => ({ ...GROUND, report: { ...GROUND.report, overTime: STORED(who) } });

describe('the record over time, as the lead reads it on the board', () => {
  it('says "you" in lower case in the middle of a sentence, and "You" at the start of one', async () => {
    const b = await boardFor('u-wairimu', 'MEMBER', {}, withOverTime('the initiator')).board;
    expect(b.overTime.commitments[0].say).toBe(
      'In check-in 1, you committed to call the client. You said it would be done on Wednesday 30 September. Nobody has said yet whether it happened.',
    );
    expect(b.overTime.commitments[0].say).not.toMatch(/, You |time You/);
  });

  it('says "in 1 session" and "in 3 sessions" for the heading', async () => {
    const one = await boardFor('u-wairimu', 'MEMBER', {}, withOverTime('the initiator')).board;
    expect(one.overTime.inSessions).toBe('in 1 check-in');
    /* Three sessions finished on the record, not only a stored 3: the board counts what the record holds (item 18). */
    const throughThree = [...CHECK_INS, ...[2, 3].map((n) => ({ ...CHECK_INS[1], id: `c-${n}`, sessionNumber: n }))];
    const three = await boardFor('u-wairimu', 'MEMBER', {}, { ...withOverTime('the initiator'), checkIns: throughThree, report: { ...GROUND.report, overTime: { ...STORED('the initiator'), sessions: 3 } } }).board;
    expect(three.overTime.inSessions).toBe('in 3 check-ins');
  });
});

/**
 * THE LEAD IS NAMED IN A COMMITMENT THE LEAD MADE FOR SOMEBODY ELSE, NEVER "THE LEAD".
 * "In session 3, the lead committed Tobi to ..." (30 September 2026). The row keeps the lead's
 * label, and it is named like every other label, so the lead reads "you" and nobody else reads this
 * at all, because the record over time is the lead's own.
 */
const FOR_MIRIAM = {
  ...GROUND,
  report: { ...GROUND.report, overTime: { sessions: 3, commitments: [
    { participantId: 'p-aisha', who: 'Participant A', leadLabel: 'the initiator', what: 'call the client', when: 'on Wednesday 30 September', statedInSession: 3, restatedIn: [], theySaidIt: false, status: 'UNKNOWN',
      saidWordForWord: false, whenSaidWordForWord: false, say: 'stored' },
  ], dependencies: [], patterns: [], gaps: [], stillOpen: [], cannotTellYou: [], toSettleFirst: [] } },
};

describe('the lead is named in what the lead committed somebody to', () => {
  it('the lead reads "you", and the person is named', async () => {
    const b = await boardFor('u-wairimu', 'MEMBER', {}, FOR_MIRIAM).board;
    const say = b.overTime.commitments[0].say;
    expect(say).toBe('In check-in 3, you committed Aisha Otieno to call the client. Aisha Otieno did not say it. You said it would be done on Wednesday 30 September. Nobody has said yet whether it happened.');
    expect(say).not.toMatch(/the lead|the initiator/i);
  });

  it('the person and a colleague read none of it', async () => {
    for (const uid of ['u-miriam', 'u-aisha']) {
      const b = await boardFor(uid, 'MEMBER', {}, FOR_MIRIAM).board;
      expect(b.overTime ?? null).toBeNull();
    }
  });

  it('an admin who only reads gets none of it either', async () => {
    const b = await boardFor('u-setup', 'ADMIN', {}, FOR_MIRIAM).board;
    expect(JSON.stringify(b.overTime ?? null)).not.toMatch(/committed Aisha|the lead|the initiator/i);
  });
});

/**
 * A PROMISE TO SPEAK TO THE LEAD READS AS ONE WHOLE SENTENCE (20-day run, retest 14, D-12-R14-04). Mercy said "I will speak to you when I am
 * back on Tuesday morning." and the action on the row was "Speak to Lilian on Tuesday morning after returning from Kabarnet". Read by
 * Lilian, the action was named as if it were a sentence she was told, so "Speak to you ..." became "Your own account of this is not in
 * this check-in." and the board read "Mercy Jeptoo said they would your own account of this is not in this check-in Tuesday morning."
 */
const TO_THE_LEAD = {
  ...GROUND,
  report: { ...GROUND.report, overTime: { sessions: 1, commitments: [
    { participantId: 'p-aisha', who: 'Participant A', what: 'I will speak to you when I am back on Tuesday morning.', action: 'Speak to Wairimu on Tuesday morning after returning from Kabarnet',
      when: 'Tuesday morning', statedInSession: 1, restatedIn: [], theySaidIt: true, status: 'UNKNOWN', saidWordForWord: true, whenSaidWordForWord: true, say: 'stored' },
  ], dependencies: [], patterns: [], gaps: [], stillOpen: [], cannotTellYou: [], toSettleFirst: [] } },
};

describe('a promise to speak to the lead, as the lead reads it', () => {
  it('reads as one whole sentence with "you" in it, never "your own account"', async () => {
    const b = await boardFor('u-wairimu', 'MEMBER', {}, TO_THE_LEAD).board;
    const say = b.overTime.commitments[0].say;
    expect(say).toBe('In check-in 1, Aisha Otieno said they would speak to you on Tuesday morning after returning from Kabarnet. Their words were, "I will speak to you when I am back on Tuesday morning." Nobody has said yet whether it happened.');
    expect(say).not.toMatch(/own account/);
  });
});
