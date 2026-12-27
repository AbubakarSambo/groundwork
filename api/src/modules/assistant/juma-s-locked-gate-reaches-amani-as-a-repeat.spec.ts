import { askGroundwork } from './request-92-harness';
import { onWhatsApp } from './a-check-in-kept-in-the-app-is-not-read-on-whatsapp';
import { whatTheMessageIs } from './who-a-message-is-for';

/**
 * JUMA'S LOCKED GATE, AGAIN (channels month, run 11, R11-22), AS AMANI AND JUMA READ IT.
 *
 * Juma, in no check-in, wrote on 20 January "Started Mtwapa today. Estate gate was locked again like in Bamburi. Lost 2 hours waiting.", and
 * on 28 January "The gate at Mtwapa estate was locked again today. That is the third time this month." Each reached Amani as a single note,
 * and nobody was told it keeps happening. What he sent before is on the record (whatYouSentThatNoCheckInHeld, the one read of it); the model
 * writing Amani's note, and the reading writing Juma's reply, are now given it, so the repeat is said plainly with its instances.
 */
const EARLIER = 'Started Mtwapa today. Estate gate was locked again like in Bamburi. Lost 2 hours waiting.';
const NOW = 'The gate at Mtwapa estate was locked again today. That is the third time this month. Can someone talk to the estate office so they leave it open on reading days?';
const settle = () => new Promise((r) => setTimeout(r, 20));

function juma() {
  const extract = jest.fn(async (_p: string, _h: any[], schema: any) => (schema?.name === 'what_it_says' ? { says: 'Juma says the Mtwapa gate was locked again.' } : null));
  const h = askGroundwork({ engine: { extract: jest.fn() } });
  (h.service as any).engine.extract = extract;
  h.prisma.person.findFirst = jest.fn(async ({ where }: any) => (where?.externalId === 'amani'
    ? { displayName: 'Amani Otieno', email: 'amani@tumaini.test' }
    : { displayName: 'Juma Mwangi', email: null, phone: '+254711200003', managerExternalId: 'amani', externalId: 'juma' }));
  h.prisma.organization.findUnique = jest.fn(async () => ({ slug: 'tumaini', name: 'Tumaini Water', timezone: 'Africa/Nairobi' }));
  (h.prisma as any).inboundForward = {
    create: jest.fn(async ({ data }: any) => data),
    findFirst: jest.fn(async () => null),
    findMany: jest.fn(async () => [{ toAddress: 'whatsapp', subject: 'A message from Juma Mwangi', body: EARLIER, attachments: [], receivedAt: new Date('2027-01-20T06:40:00Z'), groundId: null }]),
  };
  (h.service as any).email = { sendTheAssistantsReply: jest.fn(async () => 'sent') };
  return { h, extract };
}

describe("Juma's third locked gate", () => {
  it('the model writing Amani\'s note is given his earlier gate message, and asked to say plainly that it is the same thing again', async () => {
    const { h, extract } = juma();
    await onWhatsApp(() => (h.service as any).passedToWhoTheyReportTo('org-a', 'p-juma', NOW));
    await settle();
    const call = extract.mock.calls.find((c: any[]) => c[2]?.name === 'what_it_says') as any[];
    expect(call[0]).toContain('Where it is the same thing as something they sent before, say so plainly, with how many times and when, and what each time cost');
    expect(call[1][0].content).toContain(`From Juma Mwangi:\n${NOW}`);
    expect(call[1][0].content).toContain(EARLIER);
  });

  it('the reading that writes his reply is given it too, and told to say Amani knows it has happened again', async () => {
    const extract = jest.fn(async () => ({ is: 'note' }));
    await whatTheMessageIs({ extract } as any, null, { message: NOW, channel: 'whatsapp', open: [], passedOnTo: 'Amani Otieno', sentBefore: `On Wednesday 20 January you sent a WhatsApp message. It said, "${EARLIER}"` });
    const content = (extract.mock.calls[0] as any[])[1][0].content as string;
    expect(content).toContain('say that you have told Amani Otieno it has happened again, and how many times');
    expect(content).toContain(EARLIER);
  });

  it('every door reads his earlier messages with the message, when it would be passed on', async () => {
    const { h, extract } = juma();
    await (h.service as any).whatTheMessageIs('org-a', 'p-juma', { message: NOW, channel: 'whatsapp', open: [] });
    const reading = extract.mock.calls.find((c: any[]) => c[2]?.name === 'what_the_message_is') as any[];
    expect(reading[1][0].content).toContain(EARLIER);
  });
});
