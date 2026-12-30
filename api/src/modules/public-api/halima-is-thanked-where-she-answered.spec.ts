import { WhatsAppForAnOrganisationService } from './whatsapp-for-an-organisation.service';
import { THANKS_ONLY } from './a-whatsapp-message-is-routed';

/**
 * THANKED WHERE SHE ANSWERED (channels month, run 6, R6-8).
 *
 * Tumaini Water Services (test). Halima Said answered her weekly update by email on Wednesday 13 January 2027 ("Here is the billing
 * expenditure for this week. About 45,000 in total.", with her sheet), and the email reply told her it was in her check-in. Nobody wrote
 * after that, so the clock closed the session twelve hours later. The next morning her phone read "Thank you, your answer for Updates on
 * what each department achieved, is working on and needs help with is in. You will be told when the report is ready.", which she found
 * beside her emailed question about the billing target on Friday. The question did not close anything: Ask answered it and left her
 * check-in alone. The thank-you on a channel she had not used was the fault.
 */
const CHECK_IN = 'c5cbacf1-6e2d-4008-a3f8-71b38bd1ccab';
const LABEL = 'Updates on what each department achieved, is working on and needs help with';
const THANKS = `Thank you, your answer for ${LABEL} is in. You will be told when the report is ready.`;

function halima(door: string | null) {
  const sent: { text: string; kind: string }[] = [];
  const prisma: any = {
    checkIn: {
      findUnique: jest.fn(async ({ select }: any) => (select?.groundId
        ? { groundId: 'g-tumaini', participant: { language: 'en' } }
        : { id: CHECK_IN, sessionNumber: 1, status: 'COMPLETED', ground: { id: 'g-tumaini', organizationId: 'org-tumaini', label: LABEL, overWhatsApp: true, simplerWords: false }, participant: { userId: 'u-halima', email: 'halima@tumaini.test' } })),
    },
    person: { findFirst: jest.fn(async () => ({ phone: '+254711200002' })), findMany: jest.fn(async () => []) },
    user: { findUnique: jest.fn(async () => ({ firstName: 'Halima', phoneNumber: null })) },
    whatsAppSend: { findFirst: jest.fn(async () => null) },
    conversationTurn: {
      findFirst: jest.fn(async () => ({ id: 't-halima', door })),
      findMany: jest.fn(async () => [{ content: 'Here is the billing expenditure for this week. About 45,000 in total.' }]),
    },
    organization: { findUnique: jest.fn(async () => ({ release1SalesBoardOn: true })) },
    organizationMembership: { findMany: jest.fn(async () => []) },
    groundParticipant: { findMany: jest.fn(async () => []) },
  };
  const proxy: any = new Proxy(prisma, { get: (t: any, k: string) => t[k] ?? new Proxy({}, { get: (_x: any, m: string) => jest.fn(async () => (m === 'findMany' ? [] : m === 'count' ? 0 : null)) }) });
  const whatsapp: any = {
    lastWroteTo: jest.fn(async () => 'ours'),
    sendOn: jest.fn(async (_via: string, _org: string, _phone: string, text: string, ctx: any) => { sent.push({ text, kind: ctx.kind }); return { sent: true }; }),
  };
  /* Only Halima has answered, so the report has nothing to read yet. */
  const reports: any = { sessionReport: jest.fn(async () => ({ state: 'forming', whereThingsStand: { agreed: 0, stillOpen: 0, saying: 'Not everyone has answered yet, so there is nothing to agree or differ with.' }, atAGlance: [] })) };
  const svc = new WhatsAppForAnOrganisationService(proxy, whatsapp, {} as any, {} as any, {} as any, {} as any, reports, {} as any);
  const settle = async () => { for (let i = 0; i < 20; i++) await new Promise((r) => setImmediate(r)); };
  return { svc, sent, settle, prisma };
}

describe('Halima is thanked where she answered, and nowhere else', () => {
  it('she answered by email, so when the clock closes her session her phone reads nothing', async () => {
    const h = halima('email');
    await h.svc.onCheckInCompleted({ checkInId: CHECK_IN, groundId: 'g-tumaini', participantId: 'gp-halima', sessionNumber: 1 });
    await h.settle();
    console.log(`HALIMA'S PHONE READS AFTER THE CLOSE\n${h.sent.map((s) => s.text).join('\n') || '(nothing)'}`);
    expect(h.sent).toEqual([]);
    /* Her last words are the ones read, not her first. */
    expect(h.prisma.conversationTurn.findFirst.mock.calls[0][0].orderBy).toEqual({ createdAt: 'desc' });
  });

  it('had she answered on WhatsApp, she would still be thanked there, once', async () => {
    const h = halima('whatsapp');
    await h.svc.onCheckInCompleted({ checkInId: CHECK_IN, groundId: 'g-tumaini', participantId: 'gp-halima', sessionNumber: 1 });
    await h.settle();
    expect(h.sent).toEqual([{ text: THANKS, kind: THANKS_ONLY }]);
  });

  it('told in the conversation that finished it, because her words in another check-in were its answer, she is not thanked again', async () => {
    const h = halima('whatsapp');
    await h.svc.onCheckInCompleted({ checkInId: CHECK_IN, groundId: 'g-tumaini', participantId: 'gp-halima', sessionNumber: 1, told: true });
    await h.settle();
    expect(h.sent).toEqual([]);
  });

  it('words kept from before the door was written down are thanked as before', async () => {
    const h = halima(null);
    await h.svc.onCheckInCompleted({ checkInId: CHECK_IN, groundId: 'g-tumaini', participantId: 'gp-halima', sessionNumber: 1 });
    await h.settle();
    expect(h.sent).toEqual([{ text: THANKS, kind: THANKS_ONLY }]);
  });
});
