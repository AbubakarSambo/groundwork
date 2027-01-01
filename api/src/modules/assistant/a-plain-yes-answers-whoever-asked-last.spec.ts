import { anOrganisationToSetUp, ORG } from './an-organisation-to-set-up-for-specs';
import { WHAT_A_MESSAGE_IS_SCHEMA, itIsForACheckIn } from './who-a-message-is-for';
import { aSayBackWaitingFor } from './a-check-in-set-up-by-talking';
import { anInboundHarness } from '../whatsapp/a-whatsapp-inbound-harness';

/**
 * A PLAIN YES ANSWERS WHOEVER ASKED LAST (live, 31 December 2026). Femi's "Yes" to "Shall I log 6 hours ... and send it to an admin to approve?" was
 * read as an answer in the check-in waiting for him, which opened, and no hours were kept. The model here always makes that mistake, or the
 * opposite one, so what decides is the record of what was asked (who-asked-last.ts).
 */
const T = (minute: number) => new Date(Date.UTC(2027, 0, 4, 18, minute));
type World = {
  /** What Ask said last, and when. */ said?: { content: string; at: Date };
  parked?: { kind: string; summary: string; at: Date };
  job?: { kind: string; at: Date };
  confirm?: Date;
  /** The check-in's own last question, once it is running. */ checkInAsked?: Date;
  /** The last message sent about the check-in, such as its invitation. */ sent?: Date;
  reads?: 'answer' | 'request';
};

function world(w: World) {
  const engine = {
    respond: jest.fn(async () => ''),
    extract: jest.fn(async (_p: string, _h: any[], tool: any) => (tool?.name === WHAT_A_MESSAGE_IS_SCHEMA.name ? { is: w.reads ?? 'answer', check_in: 1, means: { kind: 'agreement' } } : null)),
  };
  const o = anOrganisationToSetUp({ engine });
  const p: any = o.prisma;
  (o.assistant as any).prompts = { getActive: async () => null };
  if (w.parked) o.proposals.push({ id: 'pr-1', state: 'PARKED', kind: w.parked.kind, summary: w.parked.summary, personExternalId: 'p-grace', payload: {}, createdAt: w.parked.at } as any);
  p.assistantProposal.findMany = jest.fn(async (q: any) => o.proposals.filter((x: any) => x.state === 'PARKED' && !q.where.kind?.notIn?.includes(x.kind)));
  p.assistantProposal.updateMany = jest.fn(async () => ({ count: 0 }));
  p.assistantTurn.findMany = jest.fn(async () => (w.said ? [{ role: 'assistant', content: w.said.content, createdAt: w.said.at }] : []));
  p.persistentJob = { findMany: jest.fn(async (q: any) => (w.job && !q.where.kind ? [{ kind: w.job.kind, createdAt: w.job.at }] : [])) };
  p.ground = { findMany: jest.fn(async (q: any) => (w.confirm && q.where.status === 'AWAITING_LEAD' ? [{ id: 'g-new', label: 'New one', createdAt: w.confirm }] : [])) };
  p.conversationTurn = { findMany: jest.fn(async (q: any) => (w.checkInAsked && q.where.role === 'AI' ? [{ checkInId: 'ci-1', createdAt: w.checkInAsked }] : [])) };
  const yes = () => o.assistant.whatTheMessageIs(ORG, 'pid-grace', {
    message: 'Yes', channel: 'whatsapp', open: [{ id: 'ci-1', label: 'Cold Storage Market Study' }], sentAbout: w.sent ? { checkInId: 'ci-1', at: w.sent.getTime() } : null,
  } as any);
  return { ...o, yes };
}

