import { whatTheOwnerOfAPlaceNeeds } from '../participants/a-place-in-an-organisation-for-specs';
import { GroundsService } from './grounds.service';
import { howTheInvitationGoes } from './the-lead-adds-a-whatsapp-number';

/**
 * A SENDER SAYS ONLY WHAT IT SENDS (20-day run, day 01 retest 3, D-094 and D-083). Wanjiru was told Kevin Mutua "will be invited by email
 * and on WhatsApp", and only the email went: the WhatsApp half waited for a job, and went at once only to a number that had never been used.
 * And a check-in opened through the API invited Aisha with "Your lead asked you for a quick update" and "Your reads the answers", because
 * that path passed no lead's name. Now the one sender sends both halves, names the lead it reads from the check-in, and says what went.
 */
function aWorld(o: { phone?: string | null; whatsappOn?: boolean; keptInApp?: boolean; outcome?: 'sent' | 'suppressed'; addedBy?: string } = {}) {
  const sent: { to: string; text: string; ctx: any }[] = [];
  const mail: { to: string; leadName: string }[] = [];
  const tx: any = {
    groundParticipant: { create: jest.fn(async (args: any) => ({ id: 'p-kevin', ...args.data })) },
    checkIn: { create: jest.fn(async () => ({})) },
    ground: { update: jest.fn(async () => ({})) },
  };
  const ground = { id: 'g-rota', initiatorId: 'u-wanjiru', createdByUserId: o.addedBy ?? null, label: 'January support rota', scenario: 'TEAM_UPDATES', isFreeGround: false, cadence: 'ONCE', status: 'ACTIVE', organizationId: 'org-kodi', overWhatsApp: o.keptInApp ? false : null };
  const names: Record<string, string> = { 'u-wanjiru': 'Wanjiru', 'u-brian': 'Brian' };
  const prisma: any = {
    ground: { findFirst: jest.fn(async (args: any) => (args?.where?.status === 'AWAITING_APPROVAL' ? null : ground)) },
    groundDocument: { count: jest.fn(async () => 0) },
    leadContextNote: { count: jest.fn(async () => 0) },
    user: { findUnique: jest.fn(async (args: any) => ({ id: args.where.id, firstName: names[args.where.id] ?? null, phoneNumber: null, isEmailVerified: true })), count: jest.fn(async () => 1) },
    organization: { findUnique: jest.fn(async () => ({ subscriptionPlan: null, subscriptionStatus: null })), findMany: jest.fn(async () => (o.whatsappOn === false ? [] : [{ id: 'org-kodi' }])) },
    organizationMembership: { findFirst: jest.fn(async () => null) },
    person: { findMany: jest.fn(async () => (o.phone ? [{ phone: o.phone }] : [])) },
    /* Kevin is new, so the invitation's WhatsApp half is his welcome, which reads who he is and who added him (the 19 December demo run, issue 5). */
    groundParticipant: {
      findFirst: jest.fn(async (args: any) => (args?.where?.id === 'p-kevin' ? { userId: null, nameGiven: 'Kevin Mutua', addedByUserId: o.addedBy ?? 'u-wanjiru', user: null, ground: { label: ground.label, overWhatsApp: ground.overWhatsApp, simplerWords: false, toldToParticipants: null, initiator: { firstName: 'Wanjiru' }, organization: { name: 'Kodi Labs' } } } : null)),
      findUnique: jest.fn(async () => ({ addedByUserId: o.addedBy ?? 'u-wanjiru' })),
      count: jest.fn(async () => 0), update: jest.fn(async () => ({})),
    },
    checkIn: {
      findFirst: jest.fn(async (args: any) => (args?.where?.participantId === 'p-kevin' && args?.where?.status === 'NOT_STARTED'
        ? { id: 'ci-kevin', availableFrom: null }
        : null)),
      findMany: jest.fn(async () => [{ id: 'ci-kevin' }]),
      count: jest.fn(async () => 1),
    },
    /* Kevin has written from his number before: it is not a number nothing has gone to. */
    whatsAppSend: { findFirst: jest.fn(async () => null) },
    whatsAppInbound: { findFirst: jest.fn(async () => ({ id: 'he-wrote' })) },
    $transaction: jest.fn(async (fn: any) => fn(tx)),
  };
  const email: any = { sendTheInviteThisGroundSends: jest.fn(async (...a: any[]) => { mail.push({ to: a[1], leadName: a[2] }); a[5].outcome = o.outcome ?? 'sent'; return {}; }) };
  const whatsapp = { isEnabled: async () => true, reaches: async () => o.whatsappOn !== false, sendFor: jest.fn(async (_org: string, to: string, text: string, ctx: any) => { sent.push({ to, text, ctx }); return { sent: true }; }) };
  whatTheOwnerOfAPlaceNeeds(prisma);
  whatTheOwnerOfAPlaceNeeds(tx);
  const service = new GroundsService(
    prisma, email,
    { seatsIncludedFor: async () => null, theSeatsThePlanIncludes: async () => null } as any,
    { emit: () => Promise.resolve() } as any,
    { emit: () => Promise.resolve() } as any, {} as any,
    { respond: async () => '' } as any,
    { get: () => whatsapp } as any,
  );
  const add = () => service.addParticipant('g-rota', 'org-kodi', o.addedBy ?? 'u-wanjiru', { email: 'kevin@kodilabs.test', displayName: 'Kevin Mutua' } as any) as Promise<any>;
  return { service, add, sent, mail, prisma };
}

