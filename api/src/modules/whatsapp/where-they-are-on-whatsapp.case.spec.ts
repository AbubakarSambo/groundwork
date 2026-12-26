import { whereTheyAreOnWhatsApp, WHERE_ON_WHATSAPP_SAYS } from './where-they-are-on-whatsapp';
import { whereEachPersonIsOnWhatsApp, theOpeningGoesToTheNumberJustAdded, TRIES_AT_MOST } from '../grounds/the-lead-adds-a-whatsapp-number';
import { formsOfTheSameNumber } from './a-number-whatsapp-can-reach';
import { FIRST_CONTACT_NOT_APPROVED } from './the-first-message-to-a-number';
import { THEY_SAID_STOP } from './a-message-outside-the-window';

/**
 * PILOTS ON WHATSAPP, 14 OCTOBER: People showed nowhere whether somebody could check in on WhatsApp. Where they are is read
 * from the record: no number, not connected (saved, nothing sent or received), waiting for their first message (something
 * went, nothing came back), connected (they have written from it).
 */
function records(o: { sent?: boolean; received?: boolean }) {
  return {
    whatsAppInboundMessage: { findFirst: jest.fn(async () => (o.received ? { messageId: 'in:theirs:254722000202:1' } : null)) },
    whatsAppSend: { findFirst: jest.fn(async () => (o.sent ? { id: 's1' } : null)) },
  };
}

describe('where somebody is on WhatsApp', () => {
  it('reads each state from what happened', async () => {
    expect(await whereTheyAreOnWhatsApp(records({}), null)).toBe('no-number');
    expect(await whereTheyAreOnWhatsApp(records({}), '+254722000202')).toBe('not-connected');
    expect(await whereTheyAreOnWhatsApp(records({ sent: true }), '+254722000202')).toBe('waiting');
    expect(await whereTheyAreOnWhatsApp(records({ sent: true, received: true }), '+254722000202')).toBe('connected');
  });
  it('says each in a full sentence', () => {
    expect(WHERE_ON_WHATSAPP_SAYS.waiting).toBe('They have not written on WhatsApp yet.');
    expect(WHERE_ON_WHATSAPP_SAYS.connected).toBe('Connected. They have written from this number.');
  });
});

describe('the WhatsApp roster of a check-in is for whoever runs it and an admin only', () => {
  const prisma: any = {
    ground: { findFirst: jest.fn(async () => ({ id: 'g1', initiatorId: 'u-grace', createdByUserId: 'u-grace' })) },
    groundParticipant: { findMany: jest.fn(async () => [{ id: 'p-kevin', email: 'kevin@kilima.test', user: { phoneNumber: '+254722000202' } }]) },
    person: { findFirst: jest.fn(async () => null) },
    ...records({ sent: true }),
  };
  it('Grace, who runs it, and an admin read each person\'s number and where they are', async () => {
    expect(await whereEachPersonIsOnWhatsApp(prisma, { groundId: 'g1', organizationId: 'o1', userId: 'u-grace', role: 'LEAD' }))
      .toEqual([{ participantId: 'p-kevin', phone: '+254722000202', whatsapp: 'waiting', says: 'They have not written on WhatsApp yet.' }]);
    expect(await whereEachPersonIsOnWhatsApp(prisma, { groundId: 'g1', organizationId: 'o1', userId: 'u-admin', role: 'ADMIN' })).toHaveLength(1);
  });
  it('a member, and a lead who does not run it, are refused', async () => {
    await expect(whereEachPersonIsOnWhatsApp(prisma, { groundId: 'g1', organizationId: 'o1', userId: 'u-mercy', role: 'MEMBER' })).rejects.toMatchObject({ status: 403 });
    await expect(whereEachPersonIsOnWhatsApp(prisma, { groundId: 'g1', organizationId: 'o1', userId: 'u-njeri', role: 'LEAD' })).rejects.toMatchObject({ status: 403 });
  });
});


/* PILOTS ON WHATSAPP, 14 OCTOBER: an admin adds Kevin's number, and his open session's opening goes there at once (D2). */
describe('the opening goes to a number just added', () => {
  const world = (o: { sent?: boolean; received?: boolean; openedBefore?: boolean; keptInApp?: boolean } = {}) => {
    const send = { sendFor: jest.fn(async () => ({ sent: true })) };
    const prisma: any = {
      ...records(o),
      /* Kevin has joined, so he is told his round is open; somebody not joined yet is welcomed instead (the 19 December demo run, issue 5). */
      groundParticipant: { findFirst: jest.fn(async () => ({ userId: 'u-kevin', nameGiven: null, addedByUserId: null, user: { firstName: 'Kevin' }, ground: { label: 'Sales daily', overWhatsApp: o.keptInApp ? false : null, simplerWords: false, toldToParticipants: null, initiator: null, organization: { name: 'Kito Foods' } } })) },
      checkIn: { findFirst: jest.fn(async () => ({ id: 'ci-kevin', participant: { user: { firstName: 'Kevin' }, nameGiven: null, ground: { label: 'Sales daily', overWhatsApp: o.keptInApp ? false : null, simplerWords: false } } })) },
    };
    if (o.openedBefore) prisma.whatsAppSend = { findFirst: jest.fn(async () => null), findMany: jest.fn(async () => [{ sentAt: new Date(), kind: 'checkin-open', error: null }]) };
    return { send, prisma };
  };
  const input = { groundId: 'g1', participantId: 'p-kevin', organizationId: 'o1', phone: '+254722000202' };
  it('goes once, as the approved opening, to the number just added', async () => {
    const w = world();
    expect(await theOpeningGoesToTheNumberJustAdded(w.prisma, w.send, input, true)).toBe(true);
    expect(w.send.sendFor).toHaveBeenCalledWith('o1', '+254722000202', expect.stringContaining('your check-in for Sales daily is open'), { checkInId: 'ci-kevin', kind: 'checkin-open', params: ['Kevin', 'Sales daily'] });
  });
  it('not when WhatsApp is off, the check-in is kept in the app, the number was used before, or the opening already went', async () => {
    for (const [o, on] of [[{}, false], [{ keptInApp: true }, true], [{ received: true }, true], [{ sent: true }, true], [{ openedBefore: true }, true]] as const) {
      const w = world(o as any);
      expect(await theOpeningGoesToTheNumberJustAdded(w.prisma, w.send, input, on as boolean)).toBe(false);
      expect(w.send.sendFor).not.toHaveBeenCalled();
    }
  });
});

