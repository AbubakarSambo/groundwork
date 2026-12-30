/**
 * A TEMPORARY APPROVER (Hafsah, 14 December 2026). An admin, or the approver, names a stand-in with a first and a last day. The stand-in
 * approves only that person's steps, only between those days, and it ends by itself. Who may approve is checked in code: the one resolver
 * (who-may-decide.ts) hands the step over, and decidesIt lets only the stand-in decide it on those days.
 */
import { theLinesOf } from '../email/a-mail-as-it-is-read-for-specs';
import { whoDecidesFrom, decidesIt } from './who-may-decide';
import { aStandInChanged, theStandInsOn, dutiesFrom, STAND_IN_REFUSED } from './who-holds-each-duty';
import { aStandInListed, whatTheStandInIsTold, whatTheAwayPersonIsTold, theDaysSaid } from './somebody-approves-in-their-place';
import { SuitesService } from './suites.service';

const ORG = 'org-kodi';
const ROLES: Record<string, string> = { 'u-wanjiru': 'ADMIN', 'u-tomas': 'MEMBER', 'u-brian': 'MEMBER', 'u-amina': 'MEMBER', 'u-guest': 'GUEST' };
const STAND_IN = { forUserId: 'u-tomas', standInUserId: 'u-brian', from: '2027-01-18', until: '2027-01-22' };

function aPrisma(standIns: any[] = [STAND_IN], onLeave: any[] = []) {
  return {
    organizationMembership: { findUnique: jest.fn(async ({ where }: any) => (ROLES[where.userId_organizationId.userId] ? { role: ROLES[where.userId_organizationId.userId] } : null)) },
    organizationSuite: { findUnique: jest.fn(async () => ({ answers: { finance: 'u-tomas', standIns } })) },
    leaveRequest: { findMany: jest.fn(async () => onLeave) },
  } as any;
}
const AMINAS_SPENDING = { organizationId: ORG, requesterUserId: 'u-amina', managerExternalId: null, team: null };
const on = (day: string) => new Date(`${day}T09:00:00Z`);

describe('the stand-in decides only that person’s steps, only on those days', () => {
  it('on 20 January the finance step that names Tomas is Brian’s, and Brian may decide it while Tomas may not', async () => {
    const { who } = await whoDecidesFrom(aPrisma(), ['finance'], AMINAS_SPENDING, 0, { on: on('2027-01-20') });
    expect(who).toEqual({ kind: 'person', rule: 'named', userId: 'u-brian', standingInFor: 'u-tomas' });
    expect(decidesIt(who, { userId: 'u-brian', role: 'MEMBER' }, 'u-amina')).toBe(true);
    expect(decidesIt(who, { userId: 'u-tomas', role: 'MEMBER' }, 'u-amina')).toBe(false);
  });

  it('before the first day and after the last it is Tomas’s again, by itself', async () => {
    for (const day of ['2027-01-17', '2027-01-23']) {
      const { who } = await whoDecidesFrom(aPrisma(), ['finance'], AMINAS_SPENDING, 0, { on: on(day) });
      expect(who).toEqual({ kind: 'person', rule: 'finance', userId: 'u-tomas' });
    }
  });

  it('a step that names somebody else is not Brian’s, and an admin step stays with the admins', async () => {
    const prisma = aPrisma([{ ...STAND_IN, forUserId: 'u-wanjiru' }]);
    expect((await whoDecidesFrom(prisma, ['finance'], AMINAS_SPENDING, 0, { on: on('2027-01-20') })).who).toEqual({ kind: 'person', rule: 'finance', userId: 'u-tomas' });
    expect((await whoDecidesFrom(prisma, ['admin'], AMINAS_SPENDING, 0, { on: on('2027-01-20') })).who).toEqual({ kind: 'admin', rule: 'admin' });
  });

  it('Brian never decides his own request, nor while he is away himself', async () => {
    expect((await whoDecidesFrom(aPrisma(), ['finance'], { ...AMINAS_SPENDING, requesterUserId: 'u-brian' }, 0, { on: on('2027-01-20') })).who).toEqual({ kind: 'person', rule: 'finance', userId: 'u-tomas' });
    const away = [{ userId: 'u-brian', standInUserId: null, status: 'approved', startsOn: new Date('2027-01-19T00:00:00Z'), endsOn: new Date('2027-01-21T00:00:00Z') }];
    expect((await whoDecidesFrom(aPrisma([STAND_IN], away), ['finance'], AMINAS_SPENDING, 0, { on: on('2027-01-20') })).who).toEqual({ kind: 'person', rule: 'finance', userId: 'u-tomas' });
  });
});

