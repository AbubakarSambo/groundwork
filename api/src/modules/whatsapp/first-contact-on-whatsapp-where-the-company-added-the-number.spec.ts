import { anInboundHarness } from './a-whatsapp-inbound-harness';
import { theLeadAddsAWhatsAppNumber, THE_NUMBER_IS_KEPT, THE_NUMBER_IS_REMOVED, NOT_A_NUMBER } from '../grounds/the-lead-adds-a-whatsapp-number';
import { GroundsCron } from '../grounds/grounds.cron';

/**
 * HAFSAH'S DECISION D2, 13 OCTOBER 2026, EVENING: "First contact can be on WhatsApp if your company adds your number; it
 * can be on both at the same time." And D1: "add your phone number, or your lead can."
 *
 * Read as Njeri, who runs the litigation check-in and adds Brian's number; as Brian, invited and not joined, who gets
 * the opening on WhatsApp beside the email and writes "Hi" before opening the email; and as Brian again, who is never
 * sent the opening twice.
 */
describe('the lead adds a WhatsApp number', () => {
  function world(entry: any = null, userPhone: string | null = null, taken = false) {
    const made: any[] = [];
    const updated: any[] = [];
    const prisma: any = {
      ground: { findFirst: jest.fn(async () => ({ id: 'g-lit', initiatorId: 'u-njeri', createdByUserId: 'u-njeri' })) },
      groundParticipant: { findFirst: jest.fn(async () => ({ id: 'p-brian', email: 'brian@muchemi.test', userId: null, nameGiven: 'Brian Kiptoo', user: userPhone ? { firstName: 'Brian', lastName: 'Kiptoo', phoneNumber: userPhone } : null })) },
      person: {
        /* The organisation's other numbers are Kenyan, so a number typed without a code is read as Kenyan. */
        findMany: jest.fn(async (q: any) => (q?.where?.OR ? (entry ? [entry] : []) : [{ phone: '+254722000201' }])),
        findFirst: jest.fn(async () => entry),
        create: jest.fn(async (a: any) => { made.push(a.data); return { id: 'person-brian' }; }),
        update: jest.fn(async (a: any) => { updated.push(a); return {}; }),
      },
      user: { update: jest.fn(async () => ({})), findMany: jest.fn(async () => []), findFirst: jest.fn(async (q: any) => (taken && q?.where?.phoneNumber ? { id: 'u-someone', firstName: 'Kevin' } : null)), findUnique: jest.fn(async () => null) },
    };
    return { prisma, made, updated };
  }

  it('Njeri adds Brian’s number, and it is kept on the roster against his address', async () => {
    const { prisma, made } = world();
    const r = await theLeadAddsAWhatsAppNumber(prisma, { groundId: 'g-lit', participantId: 'p-brian', organizationId: 'org-1', userId: 'u-njeri', role: 'LEAD', phone: '+254 712 345 678' });
    expect(r.said).toBe(THE_NUMBER_IS_KEPT('Brian Kiptoo'));
    expect(made[0]).toMatchObject({ organizationId: 'org-1', email: 'brian@muchemi.test', phone: '+254712345678', active: true });
  });

  /* Changed 14 October (pilots on WhatsApp): the lead who runs the check-in and an admin may change or remove a number, not only add one. */
  it('the lead may change a number, typed any common way, and it is kept in one format', async () => {
    for (const typed of ['0722 000 202', '+254722000202', '254 722-000-202']) {
      const { prisma, updated } = world({ id: 'person-brian', phone: '+254700000000' });
      const r = await theLeadAddsAWhatsAppNumber(prisma, { groundId: 'g-lit', participantId: 'p-brian', organizationId: 'org-1', userId: 'u-njeri', role: 'LEAD', phone: typed });
      expect(r.said).toBe(THE_NUMBER_IS_KEPT('Brian Kiptoo'));
      expect(updated[0]).toMatchObject({ where: { id: 'person-brian' }, data: { phone: '+254722000202' } });
    }
  });

  it('an admin may remove it', async () => {
    const { prisma, updated } = world({ id: 'person-brian', phone: '+254722000202' });
    const r = await theLeadAddsAWhatsAppNumber(prisma, { groundId: 'g-lit', participantId: 'p-brian', organizationId: 'org-1', userId: 'u-grace', role: 'ADMIN', phone: '' });
    expect(r.said).toBe(THE_NUMBER_IS_REMOVED('Brian Kiptoo'));
    expect(updated[0]).toMatchObject({ data: { phone: null } });
  });

  /*
   * Changed 3 December 2026 (Kestrel: several people share one phone). A number already on somebody else's sign-in was refused here; it
   * is now saved, because a family phone or a shop phone is the number of everybody who uses it. Something that is not a number is
   * still refused.
   */
  it('something that is not a number is refused, and a number Kevin also has is saved for Brian', async () => {
    const { prisma } = world();
    await expect(theLeadAddsAWhatsAppNumber(prisma, { groundId: 'g-lit', participantId: 'p-brian', organizationId: 'org-1', userId: 'u-njeri', role: 'LEAD', phone: 'call me' })).rejects.toMatchObject({ message: NOT_A_NUMBER });
    const taken = world(null, null, true);
    const r = await theLeadAddsAWhatsAppNumber(taken.prisma, { groundId: 'g-lit', participantId: 'p-brian', organizationId: 'org-1', userId: 'u-njeri', role: 'LEAD', phone: '+254722000203' });
    expect(r.said).toBe(THE_NUMBER_IS_KEPT('Brian Kiptoo'));
    expect(taken.made[0]).toMatchObject({ email: 'brian@muchemi.test', phone: '+254722000203' });
  });

  it('somebody who does not run the check-in, and is not an admin, cannot add, change or remove one', async () => {
    const { prisma } = world();
    await expect(theLeadAddsAWhatsAppNumber(prisma, { groundId: 'g-lit', participantId: 'p-brian', organizationId: 'org-1', userId: 'u-aisha', role: 'MEMBER', phone: '+254712345678' }))
      .rejects.toMatchObject({ status: 403 });
  });
});