/*
 * A PILOT CLIENT, 10 DECEMBER 2026: an opening refused while groundwork_first_contact was not approved told nobody, so it never stops the
 * next try. One that went, or that waits for the morning, still does. The send record here answers the writer's own question, as Postgres would.
 */
describe('an opening to a saved number goes again only after a refusal that changes', () => {
  type Row = { sentAt: Date | null; kind: string; error: string | null };
  const world = (rows: Row[], claimed = 1) => {
    const send = { sendFor: jest.fn(async () => ({ sent: true })) };
    const prisma: any = {
      whatsAppInboundMessage: { findFirst: jest.fn(async () => null) },
      whatsAppSend: { findFirst: jest.fn(async () => null), findMany: jest.fn(async () => rows) },
      /* Amani has joined, so her round's opening goes; somebody not joined yet is welcomed instead. */
      groundParticipant: { findFirst: jest.fn(async () => ({ userId: 'u-amani', nameGiven: null, addedByUserId: null, user: { firstName: 'Amani' }, ground: { label: 'Field team', overWhatsApp: null, simplerWords: false, toldToParticipants: null, initiator: { firstName: 'Grace' }, organization: { name: 'Kilima' } } })) },
      checkIn: { findFirst: jest.fn(async () => ({ id: 'ci-amani', participant: { user: { firstName: 'Amani' }, nameGiven: null, ground: { label: 'Field team', overWhatsApp: null, simplerWords: false } } })) },
      $executeRaw: jest.fn(async () => claimed),
    };
    return { send, prisma };
  };
  const phone = '+254722000303';
  const input = { groundId: 'g1', participantId: 'p-amani', organizationId: 'o1', phone };
  const refused = (error: string | null): Row => ({ sentAt: null, kind: 'checkin-open:first-contact', error });

  it('asks the record for every try of this opening on this number, in any form of it', async () => {
    const w = world([]);
    await theOpeningGoesToTheNumberJustAdded(w.prisma, w.send, input, true);
    expect(w.prisma.whatsAppSend.findMany.mock.calls[0][0].where).toEqual({ checkInId: 'ci-amani', kind: { startsWith: 'checkin-open' }, phone: { in: formsOfTheSameNumber(phone) } });
  });
  it('goes again after a try refused while groundwork_first_contact was not approved', async () => {
    const w = world([refused(FIRST_CONTACT_NOT_APPROVED)]);
    expect(await theOpeningGoesToTheNumberJustAdded(w.prisma, w.send, input, true)).toBe(true);
    expect(w.send.sendFor).toHaveBeenCalledTimes(1);
  });
  it('not again once one went', async () => {
    const w = world([refused(FIRST_CONTACT_NOT_APPROVED), { sentAt: new Date(), kind: 'checkin-open', error: null }]);
    expect(await theOpeningGoesToTheNumberJustAdded(w.prisma, w.send, input, true)).toBe(false);
    expect(w.send.sendFor).not.toHaveBeenCalled();
  });
  it('not again once it waits for the morning', async () => {
    const w = world([{ sentAt: null, kind: 'checkin-open:quiet-hours', error: 'held' }]);
    expect(await theOpeningGoesToTheNumberJustAdded(w.prisma, w.send, input, true)).toBe(false);
    expect(w.send.sendFor).not.toHaveBeenCalled();
  });
  it('not again after a refusal that will not change: Meta refused the number, or they said STOP', async () => {
    for (const error of ['{"error":{"code":131026,"message":"Receiver is incapable of receiving this message"}}', THEY_SAID_STOP]) {
      const w = world([refused(error)]);
      expect(await theOpeningGoesToTheNumberJustAdded(w.prisma, w.send, input, true)).toBe(false);
      expect(w.send.sendFor).not.toHaveBeenCalled();
    }
  });
  it(`not after ${TRIES_AT_MOST} tries`, async () => {
    const w = world(Array.from({ length: TRIES_AT_MOST }, () => refused(FIRST_CONTACT_NOT_APPROVED)));
    expect(await theOpeningGoesToTheNumberJustAdded(w.prisma, w.send, input, true)).toBe(false);
    expect(w.send.sendFor).not.toHaveBeenCalled();
  });
  it('two saves a moment apart send it once: only the save that claims the try sends', async () => {
    const lost = world([], 0);
    expect(await theOpeningGoesToTheNumberJustAdded(lost.prisma, lost.send, input, true)).toBe(false);
    expect(lost.send.sendFor).not.toHaveBeenCalled();
    const won = world([], 1);
    expect(await theOpeningGoesToTheNumberJustAdded(won.prisma, won.send, input, true)).toBe(true);
    expect(won.send.sendFor).toHaveBeenCalledTimes(1);
  });
});
