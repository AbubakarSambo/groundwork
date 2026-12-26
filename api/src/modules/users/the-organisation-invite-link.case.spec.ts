import { TheOrganisationInviteLinkService, aNewCode } from './the-organisation-invite-link.service';
import { whatTheOwnerOfAPlaceNeeds } from '../participants/a-place-in-an-organisation-for-specs';
import { tellTheAdminsOfEveryoneNewlyWaiting } from '../participants/somebody-is-waiting-at-the-door';

/**
 * THE ORGANISATION'S OWN INVITE LINK (U.3, Hafsah, 26 September), BY BEHAVIOUR.
 */
function make(o: {
  code?: string | null; room?: boolean; member?: boolean | 'held';
  /** The founding admin's address, whose domain is "the organisation's domain" (item 11). */
  orgEmail?: string;
  /** The address of whoever is joining through the link. */
  joinerEmail?: string;
  /** They already asked once, and it is still pending (with their place held, as waiting always is). */
  pendingRequest?: boolean;
} = {}) {
  let code: string | null = o.code === undefined ? 'baridi-7k2p' : o.code;
  const orgEmail = o.orgEmail ?? 'wairimu@baridi.co.ke';
  const joinerEmail = o.joinerEmail ?? 'amani@baridi.co.ke';
  const created: any[] = [];
  const requests: any[] = [];
  const prisma: any = {
    organization: {
      findUnique: jest.fn(async ({ where }: any) => {
        if (where.id) return { name: 'Baridi Appliances', inviteLinkCode: code, inviteLinkByUserId: 'u-wairimu' };
        if (where.inviteLinkCode && where.inviteLinkCode === code) return { id: 'baridi', name: 'Baridi Appliances', inviteLinkByUserId: 'u-wairimu', email: orgEmail };
        return null;
      }),
      findFirst: jest.fn(async () => null),
      update: jest.fn(async ({ data }: any) => { code = data.inviteLinkCode; return {}; }),
    },
    user: {
      findUnique: jest.fn(async ({ where }: any) => {
        if (where.id === 'u-wairimu') return { firstName: 'Wairimu', lastName: 'Kamau', isActive: true };
        /* The joiner, by their id or, as the one owner of a place reads them, by their address: somebody whose own organisation is elsewhere. */
        return { id: 'u9', email: joinerEmail, organizationId: 'their-own', isActive: true, deletedAt: null };
      }),
      /* The admins, who are asked about somebody waiting (group C fourth review). */
      findMany: jest.fn(async () => [{ email: 'wairimu@baridi.co.ke', firstName: 'Wairimu' }]),
    },
    organizationMembership: {
      /* Updated 15 December 2026 (group C fifth review): the place they were given is read back, as the database reads it, so the one owner of telling the admins finds them waiting. */
      findUnique: jest.fn(async ({ where }: any) => created.find((c) => c.userId === where?.userId_organizationId?.userId) ?? (o.member ? { id: 'm', role: 'MEMBER', heldForASeat: o.member === 'held' } : null)),
      create: jest.fn(async ({ data }: any) => { created.push(data); return data; }),
    },
    membershipRequest: {
      findUnique: jest.fn(async () => (o.pendingRequest ? { status: 'PENDING' } : null)),
      /* Updated 15 December 2026 (group C third review): an upsert onto a request already waiting updates that one, as the database's unique
         key does, so only a request that was not there is a new one. */
      upsert: jest.fn(async ({ create }: any) => { if (!o.pendingRequest) requests.push(create); return create; }),
      findFirst: jest.fn(async ({ where }: any) => ((o.pendingRequest || requests.length) && where.status === 'PENDING' ? { id: 'r1' } : null)),
      findMany: jest.fn(async () => requests.map((r, i) => ({ id: `r${i + 1}`, ...r }))),
    },
    /*
     * Updated 15 December 2026 (20-day run, group C third review): joining by the link places the person through the one owner of a place
     * (theirPlaceHereOnceAdded), which counts the seats under the organisation's lock and is undone whole when there is no seat.
     */
    $transaction: jest.fn(async (fn: any) => {
      const n = [created.length, requests.length];
      try { return await fn(prisma); } catch (e) { created.length = n[0]; requests.length = n[1]; throw e; }
    }),
  };
  whatTheOwnerOfAPlaceNeeds(prisma);
  /* What the plan includes: no limit, or none left for one more person. */
  const billing: any = { theSeatsThePlanIncludes: jest.fn(async () => ((o.room ?? true) ? null : 0)) };
  const auth: any = { switchOrganization: jest.fn(async () => ({ accessToken: 'tok', user: { role: 'MEMBER' } })) };
  const email: any = { sendSomebodyIsWaiting: jest.fn(async () => undefined) };
  /* The admins are told by the one owner of telling them, once the join has committed (group C fifth review). */
  /* The moment the owner began telling the admins, written at the server's first start, before anybody here joined (group C seventh review). */
  prisma.platformSetting = { findUnique: jest.fn(async () => ({ value: { at: '2026-01-01T00:00:00.000Z' } })), create: jest.fn() };
  const theAdminsAreTold = () => tellTheAdminsOfEveryoneNewlyWaiting({ prisma, email, logger: { warn: () => undefined } as any });
  return { s: new TheOrganisationInviteLinkService(prisma, billing, auth), created, requests, auth, email, theAdminsAreTold, getCode: () => code };
}

