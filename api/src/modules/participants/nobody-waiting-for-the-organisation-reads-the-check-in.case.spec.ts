import { ForbiddenException } from '@nestjs/common';
import { BoardService } from '../board/board.service';
import { GroundsService } from '../grounds/grounds.service';
import { ReportsService } from '../reports/reports.service';
import { TheWeeklyReportService } from '../reports/the-weekly-report.service';
import { WAITING_FOR_AN_ADMINS_YES } from './held-for-a-seat';
import { ConversationContextService } from '../conversation/context.service';
import { ConversationService } from '../conversation/conversation.service';

/**
 * ROW 5, KEPT BY DECISION 93: somebody waiting for the organisation's approval is not yet let into it, so the check-in page and the weekly report refuse them too, as the board and the reports already did.
 *
 * Someone held for a seat, who had a sign-in, read the board, every report and a colleague's words: only the invitation page
 * and the people waiting for the organisation's approval were turned away. Every read of a check-in now refuses them first,
 * with the one sentence the invitation page already gives. Read through the real services, as the person held and as a
 * person who is not held (who must not be told they are).
 */
const GROUND = 'g1';
const HELD = 'u-waiting';
const IN = 'u-in';

const ground = {
  id: GROUND, organizationId: 'org1', initiatorId: 'u-lead', createdByUserId: null, scenario: 'OKR_ALIGNMENT', peersVisibleToEachOther: true, cadence: 'WEEKLY',
  participants: [
    { id: 'p-lead', userId: 'u-lead', partyType: 'INITIATOR', managingOnly: true, createdAt: new Date('2026-09-01'), user: { firstName: 'Funmi', lastName: 'Eze' } },
    { id: 'p-in', userId: IN, partyType: 'PARTICIPANT', managingOnly: false, createdAt: new Date('2026-09-02'), user: { firstName: 'Chidi', lastName: 'Okoro' } },
    { id: 'p-held', userId: HELD, partyType: 'PARTICIPANT', managingOnly: false, createdAt: new Date('2026-09-03'), user: { firstName: 'Tobi', lastName: 'Adeyemi' } },
  ],
  report: null,
};

function prismaFor(home = 'org1', g: any = ground) {
  const reads = { findMany: jest.fn(async () => []), findFirst: jest.fn(async () => null), findUnique: jest.fn(async () => null), count: jest.fn(async () => 0), aggregate: jest.fn(async () => ({ _max: {}, _min: {}, _count: {} })) };
  const own: any = {
    groundParticipant: {
      findFirst: jest.fn(async ({ where }: any) => {
        const p = g.participants.find((x: any) => x.userId === where?.userId);
        return p ? { id: p.id, awaitingSeat: false } : null;
      }),
      findMany: async () => [],
    },
    /* The organisation their sign-in calls home, which for a guest is another company's (fifth review, item 1). */
    user: { findUnique: jest.fn(async ({ where }: any) => ({ role: 'MEMBER', organizationId: where?.id === HELD ? home : 'org1', id: where?.id })) },
    /* Waiting, as the one reader of waiting reads it (third review, item 6): their place here held, with a request for an admin's yes. */
    organizationMembership: { findUnique: jest.fn(async ({ where }: any) => ({ role: 'MEMBER', heldForASeat: where?.userId_organizationId?.userId === HELD && where?.userId_organizationId?.organizationId === 'org1' })), findMany: jest.fn(async () => []) },
    membershipRequest: { findFirst: jest.fn(async ({ where }: any) => (where?.userId === HELD && where?.organizationId === 'org1' && where?.status === 'PENDING' ? { id: 'r-held' } : null)), findMany: jest.fn(async () => []) },
    ground: { findUnique: jest.fn(async () => g), findFirst: jest.fn(async () => g) },
  };
  return new Proxy(own, {
    get(target: any, prop: string) {
      if (!(prop in target) && typeof prop === 'string' && !prop.startsWith('$') && prop !== 'then') target[prop] = { ...reads };
      return target[prop];
    },
  });
}

const reports = (prisma: any) => new ReportsService(prisma, {} as any, {} as any, {} as any, { get: () => 'http://localhost' } as any, { emit: () => Promise.resolve() } as any, { getSessionProgress: async () => null } as any, { tell: async () => [] } as any);

