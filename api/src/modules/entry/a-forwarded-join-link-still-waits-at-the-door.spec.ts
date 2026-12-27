import { BadRequestException } from '@nestjs/common';
import { EntryService } from './entry.service';
import { A_STRIPE_TEST_KEY } from '../billing/paying-is-possible-for-specs';
import { WAITING_FOR_AN_ADMINS_YES } from '../participants/held-for-a-seat';
import { tellTheAdminsOfEveryoneNewlyWaiting } from '../participants/somebody-is-waiting-at-the-door';

/**
 * A FORWARDED JOIN LINK STILL WAITS AT THE DOOR.
 *
 * The invitation path asks four things before letting somebody in: do they need an admin's
 * approval, is the account marked as waiting, is the request queued, is there a seat. The join
 * link asked none of them and made a MEMBER with a live check-in for whoever opened it - and a join
 * link exists to be forwarded to a cohort. The same rule now decides both, and the person is told
 * they are waiting rather than sent to a check-in that refuses them.
 */
function service(o: { existingUser?: any; memberHere?: boolean; freeGround?: boolean; taken?: number; paying?: boolean; paid?: number; guests?: number } = {}) {
  const writes: Record<string, any[]> = { user: [], membershipRequest: [], membership: [], participant: [], checkIn: [], userUpdate: [] };
  const sent: string[] = [];
  let made: any = null;
  const prisma: any = {
    $transaction: async (fn: any) => fn(prisma),
    /* The organisation's lock, taken by the one owner of a place. */
    $executeRaw: jest.fn(async () => 1),
    ground: { findUnique: jest.fn(async () => ({ id: 'g1', organizationId: 'org1', status: 'ACTIVE', endState: null, initiatorId: 'u-lead', isFreeGround: !!o.freeGround, freeParticipantCap: 5, label: 'Team' })) },
    organization: { findUnique: jest.fn(async () => ({ subscriptionPlan: o.paying ? 'TEAM' : null, subscriptionStatus: o.paying ? 'active' : null })) },
    organizationMembership: {
      /* Updated 15 December 2026 (group C fifth review): the place written is read back, as the database would, so the one owner of telling the admins finds them waiting. */
      findUnique: jest.fn(async () => (o.memberHere ? { id: 'm' } : writes.membership.map((m) => m.create).find(Boolean) ?? null)),
      upsert: jest.fn(async (a: any) => { writes.membership.push(a); return {}; }),
    },
    membershipRequest: {
      upsert: jest.fn(async (a: any) => { writes.membershipRequest.push(a); return {}; }),
      findFirst: jest.fn(async () => (writes.membershipRequest.length ? { id: 'r1' } : null)),
      findMany: jest.fn(async () => writes.membershipRequest.map((a) => ({ id: 'r1', ...a.create }))),
    },
    pendingJoin: {
      findUnique: jest.fn(async () => ({ id: 'pj', joinToken: 'jt', email: 'cohort@else.test', token: 't', expiresAt: new Date(Date.now() + 60_000), usedAt: null, firstName: 'C', lastName: null, roleAsDescribed: null })),
      update: jest.fn(async () => ({})),
    },
    /* Updated 15 December 2026 (group C second review): the one owner of a place makes the sign-in and reads the seats taken, so the
       store remembers the person it made and counts the organisation's people (paid, and guests). */
    user: {
      findUnique: jest.fn(async () => made ?? o.existingUser ?? null),
      findMany: jest.fn(async () => [{ email: 'admin@org1.test', firstName: 'Ann' }]),
      /* A new person's place comes nested in the create, as the database makes it with them. */
      create: jest.fn(async (a: any) => { writes.user.push(a.data); made = { id: 'u-new', ...a.data }; if (a.data.memberships?.create) writes.membership.push({ create: { userId: 'u-new', ...a.data.memberships.create } }); return made; }),
      update: jest.fn(async (a: any) => { writes.userUpdate.push(a); return { ...(made ?? o.existingUser), ...a.data }; }),
      count: jest.fn(async (a: any) => (JSON.stringify(a).includes('GUEST') ? (o.guests ?? 0) : (o.paid ?? 0) + (o.guests ?? 0))),
    },
    groundParticipant: {
      findUnique: jest.fn(async () => null),
      count: jest.fn(async () => o.taken ?? 0),
      create: jest.fn(async (a: any) => { writes.participant.push(a.data); return { id: 'p1', ...a.data }; }),
      update: jest.fn(async () => ({})),
    },
    checkIn: {
      findFirst: jest.fn(async () => null),
      create: jest.fn(async (a: any) => { writes.checkIn.push(a.data); return { id: 'ci1', ...a.data }; }),
    },
    emailVerificationToken: { create: jest.fn(async () => ({})) },
    /* The moment the owner began telling the admins, written at the server's first start, before this join (group C seventh review). */
    platformSetting: { findUnique: jest.fn(async () => ({ value: { at: '2026-01-01T00:00:00.000Z' } })), create: jest.fn() },
  };
  const email: any = {
    sendAddPasswordEmail: jest.fn(async () => ({})),
    sendSomebodyIsWaiting: jest.fn(async (to: string) => { sent.push(to); }),
  };
  const svc = new EntryService({} as any, prisma, {} as any, { sign: jest.fn(() => 'jwt') } as any, email, {} as any, {} as any);
  return { svc, prisma, writes, sent, email };
}

