import { ExecutionContext } from '@nestjs/common';
import { Reflector } from '@nestjs/core';
import { AsksForAProperSignIn } from '../../common/decorators/asks-for-a-proper-sign-in.decorator';
import { AnEmailButtonOpensPagesOnly, SIGN_IN_PROPERLY } from '../../common/guards/an-email-button-opens-pages-only.guard';
import { BillingController } from '../billing/billing.controller';
import { ParticipantsController } from '../participants/participants.controller';
import { UsersController } from '../users/users.controller';
import { AuthController } from './auth.controller';
import { AuthService } from './auth.service';
import { aFreshButtonFrom, aSignInLinkFor, whatAButtonOpens } from './a-button-that-signs-in';
import { A_FRESH_ONE_WAS_ASKED_FOR, AButtonThatSignsInController } from './a-button-that-signs-in.controller';
import { hashed } from './a-token-is-stored-as-its-hash';

const DAY = 24 * 60 * 60 * 1000;
const ONE = 'a'.repeat(64);
const TWO = 'b'.repeat(64);

/** The two tables these functions touch, holding rows, with the few filters they use. */
function aDatabase() {
  const users = [
    { id: 'rita', email: 'Rita@kijani.test', firstName: 'Rita', isActive: true, deletedAt: null as Date | null },
    { id: 'gone', email: 'gone@kijani.test', firstName: 'Gone', isActive: false, deletedAt: null as Date | null },
  ];
  const rows: any[] = [];
  const passes = (row: any, c: any) => Object.entries(c).every(([k, v]: any) => (v && typeof v === 'object' && 'lt' in v ? row[k] && row[k] < v.lt : row[k] === v));
  const prisma: any = {
    user: { findFirst: async ({ where }: any) => users.find((u) => u.email.toLowerCase() === where.email.equals.toLowerCase() && u.isActive && !u.deletedAt) ?? null },
    emailVerificationToken: {
      create: async ({ data }: any) => { const r = { id: `t${rows.length}`, browserKeyHash: null, freshAskedAt: null, usedAt: null, ...data }; rows.push(r); return r; },
      findUnique: async ({ where }: any) => { const r = rows.find((x) => x.token === where.token); return r ? { ...r, user: users.find((u) => u.id === r.userId) } : null; },
      updateMany: async ({ where, data }: any) => {
        const hit = rows.filter((r) => r.id === where.id && where.OR.some((c: any) => passes(r, c)));
        hit.forEach((r) => Object.assign(r, data));
        return { count: hit.length };
      },
    },
  };
  return { prisma, rows, users };
}
const button = async (db: ReturnType<typeof aDatabase>, organizationId?: string) => (await aSignInLinkFor(db.prisma, { email: 'rita@KIJANI.test', next: '/grounds/g1/board', organizationId }))!;