const reads: [string, string, (p: any, userId: string) => Promise<unknown>][] = [
  /* Updated 15 December 2026 (group C third review): the board and the reports refuse by the one reader of waiting first, which says what
     is true of them: the board and the reports open once an admin lets them in, and they can do their own check-in meanwhile. */
  ['the board', WAITING_FOR_AN_ADMINS_YES, (p, u) => new BoardService(p, { respond: async () => null } as any, { getSessionProgress: async () => null } as any, reports(p)).get(GROUND, u)],
  ['the report', WAITING_FOR_AN_ADMINS_YES, (p, u) => reports(p).get(GROUND, u, 'org1')],
  ['the weekly report', WAITING_FOR_AN_ADMINS_YES, (p, u) => new TheWeeklyReportService(p).read(GROUND, { userId: u, role: 'MEMBER', organizationId: 'org1' }, new Date(), null)],
];

describe.each(reads)('someone waiting for the organisation, reading %s', (_what, sentence, read) => {
  it('is refused in a plain sentence and reads nothing else', async () => {
    const err: any = await read(prismaFor(), HELD).then(() => null, (e) => e);
    expect(err).toBeInstanceOf(ForbiddenException);
    expect(err.message).toBe(sentence);
  });

  it('a person who is let in is never given that sentence', async () => {
    const err: any = await read(prismaFor(), IN).then(() => null, (e) => e);
    expect(String(err?.message ?? '')).not.toBe(sentence);
  });
});

/*
 * WANJIRU, WHOSE OWN ORGANISATION IS ANOTHER COMPANY (group C fifth review, item 1, a release blocker). She belongs to organisation A and was
 * added to a check-in at org1 past the free-guest limit, so her place at org1 is held with a request for an admin's yes. The refusal read
 * waiting in the organisation her sign-in calls home, A, where she waits for nobody, so org1's people and set-up, its references and its
 * evidence were served to her. Every read now asks about the check-in's own organisation.
 */
const grounds = (p: any) => new GroundsService(p, {} as any, {} as any, {} as any, {} as any, {} as any, { respond: async () => '' } as any);
const wanjirusReads: [string, (p: any, userId: string) => Promise<unknown>][] = [
  ...reads.map(([what, , read]) => [what, read] as [string, (p: any, userId: string) => Promise<unknown>]),
  ['the people and set-up', (p, u) => grounds(p).peopleAndSetup(GROUND, 'org1', u)],
  ['the references and resources', (p, u) => grounds(p).referencesAndResources(GROUND, u)],
  ['the evidence', (p, u) => grounds(p).referencesEvidence(GROUND, u, {} as any)],
];

describe.each(wanjirusReads)('a guest from another company waiting at this check-in\'s organisation, reading %s', (_what, read) => {
  it('is refused in the one sentence of waiting, whatever organisation her sign-in calls home', async () => {
    const err: any = await read(prismaFor('org-a'), HELD).then(() => null, (e) => e);
    expect(err).toBeInstanceOf(ForbiddenException);
    expect(err.message).toBe(WAITING_FOR_AN_ADMINS_YES);
  });

  it('a person who is let in is never given that sentence', async () => {
    const err: any = await read(prismaFor('org-a'), IN).then(() => null, (e) => e);
    expect(String(err?.message ?? '')).not.toBe(WAITING_FOR_AN_ADMINS_YES);
  });
});

/*
 * THE CHECK-IN PAGE, WHERE SOMEBODY WAITING DOES THEIR OWN CHECK-IN (Hafsah, 26 November 2026; group C sixth review).
 *
 * Updated 15 December 2026 (group C sixth review): this page was in the list above as "refused". But the chat a person answers in lives on
 * this page, so refusing it meant Pia, waiting, could not do the check-in every sentence we show her promises ("You can do your own check-in
 * in the meantime"); proved on gw_sweep_twentyday_c4 (prove-group-c-review-6.ts). The page is now served to her
 * narrowed, holding her own check-in and nothing else. The assertion is stricter than the refusal it replaces: it names everything that
 * must be absent, and the same page read by somebody let in carries what is absent here, so the check is not empty. Every other read above
 * stays refused, for her and for Wanjiru, whose sign-in belongs to another company.
 */