describe('the code', () => {
  it('is the organisation\'s name with a random part', () => {
    expect(aNewCode('Baridi Appliances')).toMatch(/^baridi-appliances-[a-z2-9]{4}$/);
    expect(aNewCode('Baridi Appliances')).not.toBe(aNewCode('Baridi Appliances'));
  });
});

describe('the admin\'s switch', () => {
  it('off clears the link, so the old one stops working', async () => {
    const { s, getCode } = make();
    /* The state also says the role the link gives and whether guests may join (Hafsah, 21 November 2026); off is still off with no code. */
    expect(await s.set('baridi', 'u1', false)).toMatchObject({ on: false, code: null, role: 'MEMBER' });
    expect(getCode()).toBeNull();
    expect(await s.preview('baridi-7k2p')).toEqual({ open: false });
  });

  it('on again makes a new link', async () => {
    const { s, getCode } = make({ code: null });
    const r = await s.set('baridi', 'u1', true);
    expect(r.on).toBe(true);
    expect(r.code).toMatch(/^baridi-appliances-[a-z2-9]{4}$/);
    expect(getCode()).toBe(r.code);
  });
});

describe('somebody holding the link', () => {
  it('reads the organisation and who shared it, and nothing else', async () => {
    const { s } = make();
    expect(await s.preview('baridi-7k2p')).toEqual({ open: true, organisationName: 'Baridi Appliances', inviterName: 'Wairimu Kamau' });
  });

  it('a name alone is not a link', async () => {
    const { s } = make();
    expect(await s.preview('baridi')).toEqual({ open: false });
  });

  it('joins as "Takes part", through the seat check, and is switched in', async () => {
    const { s, created, auth } = make();
    const r: any = await s.join('baridi-7k2p', 'u9');
    /* U.3 review: the membership also records that they came by the link. */
    expect(created).toEqual([{ userId: 'u9', organizationId: 'baridi', role: 'MEMBER', joinedHow: 'link', heldForASeat: false }]);
    expect(auth.switchOrganization).toHaveBeenCalledWith('u9', 'baridi', 'password');
    expect(r.accessToken).toBe('tok');
  });

  it('is refused, in a sentence, when there is no room, and nothing is joined', async () => {
    const { s, created } = make({ room: false });
    await expect(s.join('baridi-7k2p', 'u9')).rejects.toThrow('Baridi Appliances has no room for another person on its plan right now.');
    expect(created).toHaveLength(0);
  });

  it('a link that was turned off does not let anybody in', async () => {
    const { s, created } = make({ code: null });
    await expect(s.join('baridi-7k2p', 'u9')).rejects.toThrow('That invite link is not open any more. Ask whoever sent it for the new one.');
    expect(created).toHaveLength(0);
  });
});

