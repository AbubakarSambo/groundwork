import { LeaveBoardService } from './the-leave-board.service';
import { sayBackLeave } from './leave-said-in-chat';
import { whoIsAwaySaid } from '../assistant/your-own-requests-asked-about';
import { thePeriodAskedAbout, theClashesSaid } from '../assistant/the-period-asked-about';

/**
 * A TEAM SET UNDER PEOPLE IS THE TEAM FOR LEAVE (D-13-R2-02, D-13-03, 20-day run). Clare leads "S13 Field operations", set under
 * People. Brian and Daniel are in it, set under People too, and none of them has a staff directory entry. Clare asked who in her
 * team is off in February and was told "Nobody", while Brian and Daniel were approved on clashing days, because every leave reader
 * read only the staff directory's department. Each reader now reads the team as People gives it.
 */
const ORG = 'org-mwangaza';
const TODAY = new Date('2026-01-20T09:00:00Z');
const d = (s: string) => new Date(`${s}T00:00:00.000Z`);
const TEAM = 'S13 Field operations';

const members: Record<string, { role: string; first: string; last: string; team: string | null; reportsToUserId: string | null }> = {
  'u-amani': { role: 'ADMIN', first: 'Amani', last: 'Odhiambo', team: null, reportsToUserId: null },
  'u-clare': { role: 'LEAD', first: 'Clare', last: 'Wanjiru', team: TEAM, reportsToUserId: null },
  'u-brian': { role: 'MEMBER', first: 'Brian', last: 'Otieno', team: TEAM, reportsToUserId: 'u-clare' },
  'u-daniel': { role: 'MEMBER', first: 'Daniel', last: 'Kiprop', team: TEAM, reportsToUserId: 'u-clare' },
  'u-gloria': { role: 'MEMBER', first: 'Gloria', last: 'Atieno', team: 'S14 Donor programme', reportsToUserId: null },
};

function matches(row: any, where: any): boolean {
  return Object.entries(where ?? {}).every(([k, v]: [string, any]) => {
    if (v === undefined) return true;
    if (v && typeof v === 'object' && !(v instanceof Date)) {
      if ('in' in v) return v.in.includes(row[k]);
      if ('not' in v) return row[k] !== v.not;
      return (v.lte === undefined || row[k] <= v.lte) && (v.gte === undefined || row[k] >= v.gte);
    }
    return row[k] === v;
  });
}

function theOrganisation() {
  let n = 0;
  const rows: any[] = [];
  const add = (userId: string, startsOn: string, endsOn: string, status = 'approved') => {
    rows.push({ id: `r-${++n}`, organizationId: ORG, userId, startsOn: d(startsOn), endsOn: d(endsOn), status, kind: 'annual', standInUserId: null, decidedById: null, approvedByIds: [], step: 0, escalatedTo: 0, askedAt: TODAY });
    return rows[rows.length - 1];
  };
  const prisma: any = {
    organizationSuite: {
      findUnique: jest.fn(async ({ where }: any) => (where.organizationId_suite.suite === 'leave' ? { isOn: true, answers: { days: 21, approver: 'Their manager' } } : null)),
      findMany: jest.fn(async () => []),
    },
    organizationMembership: {
      findUnique: jest.fn(async ({ where }: any) => {
        const m = members[where.userId_organizationId.userId];
        return m ? { role: m.role, team: m.team, reportsToUserId: m.reportsToUserId, createdAt: d('2025-01-06') } : null;
      }),
      findMany: jest.fn(async () => Object.entries(members).map(([userId, m]) => ({ userId, role: m.role, team: m.team, reportsToUserId: m.reportsToUserId, user: { firstName: m.first, lastName: m.last } }))),
      count: jest.fn(async ({ where }: any) => Object.values(members).filter((m) => m.reportsToUserId === where.reportsToUserId).length),
    },
    /* Nobody here has a staff directory entry: they were all added under People. */
    person: { findFirst: jest.fn(async () => null), findMany: jest.fn(async () => []), count: jest.fn(async () => 0) },
    user: {
      findMany: jest.fn(async ({ where }: any) => (where.id?.in ?? []).filter((id: string) => members[id]).map((id: string) => ({ id, firstName: members[id].first, lastName: members[id].last, email: null }))),
      findUnique: jest.fn(async ({ where }: any) => (members[where.id] ? { firstName: members[where.id].first } : null)),
    },
    leaveRequest: {
      findMany: jest.fn(async ({ where }: any) => rows.filter((r) => matches(r, where))),
      findUnique: jest.fn(async ({ where }: any) => rows.find((r) => r.id === where.id) ?? null),
    },
    suiteEvent: { findMany: jest.fn(async () => []), create: jest.fn(async ({ data }: any) => data) },
  };
  return { prisma, leave: new LeaveBoardService(prisma), add };
}

