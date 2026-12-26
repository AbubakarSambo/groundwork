import { WhatsAppController } from './whatsapp.controller';

/**
 * A QUESTION ASKED BEFORE THE ORGANISATION PICKER IS ANSWERED RIGHT AFTER THE PICK, THERE, ONCE (channels month, run 6, R6-9).
 *
 * Zawadi Achieng is the finance officer for both Kijani Grants Trust and Tumaini Water Services. On Wednesday 13 January 2027 she asked
 * "What did finance spend in December?", was asked which organisation, and answered "Tumaini.". She read "Tumaini Water Services. Carry on.
 * What you write here goes to your check-in there.", and her answer came half a minute later, so it looked like a late answer to her next
 * message. Now she is told her question is being answered, it is answered once, in Tumaini, and her next message is only her next message.
 */
const KIJANI = { id: 'org-kijani', name: 'Kijani Grants Trust' };
const TUMAINI = { id: 'org-tumaini', name: 'Tumaini Water Services' };

function zawadi() {
  const sent: string[] = [];
  const whatsapp: any = {
    isEnabled: jest.fn(async () => true), verifySignature: jest.fn(),
    whichOrganisations: jest.fn(async () => [KIJANI, TUMAINI]),
    sendMessage: jest.fn(async (_to: string, text: string) => { sent.push(text); return { sent: true }; }),
  };
  let kept: any = null;
  const prisma: any = { whatsAppOrganisationPick: {
    findUnique: jest.fn(async () => kept),
    update: jest.fn(async (q: any) => { kept = { ...kept, ...q.data }; return kept; }),
    upsert: jest.fn(async (q: any) => { kept = kept ? { ...kept, ...q.update } : { ...q.create, organizationId: null }; return kept; }),
  } };
  const handled: { org: string; said: string }[] = [];
  const inbound: any = { handle: jest.fn(async (org: string, b: any) => { handled.push({ org, said: b.entry[0].changes[0].value.messages[0].text.body }); }) };
  const c = new WhatsAppController({ get: () => undefined } as any, prisma, whatsapp, inbound);
  const say = (text: string) => c.receive({ rawBody: Buffer.from('{}'), headers: {}, body: { entry: [{ changes: [{ value: { messages: [{ type: 'text', from: '254711200005', text: { body: text } }] } }] }] } } as any);
  const settle = async () => { for (let i = 0; i < 20; i++) await new Promise((r) => setImmediate(r)); };
  return { say, sent, handled, settle };
}

describe('Zawadi asks before she is asked which organisation', () => {
  it('her question waits for the pick, is answered in Tumaini right after it, and is never played again', async () => {
    const z = zawadi();
    await z.say('What did finance spend in December?');
    await z.settle();
    expect(z.sent).toEqual(['You are in two organisations on Groundwork. Which one is this message for? Reply with its name or its number.\n1. Kijani Grants Trust.\n2. Tumaini Water Services.']);
    expect(z.handled).toEqual([]);

    await z.say('Tumaini.');
    await z.settle();
    console.log(`WHAT ZAWADI READS AFTER SHE PICKS\n${z.sent[1]}`);
    expect(z.sent[1]).toBe('Thank you. Your messages now go to Tumaini Water Services. To change it, write "switch".');
    expect(z.handled).toEqual([{ org: TUMAINI.id, said: 'What did finance spend in December?' }]);

    /* Her Kijani update three days later is her update, in Kijani, and the December question is not asked again. */
    await z.say('Kijani spend this week is KES 212,400. The courier invoice is still with the auditor.');
    await z.settle();
    expect(z.handled.slice(1)).toEqual([{ org: KIJANI.id, said: 'Kijani spend this week is KES 212,400. The courier invoice is still with the auditor.' }]);
    expect(z.handled.filter((h) => h.said === 'What did finance spend in December?')).toHaveLength(1);
  });
});
