import { GroundStatus } from '@prisma/client';
import { GroundsService } from './grounds.service';
import { CANNOT_OPEN, GUESTS_DO_NOT_OPEN } from './who-may-open-a-check-in';

jest.mock('../participants/a-guest-is-a-guest-from-the-moment-they-are-added', () => ({
  ...jest.requireActual('../participants/a-guest-is-a-guest-from-the-moment-they-are-added'),
  theirPlaceHereOnceAdded: jest.fn(async () => 'a seat'),
}));
jest.mock('./check-in-yourself', () => ({ ...jest.requireActual('./check-in-yourself'), theLeadsPlaceIn: jest.fn(async () => undefined) }));
jest.mock('./the-session-for-a-day', () => ({ ...jest.requireActual('./the-session-for-a-day'), whenTheirFirstSessionOpens: jest.fn(async () => null) }));

/**
 * EVERY DOOR READS ONE RULE ON WHO MAY OPEN A CHECK-IN, AND WHETHER IT WAITS FOR AN ADMIN (20-day run day 01, D-082).
 *
 * Kodi Labs lets only its named leads open check-ins, and they wait for an admin. Through the developer API, acting as Aisha (a member), a
 * check-in opened at once and Faith was emailed, because the API opened every check-in by the admin's path (createForLead) and that path
 * read neither setting. Now createForLead reads the same rule the product's create reads (mayOpenHere): Aisha is refused with the
 * product's own words, Kevin (a lead) gets a check-in that waits for an admin, and an admin's opens as before. Its people go through
 * addParticipant, which holds their invitations while it waits (group C review, item 3), and the lead is told only once it is open.
 */
function kodi(role: string | null, how: { whoMayOpen?: string; needsApproval?: boolean } = {}) {
  const created: any[] = [];
  const participants: any[] = [];
  const tx: any = {
    ground: { create: jest.fn(async ({ data }: any) => { created.push(data); return { id: 'g-new', ...data }; }) },
    groundParticipant: { create: jest.fn(async ({ data }: any) => { participants.push(data); return { id: `p${participants.length}`, ...data }; }) },
    checkIn: { create: jest.fn(async () => ({ id: 'c1' })) },
  };
  const prisma: any = {
    $transaction: jest.fn(async (fn: any) => fn(tx)),
    organization: { findUnique: jest.fn(async () => ({ whoMayOpenCheckIns: how.whoMayOpen ?? 'NAMED_LEADS', checkInsNeedApproval: how.needsApproval ?? true })) },
    organizationMembership: { findUnique: jest.fn(async () => (role ? { role } : null)) },
    user: { findUnique: jest.fn(async () => ({ firstName: 'Kevin', email: 'aisha@kodilabs.test', passwordHash: 'x' })) },
    ground: { findUnique: jest.fn(async () => (created[0] ? { id: 'g-new', ...created[0] } : null)) },
  };
  const email: any = { sendTheInviteThisGroundSends: jest.fn(async () => ({})), sendLeadInvite: jest.fn(async () => ({})) };
  const billing: any = { canCreateGround: jest.fn(async () => ({ allowed: true })) };
  const config: any = { get: () => 'http://localhost:5173' };
  const service: any = new GroundsService(prisma, email, billing, { emit: () => undefined } as any, { emit: async () => undefined } as any, config, { respond: async () => '' } as any);
  service.aNewCheckInMayBeThisSituation = jest.fn(async () => undefined);
  service.findOrCreateUserForEmail = jest.fn(async () => ({ id: 'u-lead', isNewUser: false, canSignIn: true }));
  service.isThereASeatFor = jest.fn(async () => ({ room: true }));
  service.tellParticipantsAboutThis = jest.fn(async () => undefined);
  service.readTheKindOfWork = jest.fn(async () => undefined);
  /* Its people are added by the one path that decides seats and invitations (addParticipant), proved on its own and on the bed copy. */
  service.addParticipant = jest.fn(async () => ({}));
  return { service: service as GroundsService, prisma, email, created, participants };
}

const OPEN_ONE: any = { leadEmail: 'aisha@kodilabs.test', label: 'Kodi API check', scenario: 'NEW_PROJECT', moment: 'STARTING', participants: [{ email: 'faith@kodilabs.test' }] };