const settle = () => new Promise((r) => setTimeout(r, 0));

/*
 * Updated 15 December 2026 (group C third review): somebody who joins a check-in by its link and waits for an admin's yes does their own
 * check-in meanwhile (Hafsah, 26 November 2026), so the answer is their check-in with the sentence that says what waits for the yes, and
 * never "queued", which sends somebody to "Almost in" with nothing to do. The request for the admin is still written, every time.
 *
 * Updated 15 December 2026 (20-day run, D-074, group C second review): the link places whoever opens it through the one owner of a place
 * (theirPlaceHereOnceAdded), as every other way in does. Waiting is a held membership with a request for an admin's yes, never the
 * account-wide flag; a guest inside the free allowance comes in; a guest past it waits, as the invitation path does.
 */
describe('somebody new, arriving from a forwarded link', () => {
  it('gets a held place, a queued request, and is told so', async () => {
    const { svc, writes } = service();
    const res = await svc.joinConfirm('t');
    expect(writes.user[0]).toMatchObject({ organizationId: 'org1' });
    expect(writes.user[0]).not.toHaveProperty('awaitingOrgApproval');
    expect(writes.membership[0].create).toMatchObject({ organizationId: 'org1', userId: 'u-new', heldForASeat: true });
    expect(writes.membershipRequest).toHaveLength(1);
    expect(writes.membershipRequest[0].create).toMatchObject({ organizationId: 'org1', userId: 'u-new', requestedByUserId: 'u-lead', groundId: 'g1' });
    expect(res.queuedForApproval).toBe(false);
    expect(res.saying).toBe(WAITING_FOR_AN_ADMINS_YES);
  });

  it('still has a participant row and a session-1 check-in to come back to', async () => {
    const { svc, writes } = service();
    const res = await svc.joinConfirm('t');
    expect(writes.participant).toHaveLength(1);
    expect(writes.checkIn[0]).toMatchObject({ sessionNumber: 1, status: 'NOT_STARTED' });
    expect(res.checkInId).toBe('ci1');
  });

  /* Updated 15 December 2026 (group C fifth review, item 2): the admins are told by the one owner of telling them, which reads every request
     still waiting once the join has committed, rather than by the join itself. Same promise: told after the transaction, as somebody who
     came by the link. */
  it('and the admins are told, after the transaction', async () => {
    const { svc, sent, prisma, email } = service();
    await svc.joinConfirm('t');
    await settle();
    expect(sent).toEqual([]);
    expect(await tellTheAdminsOfEveryoneNewlyWaiting({ prisma, email, logger: { warn: () => undefined } as any })).toBe(1);
    expect(sent).toEqual(['admin@org1.test']);
    expect(email.sendSomebodyIsWaiting.mock.calls[0][5]).toMatchObject({ cameThroughTheLink: true });
  });
});

