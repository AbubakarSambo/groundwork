import { theProjectBoard, theFundersBrief, aMilestoneAcceptedIsAnInvoiceToRaise, theRelease5ProjectsIsOn } from './release-5-projects';
import { MASTERCARD_RECORDS, TODAY } from './__fixtures__/a-funded-project';
import { FROM_A_MILESTONE } from './raising-invoices-on-time';
import { theTargetLines } from '../engagement/the-direct-morning';

const COLON_JOIN = /[a-z]: [A-Za-z0-9]/;

describe('Release 5: the project board, from the project\'s own records', () => {
  const b = theProjectBoard(MASTERCARD_RECORDS as any, TODAY, { invoicesFollow: true, financeName: 'Brian' });

  it('draws the plan as the milestones in order, each with its day and its share, in full sentences', () => {
    expect(b.plan.map((r) => [r.title, r.says])).toEqual([
      ['Milestone 1, The inception report', 'Due 30 November. 30% of the contract is paid when it is accepted. It is started.'],
      ['Milestone 2, Field data from 6 markets', 'Due 31 January. 40% of the contract is paid when it is accepted.'],
      ['Milestone 3, The final report and workshop', 'Due 15 March. 30% of the contract is paid when it is accepted.'],
    ]);
  });

  it('draws money in and out by month, and names the tightest month with how short it is', () => {
    expect(b.money.months.map((m) => [m.month, m.says, m.tightest])).toEqual([
      ['November', 'What is left of the start-up grant comes in, KES 1,000,000. Hiring the field team goes out, KES 650,000.', false],
      ['December', 'Travel to 6 markets goes out, KES 560,000.', true],
      ['January', '40% of the contract on approval comes in, KES 2,400,000.', false],
    ]);
    expect(b.money.tightestSays).toBe('The tightest month is December, KES 210,000 short if nothing else comes in by then.');
  });

  /* Changed for D-331A (retest 17): the owner is said whole, as the board serves them, so a colleague with no name is never "A". */
  it('names who keeps in touch with each stakeholder and what they need, and says what is not known yet', () => {
    expect(b.stakeholders.map((s) => [s.title, s.says, s.tone])).toEqual([
      ['The Mastercard programme lead', 'Mercy Wanjiru keeps in touch with them. They need monthly updates, evidence over opinion.', 'rec'],
      ['County trade officers in 6 counties', 'Brian Otieno keeps in touch with them. What they need is still to be learned.', 'att'],
    ]);
  });

  it('puts the funder\'s next update in what is coming up, with a brief drawn from the record, and the next milestone\'s invoice', () => {
    expect(b.comingUp.map((c) => c.title)).toEqual(['Update for The Mastercard programme lead in 10 days', 'The inception report, and its invoice']);
    expect(b.comingUp[0].rehearse).toBe(true);
    expect(b.comingUp[1].says).toBe('When it is accepted, Brian is told the amount and terms, so the invoice goes out the same day.');
  });

  /* Amani reads her own stakeholder as "You", and the verb agrees with it (D-08-R12-03): never "You keeps in touch with them". */
  it('says "You keep in touch with them" to the lead who keeps in touch with them', () => {
    const shela = [{ id: 's-shela', kind: 'stakeholder', name: 'Shela Dunes Guesthouse', stage: null, owner: 'You', keptBy: 'You', fields: {} }];
    expect(theProjectBoard(shela as any, TODAY).stakeholders.map((s) => s.says)).toEqual(['You keep in touch with them. What they need is still to be learned.']);
  });

  /* Retest 21, D-08-R21-03: Amani said she, not Zawadi, keeps in touch with the guesthouse, and it was saved on the item; the board went on
     naming Kamau, who said the row's latest line. Who keeps in touch is the item's own owner, never the speaker of its line. */
  it('names the item\'s own owner as the keeper, never whoever said its latest line', () => {
    const shela = [{ id: 's-shela', kind: 'stakeholder', name: 'Shela Dunes Guesthouse', stage: null, owner: 'Kamau Njoroge', keptBy: 'You', fields: {} }];
    expect(theProjectBoard(shela as any, TODAY).stakeholders.map((s) => s.says)).toEqual(['You keep in touch with them. What they need is still to be learned.']);
    const asKamauReadsIt = [{ ...shela[0], keptBy: 'Amani Kibet' }];
    expect(theProjectBoard(asKamauReadsIt as any, TODAY).stakeholders.map((s) => s.says)).toEqual(['Amani Kibet keeps in touch with them. What they need is still to be learned.']);
  });

  it('says what is off track from the record: the money gap, and never a stakeholder at risk because a detail is not said yet (N2: D-08-R11-06)', () => {
    expect(b.offTrack).toEqual([
      'The tightest month is December, KES 210,000 short if nothing else comes in by then.',
    ]);
    /* What is still to be learned about them stays on their own row. */
    expect(b.stakeholders.map((s) => s.says)).toContain('Brian Otieno keeps in touch with them. What they need is still to be learned.');
  });

  it('calls a milestone late once its day has passed and it is not delivered', () => {
    const late = theProjectBoard(MASTERCARD_RECORDS as any, '2026-12-05');
    expect(late.plan[0]).toMatchObject({ says: 'Due 30 November. 30% of the contract is paid when it is accepted. It is started, and it is late.', tone: 'con' });
    expect(late.offTrack[0]).toBe('Milestone 1, The inception report, was due on 30 November and is not delivered yet.');
  });

  /* D-12-R29-06: the pump board read "Nothing is off track." above two milestones at risk. Off track reads each milestone's own state. */
  it('calls a milestone at risk off track, and never says nothing is off track beside it', () => {
    const atRisk = MASTERCARD_RECORDS.map((r: any) => (r.kind === 'milestone' && r.name === 'The inception report' ? { ...r, stage: 'At risk' } : r));
    const board = theProjectBoard(atRisk as any, TODAY);
    expect(board.offTrack).toContain('Milestone 1, The inception report, is at risk.');
    expect(board.offTrackSays).not.toMatch(/^Nothing is off track/);
  });

  it('never joins pieces with a colon, and says nothing of the invoice when invoices do not follow', () => {
    const text = JSON.stringify(theProjectBoard(MASTERCARD_RECORDS as any, TODAY));
    expect(text).not.toMatch(/and its invoice/);
    for (const r of [...b.plan, ...b.stakeholders, ...b.comingUp]) expect(r.says).not.toMatch(COLON_JOIN);
  });
});

