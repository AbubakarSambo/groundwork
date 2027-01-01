import { askGroundwork } from './request-92-harness';
import { onWhatsApp } from './a-check-in-kept-in-the-app-is-not-read-on-whatsapp';

/**
 * NOTHING SAID TO ASK GOES TO ANYBODY UNLESS THEY ASK FOR IT (31 December 2026). This file proved that Juma's update, with no check-in running,
 * was passed to Amani at once and said back in the reading's words. That is what sent Halima's news about one organisation to another one's lead.
 * It is now offered by name first: nothing is sent or kept for Amani before a yes, and a no sends nothing.
 */
const JUMA = 'We completed three of the five meter routes in Bamburi. The other two are waiting for the keys from the estate office.';

function inNoCheckIn() {
  const h = askGroundwork({ engine: { extract: jest.fn(async () => ({ says: 'An update for Amani.' })), respond: jest.fn() } });
  const p: any = h.prisma;
  p.person.findFirst = jest.fn(async ({ where }: any) => (where?.externalId === 'amani'
    ? { displayName: 'Amani Otieno', email: 'amani@tumaini.test' }
    : { externalId: 'juma', displayName: 'Juma Mwangi', email: null, phone: '+254711200003', managerExternalId: 'amani' }));
  p.organization.findUnique = jest.fn(async () => ({ slug: 'tumaini', name: 'Tumaini Water' }));
  const forwards: any[] = [];
  p.inboundForward = { create: jest.fn(async ({ data }: any) => { forwards.push(data); return data; }), findFirst: jest.fn(async () => null), findMany: jest.fn(async () => []) };
  const rows: any[] = [];
  p.assistantProposal = { ...(p.assistantProposal ?? {}), create: jest.fn(async ({ data }: any) => { const r = { id: 'pr-1', state: 'PARKED', ...data }; rows.push(r); return r; }), update: jest.fn(async ({ data }: any) => Object.assign(rows[0], data)) };
  const mails: string[] = [];
  (h.service as any).email = { sendTheAssistantsReply: jest.fn(async (to: string) => { mails.push(to); }) };
  (h.service as any).theirAnswerToWhatWasAsked = async (_parked: any, message: string) => (message === 'yes' ? 'accept' : 'decline');
  const settle = () => new Promise((r) => setTimeout(r, 5));
  return {
    rows, mails, forwards, settle,
    offer: () => onWhatsApp(() => (h.service as any).offeredToWhoTheyReportTo('org-a', 'p-juma', JUMA)) as Promise<any>,
    answers: (said: 'yes' | 'no') => onWhatsApp(() => (h.service as any).resolveParked('org-a', 'p-juma', 'juma', rows[0], said, { pressed: true })) as Promise<any>,
  };
}

describe('news from somebody in no check-in', () => {
  it('is offered to who it would go to, by name, and nobody is told yet', async () => {
    const j = inNoCheckIn();
    const r = await j.offer();
    expect(r.blocks[0].body).toBe('You are not in a check-in that is running, so nobody has been told this. Shall I send it to Amani Otieno?');
    await j.settle();
    expect(j.mails).toEqual([]);
    expect(j.forwards).toEqual([]);
    expect(j.rows[0]).toMatchObject({ kind: 'pass_on', payload: { message: JUMA } });
  });
  it('goes on their yes, in their words', async () => {
    const j = inNoCheckIn();
    await j.offer();
    const r = await j.answers('yes');
    await j.settle();
    expect(r.blocks[0].body).toContain('I have passed this to Amani Otieno.');
    expect(j.mails).toEqual(['amani@tumaini.test']);
    expect(j.forwards[0].body).toBe(JUMA);
  });
  it('and never on their no', async () => {
    const j = inNoCheckIn();
    await j.offer();
    expect((await j.answers('no')).blocks[0].body).toBe('I have not sent it to anybody.');
    await j.settle();
    expect(j.mails).toEqual([]);
    expect(j.forwards).toEqual([]);
  });
});
