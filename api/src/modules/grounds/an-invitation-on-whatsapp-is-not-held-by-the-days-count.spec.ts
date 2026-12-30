import { WhatsAppService } from '../whatsapp/whatsapp.service';
import { NOT_TODAY } from '../whatsapp/a-message-outside-the-window';
import { theOpeningGoesToTheNumberJustAdded } from './the-lead-adds-a-whatsapp-number';

/*
 * D-289M (day 02, retest 5). After Bashir confirmed "D2V Kano write-offs", Funke and Tolu got their invitation by email and nothing on
 * WhatsApp: no send row, nothing held. Each had already had two check-in openings that day (07:38 and 11:56), and the sender's day count
 * held the third back without writing anything down, for a sweep to try another day. Nothing retries an invitation, so it was lost.
 * An invitation was asked for by the lead's yes; like the invitation by email, only the person's own "Not now" holds it.
 */
function aSender(sentToday: { kind: string }[]) {
  const prisma: any = {
    platformSetting: { findUnique: jest.fn(async () => ({ value: true })) },
    whatsAppConnection: { findUnique: jest.fn(async () => null) },
    person: { findFirst: jest.fn(async () => ({ whatsappStoppedAt: null, whatsappLastInboundAt: new Date() })), findMany: jest.fn(async () => []) },
    user: { findMany: jest.fn(async () => []) },
    whatsAppInboundMessage: { findFirst: jest.fn(async () => null) },
    /* The day's count reads what went today; the opening's own tries on this check-in are none (staging's 90d8dfc94 reads them with findMany too). */
    whatsAppSend: { create: jest.fn(async () => ({})), findMany: jest.fn(async (q: any) => (q?.where?.checkInId ? [] : sentToday)),
      /* Groundwork has written to her number before (the two openings), and never this check-in's opening. */
      findFirst: jest.fn(async (q: any) => (q?.where?.checkInId ? null : { id: 'w-earlier' })) },
    notification: { create: jest.fn(async () => ({})) },
    /* Funke has not joined yet, so her invitation is the welcome (the 19 December demo run, issue 5), which is this round's opening while it is open. */
    groundParticipant: { findFirst: jest.fn(async () => ({ userId: null, nameGiven: 'Funke Bello', addedByUserId: null, user: null, ground: { label: 'D2V Kano write-offs', overWhatsApp: null, simplerWords: false, toldToParticipants: null, initiator: { firstName: 'Bashir' }, organization: { name: 'Sahel Foods' } } })) },
    checkIn: {
      findFirst: jest.fn(async () => ({ id: 'c-funke-1', availableFrom: null })),
      findMany: jest.fn(async () => [{ id: 'c-funke-1' }]),
    },
  };
  const config: any = { get: (k: string) => ({ 'whatsapp.enabled': true, 'whatsapp.accessToken': 'test-token', 'whatsapp.phoneNumberId': '111111', 'whatsapp.approvedTemplates': [] } as any)[k] };
  return new WhatsAppService(config, prisma);
}

describe('an invitation on WhatsApp after two openings the same day (D-289M)', () => {
  const realFetch = (global as any).fetch;
  let fetchSpy: jest.Mock;
  beforeEach(() => { fetchSpy = jest.fn(async () => ({ ok: true, status: 200 })); (global as any).fetch = fetchSpy; });
  afterEach(() => { (global as any).fetch = realFetch; });
  const twoOpeningsToday = [{ kind: 'checkin-open:template' }, { kind: 'checkin-open:template' }];
  const input = { groundId: 'g-kano', participantId: 'p-funke', organizationId: 'org-sahel', phone: '+2348031000006' };

  it('goes to Funke when Bashir confirms, and she reads her welcome, which says her check-in is open', async () => {
    const wa = aSender(twoOpeningsToday);
    expect(await theOpeningGoesToTheNumberJustAdded((wa as any).prisma, wa, input, true, new Date(), 'the invitation')).toBe(true);
    const body = JSON.parse(fetchSpy.mock.calls[0][1].body);
    expect(body.text.body).toContain('Hi Funke. Bashir invited you to the D2V Kano write-offs check-in at Sahel Foods.');
    expect(body.text.body).toContain('Your first check-in is open now, so reply here whenever you are ready.');
  });

  it('goes again when the lead asks to send it again', async () => {
    const wa = aSender(twoOpeningsToday);
    expect(await theOpeningGoesToTheNumberJustAdded((wa as any).prisma, wa, input, true, new Date(), 'sent again')).toBe(true);
  });

  it('a routine third opening the same day is still held by the day\'s count', async () => {
    const wa = aSender(twoOpeningsToday);
    expect(await wa.sendFor('org-sahel', '+2348031000006', 'Hi Funke, your check-in is open.', { kind: 'checkin-open' })).toEqual({ sent: false, error: NOT_TODAY });
  });

  /* D-08-R4-01: R4-08 runs each Wednesday, so its first check-in opens on Wednesday. The say-back told Amani "by email and on WhatsApp", and
     nothing reached Baraka or Kito, because the invitation looked only for a check-in already open. */
  it('goes at once even when the first check-in opens on a later day (D-08-R4-01)', async () => {
    const wa = aSender([]);
    const asked = (wa as any).prisma.checkIn.findFirst;
    expect(await theOpeningGoesToTheNumberJustAdded((wa as any).prisma, wa, input, true, new Date(), 'the invitation')).toBe(true);
    expect(asked.mock.calls[0][0].where).toEqual({ participantId: 'p-funke', status: 'NOT_STARTED' });
  });

  it('her own "Not now" still holds the invitation', async () => {
    const wa = aSender([{ kind: 'not-now' }]);
    expect(await theOpeningGoesToTheNumberJustAdded((wa as any).prisma, wa, input, true, new Date(), 'the invitation')).toBe(false);
  });
});