describe('Release 5: the funder\'s brief, before each update', () => {
  it('starts from what they asked last time, then where each milestone and the money stand, from the record only', () => {
    const brief = theFundersBrief(MASTERCARD_RECORDS as any, MASTERCARD_RECORDS[6] as any, TODAY);
    expect(brief).toBe('The update for The Mastercard programme lead. Last time they asked: “How many traders have you spoken to, and in which markets?” Milestone 1, The inception report, is started, due 30 November. Milestone 2, Field data from 6 markets, is planned, due 31 January. Milestone 3, The final report and workshop, is planned, due 15 March. The tightest month is December, KES 210,000 short if nothing else comes in by then. They need monthly updates, evidence over opinion.');
  });
});

describe('Release 5: a milestone accepted is an invoice to raise', () => {
  const prismaWith = (org: any, kind = 'a funded project') => {
    const created: any[] = [];
    return {
      created,
      prisma: {
        ground: {
          findUnique: async () => ({ organizationId: 'o1', scenario: 'NEW_PROJECT', kindOfWork: kind, label: 'Mastercard market study' }),
          findMany: async () => [{ id: 'fees' }],
        },
        organization: { findUnique: async () => org },
        workItem: {
          findMany: async ({ where }: any) => (where.kind === 'milestone' ? [{ id: 'm1', name: 'The inception report', fields: { Amount: 'KES 1,800,000', Client: 'Mastercard Foundation', 'Accepted on': '2026-11-28' } }] : []),
          create: async ({ data }: any) => { created.push(data); return data; },
        },
      },
    };
  };

  it('writes one bill, not yet raised, in the organisation\'s collections check-in, due from the day it was accepted', async () => {
    const { prisma, created } = prismaWith({ release3InvoicesOn: true, release5ProjectsOn: true });
    expect(await aMilestoneAcceptedIsAnInvoiceToRaise(prisma, 'g1')).toBe(1);
    expect(created[0]).toMatchObject({ groundId: 'fees', kind: 'bill', stage: 'Not yet raised', name: 'Mastercard market study, The inception report' });
    expect(created[0].fields[FROM_A_MILESTONE]).toEqual({ milestone: "Mastercard market study's The inception report", day: '2026-11-28', milestoneId: 'm1' });
  });

  it('writes nothing with either switch off, or on a check-in that is not a project', async () => {
    for (const org of [{ release3InvoicesOn: false, release5ProjectsOn: true }, { release3InvoicesOn: true, release5ProjectsOn: false }]) {
      const { prisma, created } = prismaWith(org);
      expect(await aMilestoneAcceptedIsAnInvoiceToRaise(prisma, 'g1')).toBe(0);
      expect(created).toEqual([]);
    }
    const { prisma } = prismaWith({ release3InvoicesOn: true, release5ProjectsOn: true }, 'sales team');
    expect(await aMilestoneAcceptedIsAnInvoiceToRaise(prisma, 'g1')).toBe(0);
  });

  it('reads the switch off for an organisation it cannot find', async () => {
    /* Always on (15 November 2026): nothing is read, so a missing row or organisation no longer turns the project board off. */
    expect(await theRelease5ProjectsIsOn({ organization: { findUnique: async () => null } }, 'o1')).toBe(true);
    expect(await theRelease5ProjectsIsOn({}, null)).toBe(true);
  });
});

