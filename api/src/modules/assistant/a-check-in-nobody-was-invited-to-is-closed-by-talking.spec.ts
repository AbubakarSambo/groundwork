import { BadRequestException } from '@nestjs/common';
import { AssistantService } from './assistant.service';
import { theModelsTurn, saidBack, itIsHersAlone } from './a-check-in-set-up-by-talking';
import { whatWasDone } from './what-was-done';

/**
 * A CHECK-IN NOBODY WAS INVITED TO, CLOSED BY TALKING (20-day run day 02, D-177). Sipho's "Actually cancel D2 Payables daily. We will cover
 * it in the Monday meeting instead." got "I cannot cancel D2 Payables daily here ... it is still running and next asks everybody today",
 * while it waited for an admin and had invited nobody.
 */
describe('Sipho closes D2 Payables daily', () => {
  const live = [
    { id: 'g-pay', label: 'D2 Payables daily', brief: null, cadence: 'DAILY', waitsForAnAdmin: true, people: [] },
    { id: 'g-tax', label: 'D2 Tax weekly', brief: null, cadence: 'WEEKLY', people: [] },
  ];
  const nothing = { newOnes: [], changes: [], asked: 'talking', said: [] } as any;

  it('is said back first, and closing it is the only thing said', () => {
    const taken = theModelsTurn({ reply: 'x', changes: [{ checkIn: 1, close: true }] }, nothing, [], 'sipho', 'Actually cancel D2 Payables daily', live as any);
    expect(saidBack(taken!.so)).toBe('I will close "D2 Payables daily". Nobody in it has been invited, so nobody is told anything. Shall I make this change?');
    expect(itIsHersAlone(taken!.so)).toBe(false);
  });

  it('is never offered for one that has invited its people', () => {
    const taken = theModelsTurn({ reply: 'x', changes: [{ checkIn: 2, close: true }] }, nothing, [], 'sipho', 'cancel D2 Tax weekly', live as any);
    expect(taken?.so.changes ?? []).toEqual([]);
  });

  it('says it was closed only from what the writer returned', () => {
    expect(whatWasDone({ kind: 'closed', groundId: 'g-pay', label: 'D2 Payables daily' })).toBe('I have closed "D2 Payables daily". Nobody in it had been invited, so nobody was told anything.');
  });
});

/**
 * A PROJECT CLOSED BY TALKING (the 27 December Busara recording). Rafiki said the last milestones were done, what was learned, and "Please close the
 * Mavuno project", and nothing was closed: its run was over, so it was on no list Ask read, and Ask could close only a check-in nobody was in.
 */
