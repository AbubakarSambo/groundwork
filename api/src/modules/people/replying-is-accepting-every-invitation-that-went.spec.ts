import { acceptTheInvitationsWaiting, anInvitationWaiting } from './who-this-is';

/*
 * REPLYING IS ACCEPTING, FOR EVERY INVITATION THAT WENT (20-day run, sweep 1, fix B2).
 * D-06-12: Johan and Lerato's oldest rows were check-ins still waiting for an admin, whose accept refused, so their real S07 invitation was never
 * accepted and every WhatsApp message met "the invitation has not been accepted yet". D-03-02: Lena had a sign-in made at setup and never
 * accepted, so her reply was read as mail from somebody in no check-in. D-03-06: Ivan was invited with no link and no sign-in.
 */
function aRoster(rows: any[]) {
  const accepted: string[] = [];
  const users: any[] = [{ id: 'u-lena', email: 'lena@mwangaza.test', firstName: 'Lena' }];
  const prisma: any = {
    person: { findFirst: async () => null, updateMany: async () => ({ count: 0 }) },
    user: {
      findUnique: async () => null,
      findFirst: async ({ where }: any) => users.find((u) => u.email.toLowerCase() === String(where.email.equals).toLowerCase()) ?? null,
      updateMany: async () => ({ count: 0 }),
    },
    groundParticipant: {
      findMany: async ({ where }: any) => rows.filter((r) => r.email === where.email.equals && !r.acceptedAt && r.invitedAt),
      updateMany: async ({ where, data }: any) => { const r = rows.find((x) => x.id === where.id); if (r && (where.userId !== null || !r.userId)) Object.assign(r, data); return { count: r ? 1 : 0 }; },
    },
  };
  const accept = async (token: string) => {
    const r = rows.find((x) => x.inviteToken === token)!;
    if (r.ground.status === 'AWAITING_APPROVAL') throw new Error('This check-in is not approved yet.');
    let u = users.find((x) => x.email === r.email);
    if (!u) { u = { id: `u-${r.email.split('@')[0]}`, email: r.email, firstName: '' }; users.push(u); }
    Object.assign(r, { userId: u.id, acceptedAt: new Date() });
    accepted.push(r.id);
  };
  return { prisma, accept, accepted, rows };
}

describe('replying is accepting every invitation that went', () => {
  it('a check-in still waiting for an admin is not an invitation, and never stops the one that went (Johan, D-06-12)', async () => {
    const w = aRoster([
      { id: 'gp-payables', email: 'johan@orion.test', userId: null, inviteToken: 'tok-p', invitedAt: null, acceptedAt: null, ground: { status: 'AWAITING_APPROVAL' } },
      { id: 'gp-s07', email: 'johan@orion.test', userId: null, inviteToken: 'tok-s07', invitedAt: new Date('2027-01-14'), acceptedAt: null, ground: { status: 'AWAITING_PARTIES' } },
    ]);
    const userId = await acceptTheInvitationsWaiting(w.prisma, w.accept, 'org', { personId: null, userId: null, email: 'johan@orion.test' });
    expect(w.accepted).toEqual(['gp-s07']);
    expect(userId).toBe('u-johan');
    expect(w.rows[0].acceptedAt).toBeNull();
  });

  it('a sign-in made at setup is stamped accepted, with no sign-in link mailed (Lena, D-03-02)', async () => {
    const w = aRoster([{ id: 'gp-s03', email: 'lena@mwangaza.test', userId: 'u-lena', inviteToken: 'tok-s03', invitedAt: new Date('2027-01-14'), acceptedAt: null, ground: { status: 'AWAITING_PARTIES' } }]);
    const userId = await acceptTheInvitationsWaiting(w.prisma, w.accept, 'org', { personId: null, userId: 'u-lena', email: 'lena@mwangaza.test' });
    expect(userId).toBe('u-lena');
    expect(w.accepted).toEqual([]);
    expect(w.rows[0].acceptedAt).toBeInstanceOf(Date);
  });

  it('an invitation that went with no link is accepted through a link made for it (Ivan, D-03-06)', async () => {
    const w = aRoster([{ id: 'gp-water', email: 'ivan@mwangaza.test', userId: null, inviteToken: null, invitedAt: new Date('2026-12-14'), acceptedAt: null, ground: { status: 'ACTIVE' } }]);
    const userId = await acceptTheInvitationsWaiting(w.prisma, w.accept, 'org', { personId: null, userId: null, email: 'ivan@mwangaza.test' });
    expect(w.accepted).toEqual(['gp-water']);
    expect(userId).toBe('u-ivan');
  });

  it('what counts as an invitation waiting is read from the row', () => {
    expect(anInvitationWaiting({ invitedAt: new Date(), acceptedAt: null, ground: { status: 'ACTIVE' } })).toBe(true);
    expect(anInvitationWaiting({ invitedAt: null, acceptedAt: null, ground: { status: 'ACTIVE' } })).toBe(false);
    expect(anInvitationWaiting({ invitedAt: new Date(), acceptedAt: new Date(), ground: { status: 'ACTIVE' } })).toBe(false);
    expect(anInvitationWaiting({ invitedAt: new Date(), acceptedAt: null, awaitingSeat: true, ground: { status: 'ACTIVE' } })).toBe(false);
    expect(anInvitationWaiting({ invitedAt: new Date(), acceptedAt: null, ground: { status: 'AWAITING_APPROVAL' } })).toBe(false);
  });
});