const theWholeCheckIn = {
  ...ground,
  brief: 'LEAD BRIEF the Q3 target is at risk',
  report: { sharedPicture: 'TEAM SUMMARY Chidi is behind on the Q3 number', status: 'RELEASED' },
  objectives: [{ id: 'o1', text: 'GOAL grow sales by a fifth' }],
  contextNotes: [{ id: 'n1', text: 'LEAD NOTE watch Chidi closely' }],
  joinToken: 'jt-secret-link',
  checkIns: [
    { id: 'c-in', participantId: 'p-in', sessionNumber: 1, status: 'COMPLETED' },
    { id: 'c-held', participantId: 'p-held', sessionNumber: 1, status: 'NOT_STARTED' },
  ],
};
const theCheckInPage = (p: any, u: string) => grounds(p).get(GROUND, 'org1', u) as Promise<any>;
const NOTHING_BUT_HERS = /Funmi|Eze|Chidi|Okoro|LEAD BRIEF|TEAM SUMMARY|GOAL grow|LEAD NOTE|jt-secret-link|c-in|p-in|p-lead/;

describe.each([['Tobi, whose own organisation is this one', 'org1'], ['Wanjiru, whose own organisation is another company', 'org-a']])('%s, waiting, opening the check-in page', (_who, home) => {
  it('is served only her own check-in: no colleague, summary, report, goal, set-up, note or link', async () => {
    const page = await theCheckInPage(prismaFor(home, theWholeCheckIn), HELD);
    expect(page.saying).toBe(WAITING_FOR_AN_ADMINS_YES);
    expect(page.participants.map((x: any) => x.id)).toEqual(['p-held']);
    expect(page.checkIns.map((x: any) => x.id)).toEqual(['c-held']);
    expect(page).toMatchObject({ report: null, baseline: null, brief: null, joinToken: null, objectives: [], commitments: [], contextItems: [], signals: [], contextNotes: [], settingsChanges: [], asks: {}, viewerRunsThisGround: false, viewerIsInitiator: false, mayChangeSetup: false });
    expect(Object.keys(page).sort()).toEqual(['asks', 'baseline', 'brief', 'cadence', 'checkIns', 'commitments', 'contextItems', 'contextNotes', 'heldForASeat', 'id', 'joinToken', 'label', 'mayChangeSetup', 'objectives', 'organizationId', 'participants', 'report', 'runsUntilEnded', 'saying', 'scenario', 'settingsChanges', 'signals', 'status', 'timelineDays', 'viewerIsInitiator', 'viewerRunsThisGround']);
    expect(JSON.stringify(page)).not.toMatch(NOTHING_BUT_HERS);
  });

  it('somebody let in reads the same check-in whole, so what is absent above is really there to leave out', async () => {
    const page = await theCheckInPage(prismaFor(home, theWholeCheckIn), IN);
    expect(page.saying).not.toBe(WAITING_FOR_AN_ADMINS_YES);
    expect(JSON.stringify(page)).toMatch(/Chidi|Funmi/);
  });
});

/*
 * WHAT THE ORGANISATION'S OWN CONTENT REACHES A CHECK-IN'S PROMPT (group C seventh and eighth reviews). A colleague's note, named, the Desk's
 * summaries and what the organisation keeps went into every check-in's prompt: to somebody waiting (who now does their own check-in on the
 * web), and to a guest let in, who by decision 36 gets no other check-in and no colleague's words. Now only somebody holding a member's role
 * here is given it, read once per turn by the real composer, and a role that cannot be read gives nothing. Read through the real composer and
 * the real context reader, as each person, over one store that answers like the database.
 */