describe('a team set under People is the team every leave reader uses (D-13-R2-02)', () => {
  it('Clare, who leads the team, reads Brian and Daniel off in February, and their clash', async () => {
    const { leave, add } = theOrganisation();
    add('u-brian', '2026-02-08', '2026-02-12');
    add('u-brian', '2026-02-15', '2026-02-24');
    add('u-daniel', '2026-02-16', '2026-02-17');
    add('u-gloria', '2026-02-16', '2026-02-16');
    const question = 'Who from my team is off at any point in February, and do any of them clash?';
    const window = thePeriodAskedAbout(question, TODAY);
    const board = await leave.board({ userId: 'u-clare', organizationId: ORG }, TODAY, window);
    const rows = board.off.map((o) => ({ name: o.name, startsOn: o.startsOn, endsOn: o.endsOn }));
    const says = [whoIsAwaySaid(rows, window, 'your team'), theClashesSaid(rows)].filter(Boolean).join(' ');
    expect(says).not.toMatch(/Nobody/);
    expect(says).toContain('Brian Otieno is off from');
    expect(says).toContain('Daniel Kiprop is off from');
    expect(says).not.toContain('Gloria');
    expect(theClashesSaid(rows)).toMatch(/Brian/);
    expect(theClashesSaid(rows)).toMatch(/Daniel/);
    // What Clare reads, kept in the report.
    // eslint-disable-next-line no-console
    console.log(says);
  });

  it('the board shows only the next two weeks when no days are asked about', async () => {
    const { leave, add } = theOrganisation();
    add('u-brian', '2026-02-08', '2026-02-12');
    const board = await leave.board({ userId: 'u-clare', organizationId: ORG }, TODAY);
    expect(board.off).toEqual([]);
  });

  it('Clare approving Daniel reads that Brian is off then too, with the team named', async () => {
    const { leave, add } = theOrganisation();
    add('u-brian', '2026-03-01', '2026-03-03');
    const daniel = add('u-daniel', '2026-03-02', '2026-03-03', 'waiting');
    const board = await leave.board({ userId: 'u-clare', organizationId: ORG }, TODAY);
    const w = board.waiting.find((x) => x.id === daniel.id)!;
    expect(w).toBeTruthy();
    expect(w.team).toBe(TEAM);
    expect(w.alsoOff).toEqual(['Brian']);
    expect(w.clash?.says).toContain('Brian');
    // eslint-disable-next-line no-console
    console.log(w.clash?.says);
  });

  it('Brian, a member, reads Daniel off when he asks who in his team is off', async () => {
    const { leave, add } = theOrganisation();
    add('u-daniel', '2026-02-16', '2026-02-17');
    add('u-gloria', '2026-02-16', '2026-02-16');
    const team = await leave.teammatesOff({ userId: 'u-brian', organizationId: ORG });
    expect(team?.map((t) => t.name)).toEqual(['Daniel']);
  });

  it('Daniel asking for 10 February is told Brian has asked for that week too (D-13-03)', async () => {
    const { prisma, leave, add } = theOrganisation();
    add('u-brian', '2026-02-08', '2026-02-12', 'waiting');
    const said = await sayBackLeave(prisma, leave as any, { userId: 'u-daniel', organizationId: ORG }, { startsOn: '2026-02-10', endsOn: '2026-02-10' }, TODAY);
    expect(said.say).toMatch(/Brian/);
    // eslint-disable-next-line no-console
    console.log(said.say);
  });
});