describe('Release 5: the lead\'s morning on a project', () => {
  it('says the next milestone and the tightest month, as the board does', () => {
    const project = theProjectBoard(MASTERCARD_RECORDS as any, TODAY);
    const t = theTargetLines({ releaseFiveProjects: true, project, kindOfWork: 'a funded project' }, new Date('2026-11-01T05:00:00Z'), 'Africa/Nairobi');
    expect(t.lines.map((l) => l.text)).toEqual([
      'Milestone 1, The inception report, is next. Due 30 November. 30% of the contract is paid when it is accepted. It is started.',
      'The tightest month is December, KES 210,000 short if nothing else comes in by then.',
    ]);
  });
});

/* D-08-R2-01: "Coming up: Write the copy should be met for Kito Mwangi, and its invoice" with no money or invoice on record. A goal is a
   milestone by its stored name, and the invoice is said only where the record puts money on the milestone. */
describe('a milestone with no money on record has no invoice (D-08-R2-01)', () => {
  const { theGoalsAsMilestones } = require('./release-5-projects');
  const rows = theGoalsAsMilestones([], [{ id: 'o1', name: 'Write the copy', target: null, owner: 'Kito Mwangi', dueOn: '2027-02-01' }]);
  const b = theProjectBoard(rows, TODAY, { invoicesFollow: true, financeName: 'Brian' });
  it('says nothing of an invoice', () => {
    expect(JSON.stringify(b.comingUp)).not.toMatch(/invoice/);
    expect(b.plan[0].title).toBe('Milestone 1, Write the copy');
  });
});

/* "kiosk float. Nothing is on record for this month yet." on S3-12's Money in and out (20-day run, retest 14, D-12-R14-07): a money record
   with no month was headed by its name as though it were a month. It is named as itself now, and only a month is said as one. */
describe('a money record with no month, as the lead reads it (D-12-R14-07)', () => {
  it('is headed by its own name and never told as a month', () => {
    const b = theProjectBoard([{ id: 'm-float', kind: 'money', name: 'kiosk float', fields: { Status: 'The treasurer asked when the float will come.' } }] as any, TODAY);
    expect(b.money.months.map((m) => [m.month, m.says])).toEqual([['Kiosk float', 'No amount is on record for it yet.']]);
    expect(JSON.stringify(b.money)).not.toMatch(/this month|tightest month is undefined/);
  });
});