const COLLEAGUE = 'COLLEAGUE NOTE call the supplier finance desk directly';
const DESK = 'DESK SUMMARY travel is booked through the office manager';
const KEPT = 'KEPT FOR THE ORGANISATION every supplier hold over a week goes to the finance lead';
function aStoreFor(place: { role: string; heldForASeat: boolean } | null | 'throws') {
  const answers: Record<string, any> = {
    'ground.findUnique': { id: GROUND, organizationId: 'org1', scenario: 'NEW_PROJECT', moment: 'STARTING', label: 'Launch week', mode: 'SHARED', timelineDays: 90, objectives: [], brief: null, status: 'ACTIVE', participants: [] },
    'groundParticipant.findUnique': { id: 'p-x', specificityHistory: [] },
    'whatWorked.findMany': [{ byName: 'Funmi Eze', about: 'supplier procurement hold delaying the contract', what: COLLEAGUE, offeredAt: new Date('2026-09-10') }],
    'knowledgeCard.findMany': [{ key: 'travel-policy', title: 'Travel policy' }],
    'deskDocument.findMany': [{ key: 'travel-policy', title: 'Travel policy', summary: DESK, forEveryone: true }],
    'organizationMemory.findMany': [{ id: 'k1', kind: 'FACT', text: KEPT, sourceLine: null, keptAt: new Date('2026-09-01') }],
  };
  return new Proxy({}, {
    get: (_t, model: string) => new Proxy({}, {
      get: (_t2, method: string) => async () => {
        if (`${model}.${String(method)}` === 'organizationMembership.findUnique') {
          if (place === 'throws') throw new Error('the database did not answer');
          return place;
        }
        const hit = answers[`${model}.${String(method)}`];
        if (hit !== undefined) return hit;
        return String(method).endsWith('Many') ? [] : String(method) === 'count' ? 0 : null;
      },
    }),
  }) as any;
}
async function thePromptFor(place: { role: string; heldForASeat: boolean } | null | 'throws') {
  const prisma = aStoreFor(place);
  const s = Object.create(ConversationService.prototype) as any;
  Object.assign(s, {
    anthropic: { keepTheFixedInstructions: () => {} }, prisma, prompts: { getActiveContent: async () => null },
    logger: { log: () => {}, warn: () => {}, error: () => {}, debug: () => {} }, config: { get: () => undefined },
    context: new ConversationContextService(prisma), documents: { forPrompt: async () => '' }, notes: { pendingFor: async () => [] }, coach: { stepFor: async () => null },
  });
  const checkIn = { id: 'c-x', groundId: GROUND, participantId: 'p-x', sessionNumber: 1, participant: { partyType: 'PARTICIPANT', roleAsDescribed: null, userId: 'u-x' } };
  return String(await s.composeSystemPrompt(checkIn, 'The supplier procurement hold is delaying the contract again this week.'));
}

describe.each([
  ['Tobi, waiting, whose own organisation is this one', { role: 'MEMBER', heldForASeat: true }],
  ['Wanjiru, waiting, whose own organisation is another company', { role: 'GUEST', heldForASeat: true }],
  ['a guest from another company who has been let in (decision 36)', { role: 'GUEST', heldForASeat: false }],
  ['somebody with no place here', null],
  ['anybody, when their role here cannot be read', 'throws'],
] as const)('%s, answering in their check-in', (_who, place) => {
  it('is given no colleague\'s note or name, nothing of the Desk, and nothing the organisation keeps', async () => {
    const prompt = await thePromptFor(place as any);
    expect(prompt).not.toMatch(/COLLEAGUE NOTE|Funmi|What somebody here wrote down/);
    expect(prompt).not.toMatch(/DESK SUMMARY|WHAT IS ON THE ORGANISATION'S DESK/);
    expect(prompt).not.toMatch(/KEPT FOR THE ORGANISATION|WHAT THIS ORGANISATION HAS ASKED US TO KEEP IN MIND/);
  });
});

describe.each([['a member', 'MEMBER'], ['a lead', 'LEAD'], ['an admin', 'ADMIN']])('%s let in here, saying the same', (_who, role) => {
  it('is given the colleague\'s note, named, the Desk and what the organisation keeps', async () => {
    const prompt = await thePromptFor({ role, heldForASeat: false });
    expect(prompt).toMatch(/Funmi Eze wrote, about "supplier procurement hold delaying the contract": COLLEAGUE NOTE/);
    expect(prompt).toContain(DESK);
    expect(prompt).toContain(KEPT);
  });
});
