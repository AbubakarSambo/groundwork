import { ForbiddenException } from '@nestjs/common';
import { GroundsService } from './grounds.service';

/**
 * REQUEST 178: RESENDING AN INVITATION IS THE LEAD'S, AND AN ADMIN'S (security), AS EACH PERSON IS TOLD.
 *
 * The check-in "Kenya launch" is led by Wairimu; Daniel is an organisation admin; Lola is an admin who set it up for her; Miriam is another member; Omar is
 * a participant in it; Gus is a guest. Only Wairimu, Lola and Daniel may make Groundwork send Femi's invitation again. Everybody else is told, plainly, they
 * may not, and nothing is sent.
 */
function service() {
  const ground = { id: 'g1', organizationId: 'org1', label: 'Kenya launch', initiatorId: 'u-wairimu', createdByUserId: 'u-lola' };
  /* Invited already (invitedAt): an invitation still held is not sent again (group C review, 15 December 2026). */
  /* The row as the database gives it, with what the one joined rule reads (D-19-R5-01). */
  const participant = { id: 'p-femi', groundId: 'g1', email: 'femi@x.test', userId: null, partyType: 'PARTICIPANT', cameThroughTheLink: false, acceptedAt: null, inviteToken: 't', invitedAt: new Date('2026-12-01T08:00:00Z') };
  const sent: any[] = [];
  const prisma: any = {
    ground: { findFirst: jest.fn(async () => ground) },
    groundParticipant: { findFirst: jest.fn(async () => participant), update: jest.fn(async () => ({})) },
    user: { findUnique: jest.fn(async () => ({ id: 'u-wairimu', firstName: 'Wairimu' })) },
    checkIn: { findFirst: jest.fn(async () => null) },
  };
  const email: any = { sendTheInviteThisGroundSends: jest.fn(async (...a: any[]) => { sent.push(a); }) };
  const s = new GroundsService(prisma, email, {} as any, {} as any, { emit: () => Promise.resolve() } as any, {} as any, { respond: async () => '' } as any);
  return { s, sent, prisma };
}
const SENTENCE = 'Only the person who runs this check-in, or an administrator of the organisation, can send an invitation again.';

describe('who may send an invitation again', () => {
  it.each([['Wairimu, who leads it', 'u-wairimu', 'MEMBER'], ['Lola, the admin who set it up', 'u-lola', 'MEMBER'], ['Daniel, an organisation admin', 'u-daniel', 'ADMIN']])('%s', async (_n, userId, role) => {
    const w = service();
    expect(await w.s.resendParticipantInvite('g1', 'p-femi', 'org1', userId, role)).toEqual({ message: 'Invite resent', sent: true, onWhatsApp: false });
    expect(w.sent).toHaveLength(1);
  });

  it.each([['Miriam, another member', 'u-miriam', 'MEMBER'], ['Omar, a participant in it', 'u-omar', 'MEMBER'], ['Gus, a guest', 'u-gus', 'GUEST']])('%s is told no, in a plain sentence, and nothing is sent', async (_n, userId, role) => {
    const w = service();
    const err: any = await w.s.resendParticipantInvite('g1', 'p-femi', 'org1', userId, role).catch((e) => e);
    expect(err).toBeInstanceOf(ForbiddenException);
    expect(err.message).toBe(SENTENCE);
    expect(w.sent).toEqual([]);
    expect(w.prisma.groundParticipant.update).not.toHaveBeenCalled();
  });
});

/**
 * REQUEST 180 ITEMS 5 AND 6, AS THE LEAD READS THEM. Somebody waiting for a seat is sent nothing, and told why; somebody who has joined is
 * told so by name, in a full sentence.
 */