describe('a stand-in named for some kinds of request decides only those (D-095)', () => {
  const SPENDING_ONLY = { ...STAND_IN, suites: ['spend'] };
  it('named for spending, Brian decides the spending step that names Tomas, and the leave and hours steps stay with Tomas', async () => {
    const prisma = aPrisma([SPENDING_ONLY]);
    expect((await whoDecidesFrom(prisma, ['finance'], { ...AMINAS_SPENDING, suite: 'spend' }, 0, { on: on('2027-01-20') })).who).toEqual({ kind: 'person', rule: 'named', userId: 'u-brian', standingInFor: 'u-tomas' });
    for (const suite of ['leave', 'time', null] as const) {
      expect((await whoDecidesFrom(prisma, ['finance'], { ...AMINAS_SPENDING, suite }, 0, { on: on('2027-01-20') })).who).toEqual({ kind: 'person', rule: 'finance', userId: 'u-tomas' });
    }
  });
  it('the kinds are kept as named, and all three kept as none (which reads as all)', () => {
    const people = new Set(['u-tomas', 'u-brian']);
    expect((aStandInChanged({}, { ...STAND_IN, suites: ['spend'] }, people, '2027-01-05') as any).duties.standIns).toEqual([{ ...STAND_IN, setById: null, suites: ['spend'] }]);
    expect((aStandInChanged({}, { ...STAND_IN, suites: ['leave', 'spend', 'time'] }, people, '2027-01-05') as any).duties.standIns).toEqual([{ ...STAND_IN, setById: null }]);
    expect(dutiesFrom({ standIns: [{ ...STAND_IN, suites: ['spend', 'made up'] }] }).standIns).toEqual([{ ...STAND_IN, setById: null, suites: ['spend'] }]);
  });
  it('is said with the kind she named, to the stand-in, to the person away and on Suites', () => {
    const s = { standIn: 'Brian Otieno', away: 'Tomas Okello', ...STAND_IN, suites: ['spend'] as any };
    /* Changed 30 December 2026 (every email looks right). */
    expect(theLinesOf(whatTheStandInIsTold({ ...s, setBy: null }, 'https://x.test/today'))).toEqual(['You approve for Tomas, 18 to 22 January', 'Tomas has asked you to approve spending while Tomas is away. Tomas’s requests come to you on those days only. After 22 January they go back to Tomas.', 'Open approvals (https://x.test/today)']);
    expect(theLinesOf(whatTheAwayPersonIsTold({ ...s, setBy: 'Wanjiru Mbugua' }, 'https://x.test/today'))).toEqual(['Brian approves for you, 18 to 22 January', 'Wanjiru set this up. Requests for spending go to Brian on those days only. After 22 January they come back to you.', 'Open approvals (https://x.test/today)']);
    expect(aStandInListed({ ...s, suites: ['leave', 'time'] })).toBe('Brian Otieno approves the requests for leave and hours in Tomas Okello’s place from 18 to 22 January 2027.');
  });
});