describe('Brian, invited and not joined, writes "Hi" from the number the company added', () => {
  it('his invitation is accepted from his phone, and his check-in opens', async () => {
    const h = anInboundHarness({ open: [], who: { personId: 'person-brian', userId: null, externalId: 'participant:p-brian' } });
    let joined = false;
    const participants: any = { accept: jest.fn(async () => { joined = true; return { accessToken: 'x' }; }) };
    (h.service as any).participants = participants;
    (h.service as any).checkIns = { actingAs: jest.fn(async () => { throw new Error('not linked'); }) };
    h.prisma.person.findFirst = jest.fn(async () => ({ id: 'person-brian', email: 'brian@muchemi.test', phone: '+254712345678' }));
    h.prisma.person.updateMany = jest.fn(async () => ({ count: 1 }));
    h.prisma.groundParticipant.findFirst = jest.fn(async (q: any) => (q?.where?.inviteToken ? { inviteToken: 'tok-brian' } : null));
    /* Every invitation waiting is read now, not only the first (polish round 15): the mock answers the list the same way. */
    h.prisma.groundParticipant.findMany = jest.fn(async (q: any) => (q?.where?.invitedAt && !joined ? [{ id: 'p-brian', userId: null, inviteToken: 'tok-brian', invitedAt: new Date() }] : []));
    h.prisma.user = { findFirst: jest.fn(async () => (joined ? { id: 'u-brian' } : null)), findUnique: jest.fn(async () => null) };
    h.prisma.checkIn.findMany = jest.fn(async () => (joined ? [{ id: 'ci-brian-1', status: 'NOT_STARTED', sessionNumber: 1, availableFrom: null, createdAt: new Date(), ground: { label: 'Litigation team daily', scenario: 'PULSE_CHECK', overWhatsApp: null, cadence: 'DAILY' } }] : []));
    await h.service.handle('org-1', h.message('Hi'), 'ours');
    expect(participants.accept).toHaveBeenCalledWith('tok-brian');
    /* A lapsed emailed link does not stop the number the company added (Halden quarter test: Garba wrote three weeks after his invitation). */
    expect(h.prisma.groundParticipant.updateMany).toHaveBeenCalledWith({ where: { id: 'p-brian', userId: null }, data: { inviteToken: 'tok-brian', inviteTokenExpiresAt: null } });
    expect(h.conversation.open).toHaveBeenCalledWith('ci-brian-1', 'u-brian', undefined); /* a greeting opens with no added question */
    expect(h.said.join(' ')).not.toMatch(/You have no check-in open right now|not connected to a Groundwork sign-in/);
  });

  /* Halden quarter test, 27 November 2026: the NASS officer's first message was a photo of a hearing notice, and it was refused and lost. */
  it('a photo as his first message accepts his invitation too, and is never answered "Open the email, accept it"', async () => {
    const h = anInboundHarness({ open: [], who: { personId: 'person-brian', userId: 'u-brian', externalId: 'participant:p-brian' } });
    let joined = false;
    const participants: any = { accept: jest.fn(async () => { joined = true; return { accessToken: 'x' }; }) };
    (h.service as any).participants = participants;
    h.prisma.person.findFirst = jest.fn(async () => ({ id: 'person-brian', email: 'brian@muchemi.test', phone: '+254712345678' }));
    h.prisma.person.updateMany = jest.fn(async () => ({ count: 1 }));
    h.prisma.groundParticipant.findFirst = jest.fn(async () => (joined ? null : { ground: { label: 'Litigation team daily' } }));
    h.prisma.groundParticipant.findMany = jest.fn(async (q: any) => (q?.where?.invitedAt && !joined ? [{ id: 'p-brian', userId: null, inviteToken: 'tok-brian', invitedAt: new Date() }] : []));
    h.prisma.user = { findFirst: jest.fn(async () => (joined ? { id: 'u-brian' } : null)), findUnique: jest.fn(async () => null), updateMany: jest.fn(async () => ({ count: 0 })) };
    h.prisma.checkIn.findMany = jest.fn(async () => (joined ? [{ id: 'ci-brian-1', status: 'NOT_STARTED', sessionNumber: 1, availableFrom: null, createdAt: new Date(), ground: { label: 'Litigation team daily', scenario: 'PULSE_CHECK', overWhatsApp: null, cadence: 'DAILY' } }] : []));
    const photo = { entry: [{ changes: [{ value: { messages: [{ id: 'wamid.p1', from: '2348012345678', type: 'image', image: { id: 'media-1', mime_type: 'image/jpeg', caption: 'Hearing notice attached.' } }] } }] }] };
    await h.service.handle('org-1', photo, 'ours');
    expect(participants.accept).toHaveBeenCalledWith('tok-brian');
    expect(h.said.join(' ')).not.toMatch(/Open the email, accept it/);
  });
});