describe('the button in an email', () => {
  it('is made for an active sign-in only, stored hashed, for seven days', async () => {
    const db = aDatabase();
    const raw = await button(db);
    expect(raw).toMatch(/^eb-[a-f0-9]{64}$/);
    expect(db.rows[0]).toMatchObject({ token: hashed(raw), type: 'EMAIL_BUTTON', next: '/grounds/g1/board' });
    expect(JSON.stringify(db.rows)).not.toContain(raw);
    expect(Math.round((db.rows[0].expiresAt.getTime() - Date.now()) / DAY)).toBe(7);
    expect(await aSignInLinkFor(db.prisma, { email: 'gone@kijani.test', next: '/today' })).toBeNull();
    expect(await aSignInLinkFor(db.prisma, { email: 'nobody@kijani.test', next: '/today' })).toBeNull();
  });

  it('never keeps a place outside this app', async () => {
    const db = aDatabase();
    const raw = await aSignInLinkFor(db.prisma, { email: 'rita@kijani.test', next: '//elsewhere.test' });
    expect(await whatAButtonOpens(db.prisma, { token: raw!, browserKey: ONE })).toMatchObject({ kind: 'sign-in', next: '/today' });
  });

  it('works again and again in the first browser, and in no other', async () => {
    const db = aDatabase();
    const raw = await button(db);
    for (let i = 0; i < 2; i++) expect(await whatAButtonOpens(db.prisma, { token: raw, browserKey: ONE })).toMatchObject({ kind: 'sign-in', userId: 'rita' });
    expect(await whatAButtonOpens(db.prisma, { token: raw, browserKey: TWO })).toEqual({ kind: 'not-here', firstName: 'Rita' });
    expect(db.rows[0].browserKeyHash).toBe(hashed(ONE));
  });

  it('gives it to one of two browsers that open it at the same moment', async () => {
    const db = aDatabase();
    const raw = await button(db);
    const both = await Promise.all([ONE, TWO].map((browserKey) => whatAButtonOpens(db.prisma, { token: raw, browserKey })));
    expect(both.map((r) => r.kind).sort()).toEqual(['not-here', 'sign-in']);
  });

  it('stops after seven days, even in its own browser', async () => {
    const db = aDatabase();
    const raw = await button(db);
    await whatAButtonOpens(db.prisma, { token: raw, browserKey: ONE });
    expect(await whatAButtonOpens(db.prisma, { token: raw, browserKey: ONE }, new Date(Date.now() + 8 * DAY))).toEqual({ kind: 'not-here', firstName: 'Rita' });
  });

  it('goes straight on for the same person, in a second browser and after seven days', async () => {
    const db = aDatabase();
    const raw = await button(db);
    await whatAButtonOpens(db.prisma, { token: raw, browserKey: ONE });
    for (const when of [new Date(), new Date(Date.now() + 8 * DAY)]) {
      expect(await whatAButtonOpens(db.prisma, { token: raw, browserKey: TWO, signedInUserId: 'rita' }, when)).toMatchObject({ kind: 'already-here', next: '/grounds/g1/board' });
    }
  });

  it('with somebody else signed in, nothing changes until they press switch', async () => {
    const db = aDatabase();
    const raw = await button(db);
    expect(await whatAButtonOpens(db.prisma, { token: raw, browserKey: ONE, signedInUserId: 'grace' })).toEqual({ kind: 'somebody-else', firstName: 'Rita' });
    expect(db.rows[0].browserKeyHash).toBeNull();
    expect(await whatAButtonOpens(db.prisma, { token: raw, browserKey: ONE, signedInUserId: 'grace', switchPerson: true })).toMatchObject({ kind: 'sign-in', userId: 'rita' });
  });

  it('opens nothing for an ordinary sign-in link, or for somebody whose sign-in has ended', async () => {
    const db = aDatabase();
    const raw = await button(db);
    db.users[0].deletedAt = new Date();
    expect(await whatAButtonOpens(db.prisma, { token: raw, browserKey: ONE })).toEqual({ kind: 'unknown' });
    db.users[0].deletedAt = null;
    db.rows[0].type = 'EMAIL_VERIFICATION';
    expect(await whatAButtonOpens(db.prisma, { token: raw, browserKey: ONE })).toEqual({ kind: 'unknown' });
  });
});

describe('asking for a new one', () => {
  it('sends a fresh link for the same page to the same address, once in two minutes', async () => {
    const db = aDatabase();
    const raw = await button(db, 'o1');
    const fresh = await aFreshButtonFrom(db.prisma, raw);
    expect(fresh).toMatchObject({ email: 'Rita@kijani.test', firstName: 'Rita' });
    expect(db.rows[1]).toMatchObject({ next: '/grounds/g1/board', organizationId: 'o1', browserKeyHash: null });
    expect(await aFreshButtonFrom(db.prisma, raw)).toBeNull();
    expect(await aFreshButtonFrom(db.prisma, raw, new Date(Date.now() + 3 * 60 * 1000))).not.toBeNull();
  });

  it('answers the same for a real link, an unknown one, and a mail that failed', async () => {
    const db = aDatabase();
    const raw = await button(db);
    const send = jest.fn().mockResolvedValueOnce({});
    const c = new AButtonThatSignsInController(db.prisma, {} as any, { sendSignInLinkEmail: send } as any);
    expect(await c.sendANewOne({ token: raw })).toEqual({ message: A_FRESH_ONE_WAS_ASKED_FOR });
    expect(send).toHaveBeenCalledWith('Rita@kijani.test', 'Rita', expect.stringMatching(/^eb-/));
    expect(await c.sendANewOne({ token: 'eb-unknown' })).toEqual({ message: A_FRESH_ONE_WAS_ASKED_FOR });
    db.rows[0].freshAskedAt = null;
    send.mockRejectedValueOnce(new Error('mail is down'));
    expect(await c.sendANewOne({ token: raw })).toEqual({ message: A_FRESH_ONE_WAS_ASKED_FOR });
  });
});