describe('what the lead is told when there is nothing to send', () => {
  function withParticipant(row: any) {
    const w = service();
    w.prisma.groundParticipant.findFirst = jest.fn(async () => ({ id: 'p-femi', groundId: 'g1', email: 'femi@x.test', userId: null, partyType: 'PARTICIPANT', cameThroughTheLink: false, acceptedAt: null, inviteToken: 't', invitedAt: new Date('2026-12-01T08:00:00Z'), ...row }));
    /* The one joined rule reads the row's sessions where the row alone cannot say. */
    w.prisma.groundParticipant.findMany = jest.fn(async () => [{ id: 'p-femi', partyType: 'PARTICIPANT', cameThroughTheLink: false, acceptedAt: null, checkIns: [], ...row }]);
    return w;
  }

  it('Kwesi, waiting for a seat, is sent nothing and the lead reads why', async () => {
    const w = withParticipant({ awaitingSeat: true, nameGiven: 'Kwesi' });
    const err: any = await w.s.resendParticipantInvite('g1', 'p-femi', 'org1', 'u-wairimu', 'MEMBER').catch((e) => e);
    expect(err.message).toBe('Kwesi is waiting for a seat on the plan, so an invitation would not let them in yet. They will get their invitation as soon as there is a seat for them.');
    expect(w.sent).toEqual([]);
    expect(w.prisma.groundParticipant.update).not.toHaveBeenCalled();
  });

  it('Kwesi, who has joined, is named in the refusal', async () => {
    /* Changed for D-19-R5-01: joined is the one joined rule (he accepted), never a sign-in alone. */
    const w = withParticipant({ userId: 'u-kwesi', acceptedAt: new Date('2026-12-02T08:00:00Z'), user: { firstName: 'Kwesi' } });
    const err: any = await w.s.resendParticipantInvite('g1', 'p-femi', 'org1', 'u-wairimu', 'MEMBER').catch((e) => e);
    expect(err.message).toBe('Kwesi has already joined this check-in, so there is no invitation to send again.');
    expect(w.sent).toEqual([]);
  });
});

/**
 * ONE MEANING OF JOINED (D-19-R5-01). Omari Juma was named at set-up, so a sign-in was made for him, and he never accepted. The board said
 * "Omari Juma has not joined yet"; sending his invitation again said he had already joined. Both now read the one joined rule.
 */
describe('somebody with a sign-in made for them who never accepted', () => {
  it('Omari, who has not joined, is sent his invitation again, and the lead reads that it went', async () => {
    const w = service();
    const omari = { id: 'p-omari', groundId: 'g1', email: 'omari@x.test', userId: 'u-omari', partyType: 'PARTICIPANT', cameThroughTheLink: false, acceptedAt: null, inviteToken: 't', invitedAt: new Date('2026-12-01T08:00:00Z'), user: { firstName: 'Omari' } };
    w.prisma.groundParticipant.findFirst = jest.fn(async () => omari);
    w.prisma.groundParticipant.findMany = jest.fn(async () => [{ ...omari, checkIns: [] }]);
    const said = await w.s.resendParticipantInvite('g1', 'p-omari', 'org1', 'u-wairimu', 'MEMBER').catch((e: any) => e);
    expect(said).toEqual({ message: 'Invite resent', sent: true, onWhatsApp: false });
    expect(w.sent).toHaveLength(1);
  });
});

/** End-to-end check of 16 November, M-8: the lead pressed Resend twice and read nothing. The second press did not send (the same mail goes once a day), and she is told so. */
describe('what Resend invite answers when the same invitation already went today', () => {
  it('says it was not sent again', async () => {
    const w = service();
    (w.s as any).email.sendTheInviteThisGroundSends = jest.fn(async (...a: any[]) => { a[5].outcome = 'suppressed'; });
    expect(await w.s.resendParticipantInvite('g1', 'p-femi', 'org1', 'u-wairimu', 'MEMBER')).toEqual({ message: 'The same invite already went today', sent: false, onWhatsApp: false });
  });
});