const asks = (kind: string, summary: string) => (at: Date): World => ({ parked: { kind, summary, at }, said: { content: summary, at: new Date(at.getTime() + 20) } });
const KINDS: [string, (at: Date) => World, string][] = [
  /* What is said about hours is never kept in their history (hours-and-spending-through-ask-groundwork), so the last turn kept is an older one. */
  ['hours', (at) => ({ parked: { kind: 'hours_entry', summary: 'Shall I log 6 hours on Cold Storage Market Study and send it to an admin to approve?', at }, said: { content: 'You have 12 days of leave left.', at: T(0) } }), 'request'],
  ['leave', asks('leave_request', 'You asked for leave from 25 to 29 January. Shall I send it to an admin to approve?'), 'request'],
  ['spending', asks('spend_request', 'I will send your request to spend 1,800 on a cable. Shall I send it?'), 'request'],
  ['equipment', asks('equipment_change', 'Shall I put the Dell laptop down as with Zainab?'), 'request'],
  ['a new check-in', asks('check_in_setup', 'Here is the check-in I will open. Shall I open it?'), 'request'],
  ['a colleague’s question about a request', (at) => ({ parked: { kind: 'leave_question', summary: 'Wairimu asked you a question about your leave.', at } }), 'request'],
  ['a check-in waiting for them to confirm it', (at) => ({ confirm: at }), 'request'],
  ['a message to pass on', (at) => ({ job: { kind: 'carry:message', at } }), 'carry'],
  ['an instruction said back', (at) => ({ job: { kind: 'standing:ask', at } }), 'instruction'],
];

describe('a plain yes answers whoever asked last', () => {
  it.each(KINDS)('%s, asked after a check-in was sent and not started: the yes is its yes', async (_n, asked, is) => {
    const r: any = await world({ ...asked(T(30)), sent: T(1) }).yes();
    expect([r.is, r.checkInId]).toEqual([is, null]);
    expect(itIsForACheckIn(r)).toBe(false);
  });
  it.each(KINDS)('%s, asked while a check-in is running: the yes is its yes', async (_n, asked, is) => {
    const r: any = await world({ ...asked(T(30)), checkInAsked: T(10), sent: T(10) }).yes();
    expect([r.is, r.checkInId]).toEqual([is, null]);
  });
  it.each(KINDS)('%s, and then the running check-in asked its own question: the yes stays in the check-in, whatever the model read', async (_n, asked) => {
    for (const reads of ['answer', 'request'] as const) {
      const r: any = await world({ ...asked(T(10)), checkInAsked: T(30), reads }).yes();
      expect([r.is, r.checkInId]).toEqual(['answer', 'ci-1']);
    }
  });
  it.each(KINDS)('%s, and then an invitation to a check-in came: the yes begins the check-in', async (_n, asked) => {
    const r: any = await world({ ...asked(T(10)), sent: T(30), reads: 'request' }).yes();
    expect([r.is, r.checkInId]).toEqual(['answer', 'ci-1']);
  });
  it('hours said back, with an older Ask answer the last turn kept, are read as waiting when a message comes in; once something newer is said, they are not', async () => {
    const w = world({ ...KINDS[0][1](T(30)) });
    expect((await aSayBackWaitingFor(w.prisma, ORG, 'p-grace', true))?.said).toContain('Shall I log 6 hours');
    w.prisma.assistantTurn.findMany = jest.fn(async () => [{ content: 'Your next check-in is on Friday.', createdAt: T(40) }]) as any;
    expect(await aSayBackWaitingFor(w.prisma, ORG, 'p-grace', true)).toBeNull();
  });
  it('with something said since that asked nothing, the reading stands', async () => {
    const r: any = await world({ said: { content: 'Done. The Dell laptop is on the list.', at: T(30) }, checkInAsked: T(10), reads: 'request' }).yes();
    expect(r.is).toBe('request');
  });
  it('something kept to be asked later was never asked, so it takes nobody’s yes', async () => {
    const r: any = await world({ parked: { kind: 'role_share_from_check_in', summary: 'May I show this on the role map?', at: T(30) }, checkInAsked: T(20) }).yes();
    expect([r.is, r.checkInId]).toEqual(['answer', 'ci-1']);
  });
});

describe('the WhatsApp door tells the reading what it sent last about a check-in', () => {
  it('with when it went', async () => {
    const at = new Date(Date.now() - 60_000);
    const h = anInboundHarness({ open: [{ id: 'ci-1', label: 'Federal liaison' }], sends: [{ checkInId: 'ci-1', kind: 'checkin-open:template', createdAt: at }] } as any);
    await h.service.handle('org-1', h.message('The letter went on Friday'), 'ours');
    expect(h.assistant.whatTheMessageIs.mock.calls[0][2].sentAbout).toEqual({ checkInId: 'ci-1', at: at.getTime() });
  });
});
