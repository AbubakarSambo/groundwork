import { BadRequestException } from '@nestjs/common';
import { AssistantService } from './assistant.service';
import { CHECK_IN_SETUP_KIND, CHECK_IN_SETUP_PROMPT } from './a-check-in-set-up-by-talking';
import { GOAL_CHANGE_KIND } from './a-goal-changed-in-ask';
import { ORGANISATION_DOCUMENT_KIND } from './a-document-for-the-whole-organisation';
import { whatBecameOfTheReminders } from './follow-up-with-whoever-has-not-answered';
import { NOTHING_CHANGED, whatWasDone } from './what-was-done';
import { ReportsOnRequestService } from '../reports-on-request/reports-on-request.service';
import { aScriptedMind, aTeamLoopWorld } from '../team-loop/a-world-for-the-team-loop';

/**
 * A REPLY SAYS "DONE" ONLY FROM THE RESULT OF THE WRITE (Halden round 3, group 7). "I have updated the finance check-in" was said six times with
 * nothing written. Every lane that writes, sends or builds now says what was done from what its writer handed back (whatWasDone). Here each
 * writing lane gets a write that fails, or a draft that drops, and what Ebele reads is printed: it says plainly that nothing was changed, and
 * never that anything was done.
 */
const SAID_DONE = /\bI have (opened|updated|changed|added|sent|logged|written|started|attached)\b|\bDone\b|\bnow runs\b|\bis now\b/;

function aService(o: { parked: any; grounds?: any; knowledge?: any; leave?: any; timeSheets?: any; spending?: any; role?: string }) {
  const prisma: any = {
    person: {
      findFirst: jest.fn(async () => ({ id: 'p1', externalId: 'x-ebele', active: true, linkedUserId: 'u-ebele', email: 'ebele@halden.test', phone: '+2347000100001' })),
      findMany: jest.fn(async () => []),
    },
    user: { findUnique: jest.fn(async () => ({ id: 'u-ebele', email: 'ebele@halden.test', firstName: 'Ebele', phoneNumber: null })) },
    organization: { findUnique: jest.fn(async () => ({ id: 'org-h', name: 'Halden', whatsappAddOnOn: false })) },
    organizationMembership: { findUnique: jest.fn(async () => ({ role: o.role ?? 'ADMIN' })) },
    ground: { findFirst: jest.fn(async () => null), findMany: jest.fn(async () => []) },
    groundParticipant: { findMany: jest.fn(async () => []) },
    groundDocument: { findMany: jest.fn(async () => []) },
    checkIn: { findFirst: jest.fn(async () => null) },
    assistantTurn: { count: jest.fn(async () => 0), createMany: jest.fn(async () => ({ count: 2 })), findMany: jest.fn(async () => []) },
    assistantProposal: {
      findFirst: jest.fn(async () => o.parked),
      findMany: jest.fn(async () => []),
      create: jest.fn(async ({ data }: any) => ({ id: 'pr-new', ...data })),
      update: jest.fn(async ({ data }: any) => data),
      updateMany: jest.fn(async () => ({ count: 1 })),
    },
    spendRequest: { findFirst: jest.fn(async () => null) },
  };
  const none = { start: async () => { throw new Error('none'); } } as any;
  const service = new AssistantService(
    prisma, { respond: jest.fn(async () => { throw new Error('model off for these tests'); }) } as any,
    (o.knowledge ?? { retrieve: jest.fn(async () => ({ cards: [], truncated: false })) }) as any,
    { waitingAcrossTheOrg: async () => ({ waiting: [], waitedOn: [] }) } as any,
    { statusFor: async () => ({ roleName: null, gates: [], left: [] }) } as any,
    { pendingFor: async () => [], decide: async () => { throw new Error('none'); } } as any,
    none, { forPerson: async () => { throw new Error('none'); } } as any,
    { read: async () => ({ read: false, because: 'none' }) } as any,
    { sendRoundDigest: async () => { throw new Error('none'); } } as any,
    (o.grounds ?? {}) as any, undefined, undefined, o.leave, o.timeSheets, o.spending,
  );
  return { service, prisma };
}

/** What Ebele reads after she presses Yes on what was said back. */
async function whatSheReadsAfterYes(s: ReturnType<typeof aService>): Promise<string> {
  const r: any = await s.service.answerAProposal('org-h', 'p1', 'pk', 'yes');
  const said = (r?.blocks ?? []).filter((b: any) => b.type === 'text').map((b: any) => b.body).join('\n');
  console.log(`WHAT EBELE READS\n${said}`);
  return said;
}