describe('Wanjiru adds Kevin to "January support rota"', () => {
  it('Kevin has a number and has written from it before: the invitation goes by email and on WhatsApp at once, and says so', async () => {
    const w = aWorld({ phone: '+254711300004' });
    const added = await w.add();
    expect(w.mail).toEqual([{ to: 'kevin@kodilabs.test', leadName: 'Wanjiru' }]);
    expect(w.sent).toHaveLength(1);
    expect(w.sent[0].to).toBe('+254711300004');
    expect(w.sent[0].text).toContain('Hi Kevin. Wanjiru invited you to the January support rota check-in at Kodi Labs.');
    expect(w.sent[0].text).toContain('Your first check-in is open now');
    expect(added.onWhatsApp).toBe(true);
  });

  it('with an email only, only the email goes, and nothing says WhatsApp', async () => {
    const w = aWorld({ phone: null });
    const added = await w.add();
    expect(w.mail).toHaveLength(1);
    expect(w.sent).toHaveLength(0);
    expect(added.onWhatsApp).toBe(false);
  });

  it('where WhatsApp is not on, or the check-in is kept in the app, nothing goes on WhatsApp', async () => {
    for (const o of [{ whatsappOn: false }, { keptInApp: true }]) {
      const w = aWorld({ phone: '+254711300004', ...o });
      expect((await w.add()).onWhatsApp).toBe(false);
      expect(w.sent).toHaveLength(0);
    }
  });

  it('when the email was held back as the same one already sent today, no WhatsApp goes beside it and none is claimed', async () => {
    const w = aWorld({ phone: '+254711300004', outcome: 'suppressed' });
    const added = await w.add();
    expect(w.sent).toHaveLength(0);
    expect(added.onWhatsApp).toBe(false);
    expect(added.emailFailed).toBe('The invitation was not sent, because the same invitation already went to them today.');
  });

  /* Changed with the the 19 December demo run, issue 5: Patience, the office's admin, invited the team, and every invitation named Abubakar, who runs the
     check-ins, so nobody knew who had asked them. The invitation is signed by whoever added them, by email and on WhatsApp alike (theInviterOf). */
  it('the invitation is signed by whoever added Kevin: the admin who set it up, when she added him', async () => {
    const w = aWorld({ phone: null, addedBy: 'u-brian' });
    await w.add();
    expect(w.mail[0].leadName).toBe('Brian');
  });
});

describe('how an invitation goes, decided once for the sender and for whatever says it', () => {
  /* The organisation is in Nairobi; it is the middle of the day there unless a test says it is night. Changed with D-138, which added whether
     the WhatsApp half waits for seven in the morning: the old expectations gain whatsAppWaits: false, read at a fixed daytime moment. */
  const prisma: any = { organization: { findMany: async () => [{ id: 'org-kodi' }], findUnique: async () => ({ timeZone: 'Africa/Nairobi' }) } };
  const on = { isEnabled: async () => true, reaches: async () => true };
  beforeEach(() => jest.useFakeTimers({ doNotFake: ['nextTick', 'setImmediate', 'queueMicrotask'] }).setSystemTime(new Date('2027-01-13T09:00:00Z')));
  afterEach(() => jest.useRealTimers());
  it('by email and on WhatsApp for somebody with both, where WhatsApp is on', async () => {
    expect(await howTheInvitationGoes(prisma, on, { organizationId: 'org-kodi', email: 'kevin@kodilabs.test', phone: '+254711300004' })).toEqual({ byEmail: true, onWhatsApp: true, whatsAppWaits: false });
  });
  it('in the night in Nairobi, the WhatsApp half waits for seven in the morning, and the email goes now (D-138)', async () => {
    jest.setSystemTime(new Date('2027-01-12T21:00:00Z'));
    expect(await howTheInvitationGoes(prisma, on, { organizationId: 'org-kodi', email: 'faith@kodilabs.test', phone: '+254711300005' })).toEqual({ byEmail: true, onWhatsApp: true, whatsAppWaits: true });
    expect((await howTheInvitationGoes(prisma, on, { organizationId: 'org-kodi', email: 'lucy@kodilabs.test', phone: null })).whatsAppWaits).toBe(false);
  });
  it('by email only for somebody with no number, and never by email to the address held for a number alone', async () => {
    expect(await howTheInvitationGoes(prisma, on, { organizationId: 'org-kodi', email: 'lucy@kodilabs.test', phone: null })).toEqual({ byEmail: true, onWhatsApp: false, whatsAppWaits: false });
    expect(await howTheInvitationGoes(prisma, on, { organizationId: 'org-kodi', email: 'whatsapp-254711300009@unclaimed.invalid', phone: '+254711300009' })).toEqual({ byEmail: false, onWhatsApp: true, whatsAppWaits: false });
  });
  it('not on WhatsApp for a check-in kept in the app, or where WhatsApp is off', async () => {
    expect((await howTheInvitationGoes(prisma, on, { organizationId: 'org-kodi', email: 'k@x.test', phone: '+254711300004', overWhatsApp: false })).onWhatsApp).toBe(false);
    expect((await howTheInvitationGoes(prisma, { isEnabled: async () => false, reaches: async () => false }, { organizationId: 'org-kodi', email: 'k@x.test', phone: '+254711300004' })).onWhatsApp).toBe(false);
  });
});
