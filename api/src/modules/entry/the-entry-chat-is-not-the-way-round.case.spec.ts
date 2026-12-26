import { EntryService } from './entry.service';
import { GroundsService } from '../grounds/grounds.service';
import { ForbiddenException } from '@nestjs/common';

/**
 * THE ENTRY CHAT IS NOT A WAY ROUND WHO MAY OPEN A CHECK-IN.
 *
 * `POST /entry/commit` is authenticated, so anybody already signed in can walk the entry chat -
 * an admin, a lead, or somebody who only takes part in other people's check-ins. It then created
 * the ground with the role hardcoded to ADMIN, on the argument that the entry flow's creator is
 * the admin of the organisation just made for them. True for a brand new sign-up. False for
 * everybody else who reaches it.
 *
 * So a member refused at the create page could open the entry chat, click "Save this", and get a
 * check-in that skipped both the permission and the approval. Found by asking what happens when
 * somebody who already has an account uses the entry chat.
 */
const svc = (role: string) => {
  const created: any[] = [];
  const s = Object.create(EntryService.prototype) as any;
  s.logger = { log: () => {}, warn: () => {}, error: () => {} };
  s.prisma = {
    user: { findUnique: async () => ({ role }) },
    /* The rule reads the role from the membership row, its one source (group C review). */
    organizationMembership: { findUnique: async () => ({ role }) },
    organization: {
      findUnique: async () => ({ whoMayOpenCheckIns: 'NAMED_LEADS', checkInsNeedApproval: true }),
      update: async () => ({}),
    },
    /* The draft-recovery reads this path makes before it gets to the question. */
    entryDraft: {
      updateMany: async () => ({ count: 0 }),
      findFirst: async () => null,
      findUnique: async () => null,
    },
    ground: { findUnique: async () => null },
  };
  /* Changed for the round 4 review (20-day run): the entry door no longer keeps its own copy of who may open a check-in. grounds.create
     asks the one rule (mayOpenHere), which reads the role from the membership row, so the create here asks the real rule, as grounds.create does. */
  s.grounds = {
    /* Updated 15 December 2026 (D-082, group C second review): the door passes no role at all, so what is recorded is how many arguments
       it passed; the role that decides is the one mayOpenHere reads from the membership row. */
    create: async (...args: any[]) => {
      const [o, i] = args;
      const answer = await GroundsService.prototype.mayOpenHere.call({ prisma: s.prisma }, o, i);
      if (!answer.may) throw new ForbiddenException(answer.because);
      created.push(args.length);
      throw new Error('stop here - the role is what this spec is about');
    },
    createForLead: async () => { created.push('for-lead'); throw new Error('stop here'); },
  };
  return { s, created };
};

const dto = { groundLabel: 'A check-in', history: [{ role: 'user', content: 'hello' }], contributors: [] } as any;

describe('somebody signed in who may not open a check-in', () => {
  it('is refused, rather than let through by the other door', async () => {
    const { s, created } = svc('MEMBER');
    await expect(s.commit('org1', 'u1', dto)).rejects.toBeInstanceOf(ForbiddenException);
    expect(created).toHaveLength(0);
  });

  it('and is told the same thing the create page tells them', async () => {
    const { s } = svc('MEMBER');
    await expect(s.commit('org1', 'u1', dto)).rejects.toThrow(/named/i);
  });
});

describe('and everybody who may', () => {
  it('passes no role through, so neither a hardcoded ADMIN nor a stale one can reach the create', async () => {
    /* A lead's check-in must still wait for approval. Hardcoding ADMIN skipped that too. */
    const { s, created } = svc('LEAD');
    await expect(s.commit('org1', 'u1', dto)).rejects.toThrow(/stop here/);
    expect(created).toEqual([3]);
  });

  it('including a brand new sign-up, who genuinely is an admin', async () => {
    const { s, created } = svc('ADMIN');
    await expect(s.commit('org1', 'u1', dto)).rejects.toThrow(/stop here/);
    expect(created).toEqual([3]);
  });
});
