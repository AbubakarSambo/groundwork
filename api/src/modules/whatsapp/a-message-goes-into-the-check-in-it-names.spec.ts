import { anInboundHarness } from './a-whatsapp-inbound-harness';
import { theCheckInsInOrder, whatTheModelReads } from '../assistant/who-a-message-is-for';

/**
 * A MESSAGE GOES INTO THE CHECK-IN IT NAMES, NEVER INTO WHICHEVER IS OPEN (20-day run, sweep 1, fix B2).
 *
 * D-377M: Kwabena's reason for D2U2, a check-in he runs, went in as an answer in D2W2 VAT returns, the one check-in open to him as a member,
 * and D2W2 then said "though none of the 15 returns are filed yet". The reading named D2U2; the door put the words in the only one open.
 */
const REASON = 'Ama has 2 because both credit notes are with her clients from last year.';

function kwabena() {
  const h = anInboundHarness({ open: [{ id: 's-d2w2', label: 'D2W2 VAT returns' }], organisationName: 'Halden' });
  h.prisma.ground = { findMany: jest.fn(async () => [{ id: 'g-d2u2', label: 'D2U2 WHT credit notes' }]) };
  return h;
}

describe('a message goes into the check-in it names', () => {
  /* Changed 18 December 2026 (retest 2, D-02-R2-01): his reason goes to Ask, which keeps a reason with the targets it is about, not a note by rule. */
  it('news about a check-in he runs goes to Ask, and nothing goes into the one open to him', async () => {
    const h = kwabena();
    h.assistant.whatTheMessageIs = jest.fn(async () => ({ is: 'note', checkInId: 'g-d2u2', stops: false, means: { kind: 'update' } }));
    await h.service.handle('org-1', h.message(REASON), 'ours');
    expect(h.conversation.sendMessage).not.toHaveBeenCalled();
    expect(h.assistant.respondOnWhatsApp).toHaveBeenCalledWith('org-1', expect.anything(), REASON, expect.anything());
    expect(h.assistant.aNoteForTheRecord).not.toHaveBeenCalled();
    console.log(`WHAT KWABENA READS\n${h.said.join('\n---\n')}`);
    expect(h.said.join('\n')).not.toMatch(/D2W2/);
  });

  it('an answer the reading places in the one open still goes into it', async () => {
    const h = kwabena();
    h.assistant.whatTheMessageIs = jest.fn(async () => ({ is: 'answer', checkInId: 's-d2w2', stops: false }));
    await h.service.handle('org-1', h.message('Three of the 15 are filed now.'), 'ours');
    expect(h.conversation.sendMessage).toHaveBeenCalledWith('s-d2w2', expect.anything(), 'Three of the 15 are filed now.', expect.anything());
  });

  /* D-03-08: Grace's "can you add something to the water points check-in" went into Patrick's outreach plan, the only one open. */
  it('a check-in she is in with nothing open this minute is offered to the reading, and her words go into its session', async () => {
    const h = anInboundHarness({ open: [{ id: 's-outreach', label: 'D2S Outreach plan' }], organisationName: 'Mwangaza' });
    h.prisma.ground = { findMany: jest.fn(async () => []) };
    h.prisma.groundParticipant.findMany = jest.fn(async () => [{ groundId: 'g-water', ground: { label: 'Water points and data, weekly', brief: 'Repairs at the water points.' } }]);
    const offered: any[] = [];
    h.assistant.whatTheMessageIs = jest.fn(async (_o: string, _p: string, input: any) => { offered.push(...(input.theyAreIn ?? [])); return { is: 'answer', checkInId: 'g-water', stops: false }; });
    (h.service as any).theirSessionOf = jest.fn(async () => ({ id: 's-water-5', status: 'IN_PROGRESS', sessionNumber: 5, label: 'Water points and data, weekly' }));
    const words = 'Can you add something to the water points check-in: pump 4 at Kibera is fixed.';
    await h.service.handle('org-1', h.message(words), 'ours');
    expect(offered.map((c) => c.label)).toEqual(['Water points and data, weekly']);
    expect(h.conversation.sendMessage).toHaveBeenCalledWith('s-water-5', expect.anything(), words, expect.anything());
    expect(h.conversation.sendMessage).not.toHaveBeenCalledWith('s-outreach', expect.anything(), expect.anything(), expect.anything());
  });

  it('the reading is shown the open ones, then the others she is in, then the ones she runs, numbered once', () => {
    const input: any = { message: 'x', channel: 'whatsapp', open: [{ id: 's-outreach', label: 'D2S Outreach plan' }], theyAreIn: [{ id: 'g-water', label: 'Water points and data, weekly' }], theyRun: [{ id: 'g-run', label: 'Field team' }] };
    const numbered = theCheckInsInOrder(input);
    expect(numbered.map((c) => c.id)).toEqual(['s-outreach', 'g-water', 'g-run']);
    const read = whatTheModelReads(input, numbered);
    expect(read).toContain('1. D2S Outreach plan');
    expect(read).toContain('Other check-ins they are in, with nothing open this minute. A message about one of these, by its name or by its work, is an answer in it:\n2. Water points and data, weekly');
    expect(read).toContain('3. Field team');
  });

  /* Rafiki's "I confirm the Mavuno project ..." opened the one check-in open to him: the project was shown by its name alone, which never says Mavuno. */
  it('a check-in he runs is shown to the reading with its client and what it is about, beside the one open to him', async () => {
    const h = anInboundHarness({ open: [{ id: 's-farm', label: 'FARM weekly check-in' }], organisationName: 'Demo' });
    h.prisma.ground = { findMany: jest.fn(async () => [{ id: 'g-savings', label: 'Savings groups', brief: 'Savings groups for coffee farmers.' }]) };
    h.prisma.workItem = { ...(h.prisma.workItem ?? {}), findMany: jest.fn(async ({ where }: any) => (where?.kind === 'milestone' ? [{ groundId: 'g-savings', fields: { Client: 'Mavuno Demo Trust' } }] : [])) };
    let read = '';
    h.assistant.whatTheMessageIs = jest.fn(async (_o: string, _p: string, input: any) => { read = whatTheModelReads(input, theCheckInsInOrder(input)); return { is: 'request', checkInId: null, stops: false }; });
    const words = 'I confirm the Mavuno project. Please add Amani Chebarus and Kito Wendari to it.';
    await h.service.handle('org-1', h.message(words), 'ours');
    expect(read).toContain('2. Savings groups. For the client Mavuno Demo Trust. What it is about: "Savings groups for coffee farmers."');
    expect(h.conversation.sendMessage).not.toHaveBeenCalled();
    expect(h.assistant.respondOnWhatsApp).toHaveBeenCalledWith('org-1', expect.anything(), words, expect.anything());
  });

  it('an ordinary update still goes into the check-in open to him', async () => {
    const h = anInboundHarness({ open: [{ id: 's-farm', label: 'FARM weekly check-in' }], organisationName: 'Demo' });
    h.prisma.ground = { findMany: jest.fn(async () => [{ id: 'g-savings', label: 'Savings groups' }]) };
    h.assistant.whatTheMessageIs = jest.fn(async () => ({ is: 'answer', checkInId: 's-farm', stops: false, means: { kind: 'update' } }));
    await h.service.handle('org-1', h.message('I finished the draft report'), 'ours');
    expect(h.conversation.sendMessage).toHaveBeenCalledWith('s-farm', expect.anything(), 'I finished the draft report', expect.anything());
  });
});