describe('the opening goes on WhatsApp to somebody invited by their number, once', () => {
  it('Brian is sent the submitted checkin_open message beside the email, and not again', async () => {
    const sends: any[] = [];
    const prisma: any = {
      checkIn: { findMany: jest.fn(async () => [{ id: 'ci-brian-1', groundId: 'g-lit', participant: { email: 'brian@muchemi.test', ground: { label: 'Litigation team daily', organizationId: 'org-1', overWhatsApp: null, simplerWords: false } } }]) },
      organization: { findMany: jest.fn(async () => [{ id: 'org-1' }]) },
      whatsAppSend: { findFirst: jest.fn(async () => (sends.length ? { id: 's1' } : null)) },
      person: { findFirst: jest.fn(async () => ({ phone: '+254712345678', givenName: 'Brian' })) },
    };
    const whatsapp: any = { isEnabled: jest.fn(async () => true), sendFor: jest.fn(async (...a: any[]) => { sends.push(a); return { sent: true }; }) };
    const cron = Object.create(GroundsCron.prototype) as any;
    cron.prisma = prisma;
    cron.whatsapp = whatsapp;
    cron.logger = { warn: jest.fn(), log: jest.fn() };
    expect(await cron.openTheCheckInOnWhatsAppForTheInvited(new Date('2026-10-19T05:00:00Z'))).toEqual({ sent: 1 });
    expect(sends[0][1]).toBe('+254712345678');
    expect(sends[0][2]).toBe('Hi Brian, your check-in for Litigation team daily is open. It takes about ten minutes, and you can answer right here. Just reply when you are ready.');
    expect(sends[0][3]).toMatchObject({ checkInId: 'ci-brian-1', kind: 'checkin-open' });
    expect(await cron.openTheCheckInOnWhatsAppForTheInvited(new Date('2026-10-19T05:15:00Z'))).toEqual({ sent: 0 });
  });
});