/**
 * SENT AGAIN ON WHATSAPP TOO (channels month, run 6, R6-20: "The other one says she never got anything"). The invitation goes by email and on
 * WhatsApp for everyone, so sending it again sends the WhatsApp opening again to the number on record, even though one went before.
 */
describe('Resend invite sends the WhatsApp opening again where a number is on record', () => {
  it('Femi, with a number on the roster, is sent the opening again, and the lead is told it went on WhatsApp', async () => {
    const w = service();
    const texts: any[] = [];
    w.prisma.person = { findMany: jest.fn(async () => [{ phone: '+254722000333' }]) };
    w.prisma.organization = { findMany: jest.fn(async () => [{ id: 'org1' }]) };
    w.prisma.user.findFirst = jest.fn(async () => null);
    /* Femi has not joined, so what goes again is his welcome (the 19 December demo run, issue 5), which reads him and his check-in from his place in it. */
    const femi = await w.prisma.groundParticipant.findFirst();
    w.prisma.groundParticipant.findFirst = jest.fn(async () => ({ ...femi, nameGiven: 'Femi', addedByUserId: null, user: null, ground: { label: 'Kenya launch', overWhatsApp: true, simplerWords: false, toldToParticipants: null, initiator: { firstName: 'Wairimu' }, organization: { name: 'Kodi Labs' } } }));
    w.prisma.checkIn.findFirst = jest.fn(async ({ where }: any) => (where.status === 'NOT_STARTED' ? { id: 'ci-1', availableFrom: null } : null));
    w.prisma.checkIn.findMany = jest.fn(async () => [{ id: 'ci-1' }]);
    /* An opening already went to this number: sending again on the lead's ask sends it anyway. */
    w.prisma.whatsAppSend = { findFirst: jest.fn(async () => ({ id: 'before' })) };
    (w.s as any).moduleRef = { get: () => ({ isEnabled: async () => true, reaches: async () => true, sendFor: jest.fn(async (...a: any[]) => { texts.push(a); return { sent: true }; }) }) };
    expect(await w.s.resendParticipantInvite('g1', 'p-femi', 'org1', 'u-wairimu', 'MEMBER')).toEqual({ message: 'Invite resent', sent: true, onWhatsApp: true });
    expect(w.sent).toHaveLength(1);
    expect(texts.map((t) => [t[0], t[1], t[3].checkInId])).toEqual([['org1', '+254722000333', 'ci-1']]);
    expect(texts[0][2]).toMatch(/Femi/);
  });
});

describe('an invitation still held is not sent again', () => {
  function withParticipant(row: any) {
    const w = service();
    w.prisma.groundParticipant.findFirst = jest.fn(async () => ({ id: 'p-femi', groundId: 'g1', email: 'femi@x.test', userId: null, partyType: 'PARTICIPANT', cameThroughTheLink: false, acceptedAt: null, inviteToken: 't', invitedAt: new Date('2026-12-01T08:00:00Z'), ...row }));
    return w;
  }
  /*
   * AN INVITATION STILL HELD IS NOT SENT AGAIN (20-day run, group C review, 15 December 2026). invitedAt is the one owner of "was this
   * person invited". Pressing "Send again" on a check-in waiting for its approval, before its start, or before the lead's address is
   * confirmed sent the email and the WhatsApp anyway.
   */
  it('Femi, on a check-in waiting for an admin to approve it, is sent nothing and the lead reads why', async () => {
    const w = withParticipant({ invitedAt: null, nameGiven: 'Femi' });
    w.prisma.ground.findFirst = jest.fn(async () => ({ id: 'g1', organizationId: 'org1', label: 'Kenya launch', initiatorId: 'u-wairimu', createdByUserId: 'u-lola', status: 'AWAITING_APPROVAL' }));
    const err: any = await w.s.resendParticipantInvite('g1', 'p-femi', 'org1', 'u-wairimu', 'MEMBER').catch((e: any) => e);
    expect(err.message).toBe('This check-in is waiting for an admin to approve it, so nobody on it has been invited yet. Femi will get their invitation as soon as it is approved.');
    expect(w.sent).toEqual([]);
    expect(w.prisma.groundParticipant.update).not.toHaveBeenCalled();
  });

  it('Femi, whose invitation waits for the start or for the lead\'s address, is sent nothing and the lead reads why', async () => {
    const w = withParticipant({ invitedAt: null, nameGiven: 'Femi' });
    const err: any = await w.s.resendParticipantInvite('g1', 'p-femi', 'org1', 'u-wairimu', 'MEMBER').catch((e: any) => e);
    /* Updated 15 December 2026 (group C third review, item 8): "on its own" was untrue of an invitation the lead holds back, so the general
       case no longer says it; the lead's own hold and a start date to come each have their own sentence. */
    expect(err.message).toBe('Femi has not been sent an invitation yet, so there is nothing to send again. It goes as soon as the check-in can start for them.');
    expect(w.sent).toEqual([]);
  });

  it('a resend that goes out is the time they were invited', async () => {
    const w = withParticipant({});
    await w.s.resendParticipantInvite('g1', 'p-femi', 'org1', 'u-wairimu', 'MEMBER');
    expect(w.prisma.groundParticipant.update).toHaveBeenCalledWith(expect.objectContaining({ data: expect.objectContaining({ invitedAt: expect.any(Date) }) }));
  });
});