describe('opening a check-in for a lead, which is the developer API\'s door, reads the one rule', () => {
  it('a member where only named leads may open one is refused in the product\'s own words, and nothing is made or sent', async () => {
    const k = kodi('MEMBER');
    await expect(k.service.createForLead('org-kodi', 'u-aisha', OPEN_ONE)).rejects.toThrow(CANNOT_OPEN);
    expect(k.prisma.$transaction).not.toHaveBeenCalled();
    expect(k.email.sendTheInviteThisGroundSends).not.toHaveBeenCalled();
  });

  it('a guest is refused whatever the setting', async () => {
    const k = kodi('GUEST', { whoMayOpen: 'EVERYONE' });
    await expect(k.service.createForLead('org-kodi', 'u-peter', OPEN_ONE)).rejects.toThrow(GUESTS_DO_NOT_OPEN);
  });

  it('a lead\'s check-in waits for an admin, its people go through addParticipant, and the lead is not told until the approval', async () => {
    const k = kodi('LEAD');
    await k.service.createForLead('org-kodi', 'u-kevin', OPEN_ONE);
    expect(k.created[0].status).toBe(GroundStatus.AWAITING_APPROVAL);
    expect((k.service as any).addParticipant).toHaveBeenCalledWith('g-new', 'org-kodi', 'u-kevin', expect.objectContaining({ email: 'faith@kodilabs.test' }));
    expect(k.email.sendLeadInvite).not.toHaveBeenCalled();
  });

  it('a member waits too where anybody may open one and approval is on', async () => {
    const k = kodi('MEMBER', { whoMayOpen: 'EVERYONE' });
    await k.service.createForLead('org-kodi', 'u-aisha', OPEN_ONE);
    expect(k.created[0].status).toBe(GroundStatus.AWAITING_APPROVAL);
  });

  it('nobody found on the membership is read as a member, never as an admin', async () => {
    const k = kodi(null);
    await expect(k.service.createForLead('org-kodi', 'u-nobody', OPEN_ONE)).rejects.toThrow(CANNOT_OPEN);
  });

  it('an admin\'s opens at once, and the lead somebody else named is told they lead it', async () => {
    const k = kodi('ADMIN');
    await k.service.createForLead('org-kodi', 'u-wanjiru', OPEN_ONE);
    expect(k.created[0].status).toBe(GroundStatus.OPEN);
    expect((k.service as any).addParticipant).toHaveBeenCalledTimes(1);
    expect(k.email.sendLeadInvite).toHaveBeenCalledWith('aisha@kodilabs.test', 'Kevin', 'Kevin', 'Kodi API check', 'http://localhost:5173/grounds/g-new', { kind: 'LEAD_INVITE', groundId: 'g-new' });
  });

  it('a lead\'s opens at once where the organisation turned approval off', async () => {
    const k = kodi('LEAD', { needsApproval: false });
    await k.service.createForLead('org-kodi', 'u-kevin', OPEN_ONE);
    expect(k.created[0].status).toBe(GroundStatus.OPEN);
  });
});

describe('and the product\'s own create reads the same rule', () => {
  it('the membership row decides the role', async () => {
    const lead = kodi('LEAD');
    expect(await lead.service.mayOpenHere('org-kodi', 'u-kevin')).toEqual({ may: true, waits: true });
    const member = kodi('MEMBER');
    expect(await member.service.mayOpenHere('org-kodi', 'u-mercy')).toEqual({ may: false, because: CANNOT_OPEN });
    /* The membership row is the one source of the role: there is no other way in for it (group C review, item 2). */
    expect(member.prisma.organizationMembership.findUnique).toHaveBeenCalledTimes(1);
  });
});

/**
 * AND THE APPROVAL BOX SAYS A SEAT ONLY OF WHO TAKES ONE (D-074). Kevin's agreement check-in names Peter Otieno of Nimbus Hosting, a guest
 * from another company, free under the guests rule (common/seats.ts). Wanjiru's approval box read "Approving it gives a seat to Peter
 * Otieno, who is new here." It now names only who takes a seat by the one count: her own new people, and guests past the free five for
 * each paid person.
 */
describe('what approving gives, read from the one seat count', () => {
  function approvalBox(named: { email: string; nameGiven: string }[], seats: { everyone: number; guests: number }) {
    const prisma: any = {
      groundParticipant: { findMany: jest.fn(async () => named) },
      /* Nobody named holds a seat yet; the organisation's own count is everyone, then its guests (theSeatsTaken). */
      user: { count: jest.fn(async ({ where }: any) => (where.email ? 0 : where.memberships?.some?.role === 'GUEST' ? seats.guests : seats.everyone)) },
      organization: { findUnique: jest.fn(async () => ({ email: 'wanjiru@kodilabs.test', joinDomain: 'kodilabs.test' })) },
      person: { findFirst: jest.fn(async () => null) },
    };
    const billing: any = { whatApprovingCosts: jest.fn(async (_o: string, names: string[]) => (names.length ? `Approving it gives a seat to ${names.join(' and ')}, who is new here.` : null)) };
    const service = new GroundsService(prisma, {} as any, billing, { emit: () => undefined } as any, { emit: async () => undefined } as any, { get: () => '' } as any, {} as any);
    return { service, billing };
  }

  it('a guest from another company inside the free allowance is not said to take a seat, and nothing about seats is said', async () => {
    const b = approvalBox([{ email: 'peter@nimbushosting.test', nameGiven: 'Peter Otieno' }], { everyone: 12, guests: 2 });
    expect(await b.service.whatApprovingGives('g-nimbus', 'org-kodi')).toBeNull();
    expect(b.billing.whatApprovingCosts).toHaveBeenCalledWith('org-kodi', []);
  });

  it('somebody new from Kodi Labs itself still takes one, and is named', async () => {
    const b = approvalBox([{ email: 'amos@kodilabs.test', nameGiven: 'Amos Kariuki' }, { email: 'peter@nimbushosting.test', nameGiven: 'Peter Otieno' }], { everyone: 12, guests: 2 });
    expect(await b.service.whatApprovingGives('g-nimbus', 'org-kodi')).toBe('Approving it gives a seat to Amos Kariuki, who is new here.');
  });

  it('a guest past the free five for each paid person takes one, and is named', async () => {
    /* One paid person and five guests: the allowance is full, so a sixth guest takes a seat. */
    const b = approvalBox([{ email: 'peter@nimbushosting.test', nameGiven: 'Peter Otieno' }], { everyone: 6, guests: 5 });
    expect(await b.service.whatApprovingGives('g-nimbus', 'org-kodi')).toBe('Approving it gives a seat to Peter Otieno, who is new here.');
  });

  it('one its lead confirms first says so while it waits for an admin, so the yes hands it to the lead', async () => {
    const k = kodi('LEAD');
    await k.service.createForLead('org-kodi', 'u-kevin', OPEN_ONE, { theLeadConfirmsFirst: true });
    expect(k.created[0]).toMatchObject({ status: GroundStatus.AWAITING_APPROVAL, groundAuditLog: { leadConfirmsNext: true } });
  });
});