describe('one number for a person (reviewer, 14 October)', () => {
  it('Kevin, added on People with his number on his sign-in, is sent the opening though the roster has no number', async () => {
    const sends: any[] = [];
    const prisma: any = {
      checkIn: { findMany: jest.fn(async () => [{ id: 'ci-kevin-1', groundId: 'g', participant: { email: 'kevin@kilima.test', ground: { label: 'Sales daily', organizationId: 'org-1', overWhatsApp: null, simplerWords: false } } }]) },
      organization: { findMany: jest.fn(async () => [{ id: 'org-1' }]) },
      whatsAppSend: { findFirst: jest.fn(async () => null) },
      person: { findFirst: jest.fn(async () => ({ phone: null, givenName: 'Kevin' })) },
      user: { findFirst: jest.fn(async () => ({ phoneNumber: '+254722000202', firstName: 'Kevin' })) },
    };
    const cron = Object.create(GroundsCron.prototype) as any;
    cron.prisma = prisma;
    cron.whatsapp = { isEnabled: jest.fn(async () => true), sendFor: jest.fn(async (...a: any[]) => { sends.push(a); return { sent: true }; }) };
    cron.logger = { warn: jest.fn(), log: jest.fn() };
    expect(await cron.openTheCheckInOnWhatsAppForTheInvited(new Date('2026-10-19T05:00:00Z'))).toEqual({ sent: 1 });
    expect(sends[0][1]).toBe('+254722000202');
  });

  it('his "Hi" from that number joins him, instead of "Open the email, accept it"', async () => {
    const h = anInboundHarness({ open: [], who: { personId: 'person-kevin', userId: 'u-kevin', externalId: 'u-kevin' } });
    let joined = false;
    (h.service as any).participants = { accept: jest.fn(async () => { joined = true; return {}; }) };
    h.prisma.person.findFirst = jest.fn(async () => ({ id: 'person-kevin', email: 'kevin@kilima.test' }));
    h.prisma.person.updateMany = jest.fn(async () => ({ count: 0 }));
    h.prisma.groundParticipant.findFirst = jest.fn(async (q: any) => (q?.where?.inviteToken ? { inviteToken: 'tok-kevin' } : (q?.where?.userId === null ? { ground: { label: 'Sales daily' } } : null)));
    /* Every invitation waiting is read now, not only the first (polish round 15): the mock answers the list the same way. */
    h.prisma.groundParticipant.findMany = jest.fn(async (q: any) => (q?.where?.invitedAt && !joined ? [{ id: 'p-kevin', userId: null, inviteToken: 'tok-kevin', invitedAt: new Date() }] : []));
    h.prisma.user = { findFirst: jest.fn(async () => ({ id: 'u-kevin' })), findUnique: jest.fn(async () => null) };
    h.prisma.checkIn.findMany = jest.fn(async () => (joined ? [{ id: 'ci-kevin-1', status: 'NOT_STARTED', sessionNumber: 1, availableFrom: null, createdAt: new Date(), ground: { label: 'Sales daily', scenario: 'PULSE_CHECK', overWhatsApp: null, cadence: 'DAILY' } }] : []));
    await h.service.handle('org-1', h.message('Hi'), 'ours');
    expect(h.said.join(' ')).not.toMatch(/Open the email, accept it/);
    expect(h.conversation.open).toHaveBeenCalledWith('ci-kevin-1', 'u-kevin', undefined);
  });
});