function saysNothingWasChanged(said: string) {
  expect(said).toMatch(/Nothing was changed\.$|Nothing was changed\. You can ask me who is still outstanding at any time\.$/);
  expect(said).not.toMatch(SAID_DONE);
}

const parked = (kind: string, payload: any, summary = 'Shall I do this?') => ({ id: 'pk', kind, state: 'PARKED', summary, payload, createdAt: new Date() });

beforeAll(() => jest.useFakeTimers({ now: new Date('2026-11-30T09:00:00Z'), doNotFake: ['nextTick', 'setImmediate', 'setTimeout', 'setInterval', 'queueMicrotask', 'clearTimeout', 'clearInterval', 'clearImmediate', 'performance'] }));
afterAll(() => jest.useRealTimers());

describe('the one function that says what was done', () => {
  it('says a thing done only when its writer handed back what it wrote', () => {
    expect(whatWasDone({ kind: 'written', wrote: 'lr-1', says: 'I have sent your leave request to Musa.' })).toBe('I have sent your leave request to Musa.');
    expect(whatWasDone({ kind: 'written', wrote: null, says: 'I have sent your leave request to Musa.' })).toBe(NOTHING_CHANGED);
    expect(whatWasDone([])).toBe('Nothing was changed.');
    expect(whatWasDone({ kind: 'not written', why: 'I could not send it.' })).toBe('I could not send it. Nothing was changed.');
  });

  it('says what went and what did not when only some of it was written, and never "nothing was changed" then', () => {
    const said = whatWasDone([{ kind: 'written', wrote: 'g1', says: 'I have opened "Finance".' }, { kind: 'not written', why: 'I could not open "Federal".' }]);
    expect(said).toBe('I have opened "Finance". I could not open "Federal".');
  });

  it('the set-up model is told it never reports a change, in the words that run', () => {
    expect(CHECK_IN_SETUP_PROMPT).toContain('You never report a change. Only Groundwork says what was done, from what was written, once it is done.');
  });
});