describe('somebody who already belongs here', () => {
  it('is not queued and is not told to wait', async () => {
    const { svc, writes, email } = service({ memberHere: true, existingUser: { id: 'u-here', email: 'cohort@else.test', organizationId: 'org1', role: 'MEMBER', firstName: 'C', isActive: true } });
    const res = await svc.joinConfirm('t');
    expect(res.queuedForApproval).toBe(false);
    expect(res).not.toHaveProperty('saying');
    expect(writes.membershipRequest).toHaveLength(0);
    expect(writes.membership).toHaveLength(0);
    await settle();
    expect(email.sendSomebodyIsWaiting).not.toHaveBeenCalled();
  });
});

describe('somebody with an account in another organisation', () => {
  const elsewhere = { id: 'u-else', email: 'cohort@else.test', organizationId: 'org-other', role: 'ADMIN', firstName: 'C', isActive: true };

  it('arrives as a GUEST here, free and at once while the guests are inside the free allowance', async () => {
    const { svc, writes } = service({ existingUser: elsewhere, paid: 2, guests: 3 });
    const res = await svc.joinConfirm('t');
    expect(writes.membership[0].create).toMatchObject({ organizationId: 'org1', role: 'GUEST', heldForASeat: false });
    expect(writes.membershipRequest).toHaveLength(0);
    expect(res.queuedForApproval).toBe(false);
  });

  it('and waits for an admin\'s yes when a guest more would take a paid seat, as by invitation', async () => {
    const { svc, writes } = service({ existingUser: elsewhere, paid: 2, guests: 10 });
    const res = await svc.joinConfirm('t');
    expect(writes.membership[0].create).toMatchObject({ organizationId: 'org1', role: 'GUEST', heldForASeat: true });
    expect(writes.membershipRequest).toHaveLength(1);
    expect(res.queuedForApproval).toBe(false);
    expect(res.saying).toBe(WAITING_FOR_AN_ADMINS_YES);
  });

  it('and a second arrival does not overwrite a role they were given here', async () => {
    const { svc, writes } = service({ existingUser: elsewhere, memberHere: true });
    await svc.joinConfirm('t');
    expect(writes.membership).toHaveLength(0);
  });

  it('is signed in as their home organisation, as the invitation path does', async () => {
    const { svc, prisma } = service({ existingUser: elsewhere, paid: 2 });
    await svc.joinConfirm('t');
    const jwt = (svc as any).jwt;
    expect(jwt.sign).toHaveBeenCalledWith(expect.objectContaining({ sub: 'u-else', organizationId: 'org-other', role: 'ADMIN' }));
    expect(prisma.user.update).not.toHaveBeenCalledWith(expect.objectContaining({ data: expect.objectContaining({ organizationId: 'org1' }) }));
  });
});

describe('the seat', () => {
  /* The cap applies only where an organisation could pay (Hafsah, 23 November 2026: nobody is refused for having no plan while
     paying is not wired). It follows the Stripe key, so these run with a test key set, and the last one without. */
  const keyBefore = process.env.STRIPE_SECRET_KEY;
  beforeEach(() => { process.env.STRIPE_SECRET_KEY = A_STRIPE_TEST_KEY; });
  afterAll(() => { if (keyBefore === undefined) delete process.env.STRIPE_SECRET_KEY; else process.env.STRIPE_SECRET_KEY = keyBefore; });

  it('a free ground at its cap refuses the same way addParticipant does, and writes nothing', async () => {
    const { svc, writes, prisma } = service({ freeGround: true, taken: 5 });
    await expect(svc.joinConfirm('t')).rejects.toThrow(BadRequestException);
    await expect(svc.joinConfirm('t')).rejects.toThrow(/free plan covers 5 people/);
    expect(writes.participant).toHaveLength(0);
    expect(writes.checkIn).toHaveLength(0);
    /* Refused inside the transaction, so the link is not burned either. */
    expect(prisma.pendingJoin.update).not.toHaveBeenCalled();
  });

  it('a free ground with room, or a paying organisation, lets them on', async () => {
    for (const o of [{ freeGround: true, taken: 4 }, { freeGround: true, taken: 50, paying: true }]) {
      const { svc, writes } = service(o);
      await svc.joinConfirm('t');
      expect(writes.participant).toHaveLength(1);
    }
  });

  it('where nothing can be paid with, a free ground at its cap still lets them on', async () => {
    delete process.env.STRIPE_SECRET_KEY;
    const { svc, writes } = service({ freeGround: true, taken: 5 });
    await svc.joinConfirm('t');
    expect(writes.participant).toHaveLength(1);
  });
});
