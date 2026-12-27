import { readFileSync } from 'fs';
import { join } from 'path';
import { GroundsByApiService } from './grounds-by-api.service';

const SRC = readFileSync(join(__dirname, 'grounds-by-api.service.ts'), 'utf8')
  .replace(/\/\*[\s\S]*?\*\//g, '').replace(/^\s*\/\/.*$/gm, '');

function svc(o: { person?: any; user?: any; people?: Record<string, any> } = {}) {
  const calls: any[] = [];
  const prisma: any = {
    person: { findFirst: async ({ where }: any) =>
      (o.people ? o.people[where.externalId] : undefined) ?? (o.person === undefined
        ? { email: `${where.externalId}@x.com`, displayName: where.externalId, active: true } : o.person) },
    user: { findFirst: async () => (o.user === undefined ? { id: `u-${Math.min(1,1)}`, email: 'ada@x.com' } : o.user), findUnique: async () => (o as any).signedInElsewhere ?? null },
    /* Somebody waiting for an admin here (D-103): their place is held with a request. */
    organizationMembership: { findMany: async () => ((o as any).waiting ? [{ userId: 'u-zuri', user: { email: 'ada@x.com' } }] : []) },
    membershipRequest: { findMany: async () => ((o as any).waiting ? [{ userId: 'u-zuri', status: 'PENDING', requestedAt: new Date() }] : []) },
    ground: { findFirst: async () => ({ id: 'g1', participants: [] }) },
    groundParticipant: { findMany: async () => [{ email: 'lin@x.com', inviteToken: 'tok-lin', inviteTokenExpiresAt: null }] },
  };
  const grounds: any = { createForLead: async (org: string, uid: string, dto: any) => {
    calls.push({ org, uid, dto }); return { id: 'g1', ...dto }; } };
  const reports: any = { get: async (gid: string, uid: string) => ({ gid, readAs: uid }) };
  const board: any = { waitingAcrossTheOrg: async () => ({ waiting: [], waitedOn: [] }) };
  const config: any = { get: () => 'https://app' };
  return { service: new GroundsByApiService(prisma, grounds, reports, board, config), calls };
}

const base = { actingPersonExternalId: 'ada', label: 'Q4 leadership', scenario: 'OKR_ALIGNMENT', moment: 'STARTING' };

describe('opening a Groundwork from another product', () => {
  it('goes through the same service the product uses', async () => {
    /*
     * The whole reason parity holds. Nothing downstream asks how a ground was made, so reusing
     * createForLead means an API ground is not a different kind of thing that has to be kept in step.
     */
    expect(SRC).toMatch(/this\.grounds\.createForLead\(/);
    const { service, calls } = svc();
    await service.open('org-a', base as any);
    expect(calls).toHaveLength(1);
    expect(calls[0].dto.label).toBe('Q4 leadership');
    expect(calls[0].dto.scenario).toBe('OKR_ALIGNMENT');
  });

  it('refuses to open one with no situation', async () => {
    /* A check-in without a scenario is a form. The scenario pack is most of the intelligence. */
    const { service } = svc();
    await expect(service.open('org-a', { ...base, scenario: '' } as any)).rejects.toThrow(/scenario is required/);
  });

  it('requires a named person and never invents an initiator', async () => {
    /*
     * A machine token carries an organisation and nobody in particular. A ground has an initiator
     * whose name appears in a report and who receives the invitations - a token allowed to conjure
     * one would put grounds in the record that nobody opened.
     */
    const { service } = svc();
    await expect(service.open('org-a', { ...base, actingPersonExternalId: '' } as any))
      .rejects.toThrow(/actingPersonExternalId is required/);
    expect(SRC).not.toMatch(/initiatorId: *['"`]|systemUser|serviceAccount/);
  });

  it('and says which of the two things is missing', async () => {
    /* "Not found" sends a developer to check the wrong thing. Being in the directory and never
       having signed in is a real, fixable state. */
    const notPushed = svc({ person: null });
    await expect(notPushed.service.open('org-a', base as any)).rejects.toThrow(/Push them through SCIM first/);
    const neverSignedIn = svc({ user: null });
    await expect(neverSignedIn.service.open('org-a', base as any)).rejects.toThrow(
      'is in the directory but has never signed in to Groundwork, so nobody can open a check-in or read a report as them yet. Send their email address to POST /api/v1/auth/member-signin and Groundwork emails them a sign-in link. Once they open it, this works.');
  });

  it('and says somebody waiting to be let in is waiting, not that they never signed in (D-103)', async () => {
    const waiting = svc({ user: null, signedInElsewhere: { id: 'u-zuri' }, waiting: true } as any);
    await expect(waiting.service.open('org-a', base as any)).rejects.toThrow(
      'has signed in to Groundwork and is waiting for an admin here to let them in, so nobody can open a check-in or read a report as them yet. An admin can let them in on the People page.');
  });

  it('refuses a deactivated person', async () => {
    /* Somebody's integration still running after they left, naming them as initiator for the life
       of the ground. */
    const { service } = svc({ person: { email: 'gone@x.com', displayName: 'Gone', active: false } });
    await expect(service.open('org-a', base as any)).rejects.toThrow(/deactivated/);
  });

  it('takes participants by directory id, never by email address', async () => {
    /*
     * The caller's identity system already has everybody's address. An integration passing raw
     * emails around is a copy of somebody's contact list that nobody asked for.
     */
    const { service, calls } = svc();
    await service.open('org-a', { ...base, participants: [
      /* An email is passed in deliberately: it must be ignored, not trusted. The first version of
         this test passed none, so it could not tell the two apart. */
      { personExternalId: 'lin', email: 'attacker@elsewhere.test', roleAsDescribed: 'Sales' },
    ] } as any);
    expect(calls[0].dto.participants).toEqual([{ email: 'lin@x.com', roleAsDescribed: 'Sales' }]);
  });
});

describe('reading a report through the API', () => {
  it('reads as a named person, never as nobody', async () => {
    /*
     * Treating a machine token as an org admin would make the API a way to read everybody's
     * synthesis with a credential belonging to no one - a permission no human in the company has.
     */
    const { service } = svc();
    await expect(service.report('org-a', 'g1', '')).rejects.toThrow(/reads as somebody, never as nobody/);
    expect(await service.report('org-a', 'g1', 'ada')).toEqual({ gid: 'g1', readAs: 'u-1' });
  });

  it('and hands the existing permission check the person, not a bypass', async () => {
    /* reports.get already refuses somebody with no standing. The API must go through it rather
       than around it. */
    expect(SRC).toMatch(/this\.reports\.get\(groundId, user\.id, organizationId\)/);
  });
});

describe('the integration can deliver its own invitations', () => {
  it('gets a link back per participant, in its own vocabulary', async () => {
    /*
     * Not a defect in the invite flow: a participant added by anybody, in the product or here, is
     * linked to an account only when they accept, and that is consent. What was missing is that
     * nothing handed the links back - so Lovedida would have had to rely on Groundwork's emails
     * arriving in their people's inboxes, which is exactly what an embedded integration exists to
     * avoid.
     */
    const { service } = svc();
    const out: any = await service.open('org-a', {
      ...base, participants: [{ personExternalId: 'lin', roleAsDescribed: 'Sales' }],
    } as any);
    expect(out.invitations).toEqual([
      { personExternalId: 'lin', url: 'https://app/invite?token=tok-lin', expiresAt: null },
    ]);
  });

  it('and never hands back an email address they did not send', () => {
    /* They sent directory ids and were careful not to send addresses. Giving addresses back would
       make them match on the one thing they kept on their side. */
    const SRC = readFileSync(join(__dirname, 'grounds-by-api.service.ts'), 'utf8')
      .replace(/\/\*[\s\S]*?\*\//g, '').replace(/^\s*\/\/.*$/gm, '');
    const block = SRC.slice(SRC.indexOf('const invitations'), SRC.indexOf('return { ...ground, invitations }'));
    expect(block).not.toMatch(/email: i\.email/);
  });
});