describe('Rafiki closes the Mavuno project', () => {
  const project = (more: object = {}) => ({
    id: 'g-mav', label: 'Savings groups for coffee farmers', brief: null, cadence: null, people: [], client: 'Mavuno Demo Trust', runIsOver: true,
    closing: {
      endings: [{ value: 'APPROVED', label: 'What was set is delivered as planned.' }, { value: 'REVISION_NEEDED', label: 'What was set can still be delivered, with a change to the plan.' }],
      open: [{ id: 'm-1', name: 'data collection complete' }, { id: 'm-2', name: 'the final report' }],
    },
    ...more,
  });
  const nothing = { newOnes: [], changes: [], asked: 'talking', said: [] } as any;
  const why = 'Groups save more when they choose their own goal.';
  const read = (closing: any, live: any = project(), was = nothing, other: object = {}) => theModelsTurn({ reply: 'x', changes: [{ checkIn: 1, closing, ...other }] }, was, [], 'rafiki', 'Please close the Mavuno project', [live] as any)?.so.changes ?? [];
  const asked = { outcome: 1, why, finished: [{ milestone: 1 }, { milestone: 2, accepted: true }, { milestone: 9 }] };

  it('is said back with the milestones, the outcome, the reason and who is told, and always waits for his yes', () => {
    const changes = read(asked);
    const so = { ...nothing, changes };
    expect(saidBack(so)).toBe('I will mark the final report as accepted by the client. I will mark data collection complete as delivered. I will close "Savings groups for coffee farmers". The outcome will say "What was set is delivered as planned.", and the reason will say "Groups save more when they choose their own goal." Everybody in it gets an email that says it has closed and how it ended, and they can read the reason. Nobody is asked anything more in it, and it goes into your history. A closed project cannot be opened again. Shall I make this change?');
    expect(itIsHersAlone(so)).toBe(false);
  });

  it('closes on nothing guessed: no reason, or an outcome its page does not offer, is no closing', () => {
    expect(read({ outcome: 1, why: ' ' })).toEqual([]);
    expect(read({ outcome: 7, why })).toEqual([]);
    expect(read(asked, project({ closing: undefined }))).toEqual([]);
  });

  it('takes no other change once its run is over, and keeps the closing while he talks on', () => {
    expect(read(undefined, project(), nothing, { cadence: 'DAILY' })).toEqual([]);
    const first = { ...nothing, changes: read(asked) };
    expect(read(undefined, project(), first)[0].closing?.ending.value).toBe('APPROVED');
  });

  const service = (over: { propose?: jest.Mock; projects?: any[] } = {}) => {
    const done: string[] = [];
    const propose = over.propose ?? jest.fn(async () => { done.push('closed'); });
    const board = { updateWorkItem: jest.fn(async (_g: string, i: string, _u: string, d: any) => { done.push(`${i} ${d.stage}`); }) };
    const findMany = jest.fn(async () => over.projects ?? []);
    const prisma = { ground: { findMany }, workItem: { findMany: async () => [{ id: 'm-0', groundId: 'g-mav', name: 'pilot', stage: 'Accepted' }, { id: 'm-2', groundId: 'g-mav', name: 'the final report', stage: 'Planned' }] } };
    const s: any = Object.create(AssistantService.prototype);
    Object.assign(s, { prisma, board, moduleRef: { get: () => ({ propose }) } });
    return { s, done, propose, findMany };
  };

  it('his yes marks the milestones first, then closes it the way its page does, as him', async () => {
    const { s, done, propose } = service();
    const out = await s.closeTheProject('u-rafiki', read(asked)[0]);
    expect(done).toEqual(['m-1 Delivered', 'm-2 Accepted', 'closed']);
    expect(propose).toHaveBeenCalledWith('g-mav', 'u-rafiki', 'APPROVED', why);
    expect(whatWasDone(out)).toBe('I have closed "Savings groups for coffee farmers", and everybody in it is told by email. The outcome says "What was set is delivered as planned." Data collection complete and the final report are marked as finished. It goes into your history.');
  });

  it('says it was not closed when the page would refuse it, and which milestones were marked all the same', async () => {
    const { s } = service({ propose: jest.fn(async () => { throw new BadRequestException('This check-in has already ended, so there is nothing more to do here.'); }) });
    expect(await s.closeTheProject('u-rafiki', read(asked)[0])).toEqual(expect.objectContaining({ kind: 'not changed', why: 'It was not closed. This check-in has already ended, so there is nothing more to do here. Data collection complete and the final report are still marked as finished.' }));
  });

  it('is offered only to whoever runs it and is in it, one whose run is over included, with only its open milestones and no "not settled yet"', async () => {
    const { s, findMany } = service({ projects: [{ id: 'g-mav', label: 'Savings groups for coffee farmers', status: 'STALLED', scenario: 'WORKPLAN_BUDGET', kindOfWork: 'a funded project', objectives: [] }] });
    const p = (await s.whatClosingEachProjectNeeds('org', 'u-rafiki')).get('g-mav');
    expect(p.runIsOver).toBe(true);
    expect(p.closing.open).toEqual([{ id: 'm-2', name: 'the final report' }]);
    expect(p.closing.endings.map((e: any) => e.value)).toEqual(['APPROVED', 'REVISION_NEEDED']);
    const where = (findMany.mock.calls as any)[0][0].where;
    expect(where).toEqual(expect.objectContaining({ organizationId: 'org', initiatorId: 'u-rafiki', participants: { some: { userId: 'u-rafiki' } } }));
    expect(where.status.notIn).toEqual(expect.arrayContaining(['CLOSED', 'RESOLVED', 'AWAITING_LEAD']));
  });
});