describe('what is kept, and who may keep it', () => {
  const people = new Set(['u-wanjiru', 'u-tomas', 'u-brian', 'u-amina']);
  it('keeps the days, replaces an overlapping one for the same person, lets go of those already over, and ends one on null', () => {
    const kept = dutiesFrom({ standIns: [{ ...STAND_IN, standInUserId: 'u-amina', from: '2027-01-20', until: '2027-01-25' }, { ...STAND_IN, from: '2026-11-01', until: '2026-11-03' }] });
    const r = aStandInChanged(kept, { ...STAND_IN }, people, '2027-01-05') as any;
    expect(r.duties.standIns).toEqual([{ ...STAND_IN, setById: null }]);
    expect(theStandInsOn(r.duties, '2027-01-20').get('u-tomas')?.standInUserId).toBe('u-brian');
    expect((aStandInChanged(r.duties, { forUserId: 'u-tomas', standInUserId: null }, people, '2027-01-05') as any).duties.standIns).toBeUndefined();
  });
  it('refuses, in full sentences, themselves, somebody not here and days that make no sense', () => {
    expect(aStandInChanged({}, { ...STAND_IN, standInUserId: 'u-tomas' }, new Set(['u-tomas']), '2027-01-05')).toEqual({ refused: STAND_IN_REFUSED.themselves });
    expect(aStandInChanged({}, { ...STAND_IN, standInUserId: 'u-guest' }, people, '2027-01-05')).toEqual({ refused: 'Choose somebody in this organisation.' });
    expect(aStandInChanged({}, { ...STAND_IN, until: '2027-01-10' }, people, '2027-01-05')).toEqual({ refused: 'Give the first and the last day. The last day must be on or after the first, and not already past.' });
  });

  function aService(role: string) {
    const writes: any[] = [];
    const sent: any[] = [];
    const prisma: any = {
      organizationMembership: {
        findUnique: jest.fn(async () => ({ role })),
        findMany: jest.fn(async () => [['u-wanjiru', 'Wanjiru', 'Mbugua'], ['u-tomas', 'Tomas', 'Okello'], ['u-brian', 'Brian', 'Otieno']].map(([userId, firstName, lastName]) => ({ userId, user: { firstName, lastName } }))),
      },
      organizationSuite: { findUnique: jest.fn(async () => null), upsert: jest.fn(async (a: any) => { writes.push(a); return {}; }) },
      user: { findMany: jest.fn(async () => [{ id: 'u-tomas', email: 'tomas@kodilabs.test' }, { id: 'u-brian', email: 'brian@kodilabs.test' }]) },
    };
    const mailer: any = { sendTheMessageByEmail: jest.fn(async (to: string, subject: string, mail: { html: string }) => { sent.push({ to, subject, text: theLinesOf(mail).slice(0, -1).join(' ') }); return 'sent'; }) };
    const svc = new SuitesService(prisma, mailer);
    (svc as any).keepTheChange = jest.fn(async () => undefined);
    return { svc, writes, sent };
  }

  it('an admin names Brian for Tomas: it is kept, and Brian and Tomas are each told in full sentences', async () => {
    jest.useFakeTimers().setSystemTime(new Date('2027-01-05T08:00:00Z'));
    const { svc, writes, sent } = aService('ADMIN');
    const r = await svc.setStandIn({ userId: 'u-wanjiru', organizationId: ORG }, STAND_IN);
    jest.useRealTimers();
    expect(writes[0].update.answers.standIns).toEqual([{ ...STAND_IN, setById: 'u-wanjiru' }]);
    expect(r.told.sort()).toEqual(['u-brian', 'u-tomas']);
    console.log(`BRIAN READS\n${sent[0].subject}\n${sent[0].text}\nTOMAS READS\n${sent[1].subject}\n${sent[1].text}`);
    expect(sent[0]).toEqual({ to: 'brian@kodilabs.test', subject: 'You approve for Tomas, 18 to 22 January', text: 'You approve for Tomas, 18 to 22 January Wanjiru has asked you to approve leave, spending and hours while Tomas is away. Tomas’s requests come to you on those days only. After 22 January they go back to Tomas.' });
    expect(sent[1]).toEqual({ to: 'tomas@kodilabs.test', subject: 'Brian approves for you, 18 to 22 January', text: 'Brian approves for you, 18 to 22 January Wanjiru set this up. Requests for leave, spending and hours go to Brian on those days only. After 22 January they come back to you.' });
  });

  it('a member may name one only for themselves', async () => {
    jest.useFakeTimers().setSystemTime(new Date('2027-01-05T08:00:00Z'));
    const { svc, sent } = aService('MEMBER');
    await expect(svc.setStandIn({ userId: 'u-amina', organizationId: ORG }, STAND_IN)).rejects.toThrow(STAND_IN_REFUSED.notTheirs);
    await svc.setStandIn({ userId: 'u-tomas', organizationId: ORG }, { standInUserId: 'u-brian', from: STAND_IN.from, until: STAND_IN.until });
    jest.useRealTimers();
    /* Tomas named Brian himself, so only Brian is told. */
    expect(sent.map((m) => m.to)).toEqual(['brian@kodilabs.test']);
    expect(sent[0].text).toBe('You approve for Tomas, 18 to 22 January Tomas has asked you to approve leave, spending and hours while Tomas is away. Tomas’s requests come to you on those days only. After 22 January they go back to Tomas.');
  });
});

describe('said the same way everywhere', () => {
  it('lists it on Suites, and says the days plainly', () => {
    expect(aStandInListed({ standIn: 'Brian Otieno', away: 'Tomas Okello', ...STAND_IN })).toBe('Brian Otieno approves in Tomas Okello’s place from 18 to 22 January 2027.');
    expect(theDaysSaid('2027-01-30', '2027-02-03')).toBe('from 30 January to 3 February 2027');
    expect(theDaysSaid('2026-12-28', '2027-01-03')).toBe('from 28 December 2026 to 3 January 2027');
    expect(theDaysSaid('2027-01-18', '2027-01-18')).toBe('on 18 January 2027');
    expect(theLinesOf(whatTheStandInIsTold({ away: 'Tomas Okello', ...STAND_IN, setBy: null }, '')).join(' ')).toMatch(/^You approve for Tomas[^:]*$/);
    expect(theLinesOf(whatTheAwayPersonIsTold({ standIn: 'Brian Otieno', ...STAND_IN, setBy: 'Wanjiru Mbugua' }, '')).join(' ')).toMatch(/^Brian approves for you[^:]*$/);
  });
});
