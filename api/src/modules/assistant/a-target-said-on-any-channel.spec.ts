import { askGroundwork, textOf } from './request-92-harness';
import { A_SAY_BACK_WAITING_PROMPT } from './who-a-message-is-for';
import { GOAL_CHANGE_PROMPT } from './a-goal-changed-in-ask';

/*
 * D-226 and D-227 (20-day run, day 02, retest 2). Kwabena's target on WhatsApp was taken as the answer to a goal draft from the week before,
 * which was then offered to him twice; by email, his "Yes, that is right. Her name is Nana Ama, though." to the right say-back kept nothing.
 * WhatsApp and email reach the same owner as Ask (a-goal-changed-in-ask.ts); these read what he reads.
 */
/* Changed 17 December 2026 (D-242M): each target is said in the one sentence a set-up says a target in, with its day, and its holder named
   as the record names them, never as the model wrote them. Nana Ama's first name on record is "Nana Ama"; the model wrote "Nana". */
const SAY_BACK = 'I will add these 3 targets to “D2R Tax hours”, and the board will track them. The team\'s target is Billable hours by 31 January, 150 billable hours, due on Sunday 31 January. Selorm\'s target is Billable hours by 31 January, 90 billable hours, due on Sunday 31 January, because she carries the bigger clients. Nana Ama\'s target is Billable hours by 31 January, 60 billable hours, due on Sunday 31 January. Is that right?';
const SAID = 'Hello, please put a target on D2R Tax hours: 150 billable hours by 31 January, Selorm 90 because she carries the bigger clients, Nana Ama 60. Kwabena';
const ADDS = {
  changes: true,
  adds: [
    { checkIn: 'D2R Tax hours', aim: 'Billable hours by 31 January', target: 150, unit: 'billable hours', whose: 'The team', dueOn: '2027-01-31' },
    { checkIn: 'D2R Tax hours', aim: 'Billable hours by 31 January', target: 90, unit: 'billable hours', whose: 'Selorm', because: 'She carries the bigger clients', dueOn: '2027-01-31' },
    { checkIn: 'D2R Tax hours', aim: 'Billable hours by 31 January', target: 60, unit: 'billable hours', whose: 'Nana', dueOn: '2027-01-31' },
  ],
};

function asKwabena(saysBack: any) {
  const extract = jest.fn(async (prompt: string) => (prompt === A_SAY_BACK_WAITING_PROMPT ? saysBack : prompt === GOAL_CHANGE_PROMPT ? ADDS : null));
  const h = askGroundwork({ userId: 'kwabena', role: 'LEAD', engine: { extract, respond: jest.fn(async () => { throw new Error('off'); }) } });
  h.prisma.ground.findMany = jest.fn(async () => [{
    id: 'g-tax', label: 'D2R Tax hours', objectives: [],
    participants: [
      { id: 'p-kwabena', partyType: 'INITIATOR', nameGiven: 'Kwabena Boateng', user: { id: 'kwabena', firstName: 'Kwabena' } },
      { id: 'p-selorm', partyType: 'PARTICIPANT', nameGiven: 'Selorm Agbeko', user: { id: 'selorm', firstName: 'Selorm' } },
      { id: 'p-nana', partyType: 'PARTICIPANT', nameGiven: 'Nana Ama Owusu', user: { id: 'nana', firstName: 'Nana Ama' } },
    ],
  }]) as any;
  (h.prisma as any).person = { findFirst: jest.fn(async () => ({ id: 'p1', externalId: 'kwabena', linkedUserId: 'kwabena' })) };
  (h.prisma as any).user = { findUnique: jest.fn(async () => ({ id: 'kwabena', role: 'MEMBER', organizationId: 'org-a' })) };
  const createObjective = jest.fn(async () => ({ id: 'o1' }));
  (h.service as any).board = { createObjective };
  (h.service as any).signedInAs = jest.fn(async () => 'kwabena');
  const parked = { id: 'gc1', kind: 'goal_change', state: 'PARKED', summary: SAY_BACK, payload: { groundId: 'g-tax', said: ADDS, message: SAID } };
  return { ...h, createObjective, parked };
}

describe('a yes with a note beside it keeps the targets said back (D-227)', () => {
  it('"Yes, that is right. Her name is Nana Ama, though." keeps all three, each with its holder, and he reads that they are kept', async () => {
    const k = asKwabena({ does: 'yes', answer: 'Yes, that is right.', besides: 'Her name is Nana Ama, though.' });
    jest.spyOn(k.service as any, 'withWhatElseTheySaid').mockImplementation(async (...a: any[]) => a[3]);
    const read = textOf(await (k.service as any).resolveParked('org-a', 'p1', 'kwabena', k.parked, 'Yes, that is right. Her name is Nana Ama, though.'));
    expect(read).toBe('Done. I have added the 3 targets to “D2R Tax hours”, and the board now tracks them.');
    expect((k.createObjective.mock.calls as any[]).map((c) => [c[2].ownerParticipantId, c[2].target])).toEqual([[null, 150], ['p-selorm', 90], ['p-nana', 60]]);
  });

  it('a plain no keeps nothing', async () => {
    const k = asKwabena({ does: 'no' });
    const read = textOf(await (k.service as any).resolveParked('org-a', 'p1', 'kwabena', k.parked, 'No.'));
    expect(read).not.toMatch(/Done/);
    expect(k.createObjective).not.toHaveBeenCalled();
  });
});

describe('a target on a named check-in comes before a goal draft left open (D-226)', () => {
  it('Kwabena reads his targets said back, never the old draft\'s next question, and the old draft is let go for good', async () => {
    const k = asKwabena(null);
    const updateMany = jest.fn(async () => ({ count: 1 }));
    (k.prisma as any).objectiveDraft = {
      findFirst: jest.fn(async () => ({ id: 'd-old', workingTitle: 'No, not a note. A target. Nana Ama\'s share of the 140 hours is 60', state: 'DRAFTING', proposedMeasure: 'hours' })),
      updateMany,
    };
    k.prisma.assistantTurn.findMany = jest.fn(async () => [{ lane: 'set_an_objective' }]) as any;
    const read = textOf(await (k.service as any).answer('org-a', 'p1', 'kwabena', SAID, false, undefined, 'kwabena', false, { kind: 'wants' }));
    expect(read).toBe(SAY_BACK);
    expect(read).not.toMatch(/No, not a note|What is the number/);
    expect(updateMany).toHaveBeenCalledWith({ where: { organizationId: 'org-a', initiatorExternalId: 'kwabena', state: { in: ['DRAFTING', 'CONTESTED'] } }, data: { state: 'ABANDONED' } });
  });
});