/*
 * THE 19 DECEMBER DEMO RUN, F4.D1: setup held Tunde's invitation ("Check in on your own first, invite later"), and Patience, an admin, asked by
 * message for it to be sent. Asking is the yes the hold waited for: it goes now, as a first invitation, signed by her, and is no longer held.
 */
describe('an invitation held until the check-in sends its invitations', () => {
  it('goes when an admin asks, signed by her', async () => {
    const w = service();
    w.prisma.ground.findFirst = jest.fn(async () => ({ id: 'g1', organizationId: 'org1', label: 'Federal requests', initiatorId: 'u-wairimu', createdByUserId: null, status: 'ACTIVE' }));
    w.prisma.groundParticipant.findFirst = jest.fn(async () => ({ id: 'p-femi', groundId: 'g1', email: 'femi@x.test', userId: null, partyType: 'PARTICIPANT', cameThroughTheLink: false, acceptedAt: null, inviteToken: 't', invitedAt: null, inviteHeldAt: new Date('2027-01-04T09:00:00Z') }));
    const r = await w.s.resendParticipantInvite('g1', 'p-femi', 'org1', 'u-daniel', 'ADMIN');
    expect(r.sent).toBe(true);
    expect(w.sent).toHaveLength(1);
    expect(w.prisma.groundParticipant.update).toHaveBeenCalledWith({ where: { id: 'p-femi' }, data: { addedByUserId: 'u-daniel' } });
    const last = w.prisma.groundParticipant.update.mock.calls.pop()[0];
    expect(last.data).toMatchObject({ inviteHeldAt: null });
  });

  it('still waits while the check-in waits for its lead to confirm it', async () => {
    const w = service();
    w.prisma.ground.findFirst = jest.fn(async () => ({ id: 'g1', organizationId: 'org1', label: 'Federal requests', initiatorId: 'u-wairimu', createdByUserId: null, status: 'AWAITING_LEAD' }));
    w.prisma.groundParticipant.findFirst = jest.fn(async () => ({ id: 'p-femi', groundId: 'g1', email: 'femi@x.test', userId: null, partyType: 'PARTICIPANT', cameThroughTheLink: false, acceptedAt: null, inviteToken: 't', invitedAt: null, inviteHeldAt: new Date('2027-01-04T09:00:00Z') }));
    await expect(w.s.resendParticipantInvite('g1', 'p-femi', 'org1', 'u-daniel', 'ADMIN')).rejects.toThrow(/has not been sent an invitation yet/);
    expect(w.sent).toEqual([]);
  });
});