describe('each lane that writes, when the write fails or the draft drops, says nothing was changed', () => {
  it('setup: a check-in that could not be opened', async () => {
    const s = aService({
      parked: parked(CHECK_IN_SETUP_KIND, { asked: 'confirm', said: [], changes: [], newOnes: [{ name: 'Finance', updatesOn: 'the month-end close', brief: 'Each week you tell me where the month-end close stands.', cadence: 'WEEKLY', scenario: 'REGULAR_READ', people: [{ name: 'Patience Okoro', email: 'patience@halden.test' }] }] }, 'Here is the check-in I will open. Shall I open it?'),
      grounds: { create: jest.fn(async () => { throw new BadRequestException('A check-in called "Finance" is already open.'); }) },
    });
    const said = await whatSheReadsAfterYes(s);
    expect(said).toBe('I could not open "Finance". A check-in called "Finance" is already open. Nothing was sent. Nothing was changed.');
    saysNothingWasChanged(said);
  });

  it('goal change: the goal changed since she said it, so the draft dropped', async () => {
    const s = aService({ parked: parked(GOAL_CHANGE_KIND, { groundId: 'g1', said: { changes: true, replaces: ['o1'], aim: 'A waitlist of 50 shops', target: 50 }, message: 'The goal is now a waitlist of 50 shops.' }) });
    const said = await whatSheReadsAfterYes(s);
    expect(said).toBe('The goals on that check-in have changed since you said this. Say the change again and I will say it back. Nothing was changed.');
    saysNothingWasChanged(said);
  });

  it('team loop: the reminders that could not be sent', () => {
    const said = whatBecameOfTheReminders([{ name: 'Patience', says: 'The reminder to Patience could not be sent, because she has no address on record.', nudged: false }]);
    console.log(`WHAT EBELE READS\n${said}`);
    expect(said).toBe('I could not send any reminder. The reminder to Patience could not be sent, because she has no address on record. Nothing was changed. You can ask me who is still outstanding at any time.');
    saysNothingWasChanged(said);
  });

  it('team loop: her yes to a standing instruction that could not be switched on', async () => {
    const at = new Date('2026-11-11T10:00:00Z');
    const x = await aTeamLoopWorld({ mind: aScriptedMind({ instruction: { kind: 'collect_and_report', reportWeekday: 5 } }), now: at });
    await x.service.hearHer({ organizationId: 'org-1', userId: 'u-ebele', message: "Get everyone's updates and email me Friday." });
    x.t.persistentJob.update = async () => { throw new Error('the database is not answering'); };
    const said = (await x.service.hearHer({ organizationId: 'org-1', userId: 'u-ebele', message: 'Yes' })) ?? '';
    console.log(`WHAT EBELE READS\n${said}`);
    expect(said).toBe('I could not start it just now, so nobody has been asked anything. Tell me again in a little while. Nothing was changed.');
    saysNothingWasChanged(said);
    expect(x.t.persistentJob.rows.find((j: any) => j.kind.startsWith('standing:')).state).toBe('proposed');
  });

  it('reports on request: a report that could not be written', async () => {
    const write = (ReportsOnRequestService.prototype as any).write;
    const said: string = await write.call({ sources: async () => [], extractor: () => null }, { id: 'r1', organizationId: 'org-h', userId: 'u-ebele' }, { about: null, said: [], sections: [{ heading: 'Cash', sourceIds: ['s1'] }] }, 'whatsapp');
    console.log(`WHAT EBELE READS\n${said}`);
    expect(said).toBe('I could not write the report just now. Your outline is kept, so tell me to try again when you are ready. Nothing was changed.');
    saysNothingWasChanged(said);
  });

  it('documents to the Desk: a document the Desk could not keep', async () => {
    const s = aService({
      parked: parked(ORGANISATION_DOCUMENT_KIND, { title: 'Travel policy', fileName: 'travel-policy.pdf', words: 'Staff book travel two weeks ahead.', inIt: null }),
      knowledge: { ingestDocument: jest.fn(async () => { throw new Error('the store is down'); }) },
    });
    const said = await whatSheReadsAfterYes(s);
    expect(said).toBe('I could not add "Travel policy" to the Desk. Nothing was changed.');
    saysNothingWasChanged(said);
  });

  it('leave: a request the leave suite would not take', async () => {
    const s = aService({ parked: parked('leave_request', { startsOn: '2026-12-07', endsOn: '2026-12-09' }), leave: { ask: jest.fn(async () => { throw new BadRequestException('Those days overlap a request you already have.'); }) } });
    const said = await whatSheReadsAfterYes(s);
    expect(said).toBe('I could not send it. Those days overlap a request you already have. Nothing was changed.');
    saysNothingWasChanged(said);
  });

  it('leave: a draft that dropped its days', async () => {
    const s = aService({ parked: parked('leave_request', {}), leave: { ask: jest.fn() } });
    const said = await whatSheReadsAfterYes(s);
    expect(said).toBe('There is no leave request waiting to be sent. Tell me the days again and I will ask. Nothing was changed.');
    saysNothingWasChanged(said);
  });

  it('hours: entries the time sheets would not keep', async () => {
    const s = aService({
      parked: parked('hours_entry', { onDay: '2026-11-30', entries: [{ client: 'Atlas', hours: 6 }] }),
      timeSheets: { forChat: jest.fn(async () => ({ clients: ['Atlas'], approverFirstName: 'Musa' })), record: jest.fn(async () => { throw new BadRequestException('That week is already approved.'); }) },
    });
    const said = await whatSheReadsAfterYes(s);
    expect(said).toBe('I could not send it. That week is already approved. Nothing was changed.');
    saysNothingWasChanged(said);
  });

  it('hours: a write that kept no entries is never said logged', async () => {
    const s = aService({
      parked: parked('hours_entry', { onDay: '2026-11-30', entries: [{ client: 'Atlas', hours: 6 }] }),
      timeSheets: { forChat: jest.fn(async () => ({ clients: ['Atlas'], approverFirstName: 'Musa' })), record: jest.fn(async () => ({ recorded: 0 })) },
    });
    const said = await whatSheReadsAfterYes(s);
    expect(said).toBe(NOTHING_CHANGED);
  });

  it('spending: a request the spending suite handed nothing back for', async () => {
    const s = aService({
      parked: parked('spend_request', { amount: 12000, what: 'fuel for the Kisumu trip', currency: 'KES' }),
      spending: { checkForChat: jest.fn(async () => ({ currency: 'KES', approverFirstName: 'Musa' })), ask: jest.fn(async () => ({})) },
    });
    const said = await whatSheReadsAfterYes(s);
    expect(said).toBe(NOTHING_CHANGED);
    saysNothingWasChanged(said);
  });

  it('and when the write goes through, the same lane says it was done, from the write', async () => {
    const s = aService({
      parked: parked('spend_request', { amount: 12000, what: 'fuel for the Kisumu trip', currency: 'KES' }),
      spending: { checkForChat: jest.fn(async () => ({ currency: 'KES', approverFirstName: 'Musa' })), ask: jest.fn(async () => ({ id: 'sr-1' })) },
    });
    const said = await whatSheReadsAfterYes(s);
    expect(said).toBe('I have sent your request to spend KES 12,000 on fuel for the Kisumu trip to Musa. It is not approved until they decide, and nothing is spent until then.');
  });
});