describe('somebody in two organisations', () => {
  const service = (member: boolean) => {
    const s: any = Object.create(AuthService.prototype);
    s.prisma = {
      user: { findUniqueOrThrow: async () => ({ id: 'rita', organizationId: 'o1' }), update: jest.fn(async ({ data }: any) => ({ id: 'rita', email: 'r', tokenEpoch: 0, ...data })) },
      organizationMembership: { findUnique: async ({ where }: any) => (where.userId_organizationId.organizationId === 'o1' || member ? { role: 'MEMBER', heldForASeat: false, organization: {} } : null) },
    };
    s.jwtService = { sign: (claims: any) => claims };
    s.userShapeFor = async () => ({ id: 'rita' });
    s.theUserShape = async () => ({ id: 'rita' });
    s.belongsElsewhere = async () => false;
    return s;
  };
  it('lands in the one the page is in, where they are a member', async () => {
    expect((await service(true).signedInFromAnEmailButton('rita', 'o2')).accessToken).toMatchObject({ organizationId: 'o2', via: 'email-button' });
  });
  it('and stays where they are when they are not', async () => {
    const s = service(false);
    expect((await s.signedInFromAnEmailButton('rita', 'o2')).accessToken).toMatchObject({ organizationId: 'o1', via: 'email-button' });
    expect(s.prisma.user.update).not.toHaveBeenCalled();
  });
});

describe('what a session from a button may not do', () => {
  const guard = new AnEmailButtonOpensPagesOnly(new Reflector());
  const asks = (via: string | null, method: string, handler: any, controller: any) =>
    guard.canActivate({ getHandler: () => handler, getClass: () => controller, switchToHttp: () => ({ getRequest: () => ({ method, user: { signedInVia: via } }) }) } as unknown as ExecutionContext);
  class Any { read() { /* a route */ } }

  it('deletes nothing, anywhere', () => {
    expect(() => asks('email-button', 'DELETE', Any.prototype.read, Any)).toThrow(expect.objectContaining({ response: expect.objectContaining({ code: SIGN_IN_PROPERLY }) }));
    expect(asks('link', 'DELETE', Any.prototype.read, Any)).toBe(true);
  });
  it('answers and reads as anybody does', () => {
    expect(asks('email-button', 'POST', Any.prototype.read, Any)).toBe(true);
    expect(asks('email-button', 'GET', BillingController.prototype.status, BillingController)).toBe(true);
  });
  it('changes no billing, password, sign-in address or billing address', () => {
    const p = BillingController.prototype as any;
    const writes = Object.getOwnPropertyNames(p).filter((n) => n !== 'constructor' && [1, 2, 3, 4].includes(Reflect.getMetadata('method', p[n])));
    expect(writes.length).toBeGreaterThan(8);
    const let_ = writes.filter((n) => { try { return asks('email-button', 'POST', p[n], BillingController); } catch { return false; } });
    expect(let_.map((n) => Reflect.getMetadata('path', p[n]))).toEqual(['remind-the-admins']);
    for (const [c, m] of [[AuthController, 'requestPasswordSetup'], [ParticipantsController, 'updateMyEmail'], [UsersController, 'renameOrganization']] as any[]) {
      expect(() => asks('email-button', 'POST', c.prototype[m], c)).toThrow('You came in from a button in an email');
      expect(asks('password', 'POST', c.prototype[m], c)).toBe(true);
    }
  });
  it('and the mark can be taken back off one route', () => {
    @AsksForAProperSignIn() class Marked { @AsksForAProperSignIn(false) fine() { /* a route */ } no() { /* a route */ } }
    expect(asks('email-button', 'POST', Marked.prototype.fine, Marked)).toBe(true);
    expect(() => asks('email-button', 'POST', Marked.prototype.no, Marked)).toThrow();
  });
});