describe('the code is already random, not guessable from the organisation\'s name (item 11)', () => {
  it('draws its random part from crypto.randomBytes, not from anything about the organisation', () => {
    /* Two codes for the same name never repeat, which a name-derived code would. */
    const codes = new Set(Array.from({ length: 20 }, () => aNewCode('Baridi Appliances')));
    expect(codes.size).toBe(20);
    expect([...codes].every((c) => /^baridi-appliances-[a-z2-9]{4}$/.test(c))).toBe(true);
  });
});

describe('somebody from outside the domain waits for an admin (item 11, no DNS proof for now)', () => {
  it('is not made a member on the spot when their email domain does not match the organisation\'s', async () => {
    const { s, created, requests, auth, email, theAdminsAreTold } = make({ orgEmail: 'wairimu@baridi.co.ke', joinerEmail: 'stranger@example.com' });
    const r: any = await s.join('baridi-7k2p', 'u9');
    expect(r).toEqual({ queuedForApproval: true, organisationName: 'Baridi Appliances' });
    /* The admins are asked, by the one owner of telling them, as for every other way in (group C fourth and fifth reviews). */
    expect(await theAdminsAreTold()).toBe(1);
    expect(email.sendSomebodyIsWaiting).toHaveBeenCalledWith('wairimu@baridi.co.ke', 'Wairimu', 'stranger@example.com', 'Wairimu Kamau', null,
      expect.objectContaining({ cameThroughTheOrganisationsLink: true, organisationName: 'Baridi Appliances', theReaderInvitedThem: false }));
    /* Updated 15 December 2026 (group C third review): waiting is a place held, with a request for the admin, so both are written. */
    expect(created).toEqual([{ userId: 'u9', organizationId: 'baridi', role: 'MEMBER', joinedHow: 'link', heldForASeat: true }]);
    expect(auth.switchOrganization).not.toHaveBeenCalled();
    expect(requests).toEqual([{ organizationId: 'baridi', userId: 'u9', email: 'stranger@example.com', requestedByUserId: null, groundId: null, viaInvitation: false, createdAt: expect.any(Date) }]);
  });

  it('still joins on the spot when the domain matches', async () => {
    const { s, created, requests, email, theAdminsAreTold } = make({ orgEmail: 'wairimu@baridi.co.ke', joinerEmail: 'amani@baridi.co.ke' });
    await s.join('baridi-7k2p', 'u9');
    expect(await theAdminsAreTold()).toBe(0);
    expect(created).toEqual([{ userId: 'u9', organizationId: 'baridi', role: 'MEMBER', joinedHow: 'link', heldForASeat: false }]);
    expect(requests).toHaveLength(0);
    expect(email.sendSomebodyIsWaiting).not.toHaveBeenCalled();
  });

  it('does not make anybody wait when the organisation\'s own address is a public mail domain - there is no real domain to compare', async () => {
    const { s, created, requests } = make({ orgEmail: 'wairimu@gmail.com', joinerEmail: 'stranger@example.com' });
    await s.join('baridi-7k2p', 'u9');
    expect(created).toEqual([{ userId: 'u9', organizationId: 'baridi', role: 'MEMBER', joinedHow: 'link', heldForASeat: false }]);
    expect(requests).toHaveLength(0);
  });

  it('says they are still waiting rather than raising a second request', async () => {
    const { s, requests } = make({ orgEmail: 'wairimu@baridi.co.ke', joinerEmail: 'stranger@example.com', member: 'held', pendingRequest: true });
    const r: any = await s.join('baridi-7k2p', 'u9');
    expect(r).toEqual({ queuedForApproval: true, organisationName: 'Baridi Appliances' });
    expect(requests).toHaveLength(0);
  });
});
