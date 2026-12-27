import { theProjectBoard, theFundersBrief, eachMilestoneHasItsInvoice, theRelease5ProjectsIsOn } from './release-5-projects';
import { MASTERCARD_RECORDS, TODAY } from './__fixtures__/a-funded-project';
import { fileTheBillsSaid } from './the-collections-record';
import { theInvoicesLateToRaiseFor, whatThisPersonShouldRaise } from './raising-invoices-on-time';
import { theMovedPaymentsToTell, thePaymentsExpected, thePaymentsThatMoved } from './when-a-milestone-is-paid';
import { buildTheCollectionsBoard } from './the-collections-board';
import { theBillsOnRecord } from './the-collections-board.service';
import { theTargetLines, theCollectionsDirectMorning } from '../engagement/the-direct-morning';

const COLON_JOIN = /[a-z]: [A-Za-z0-9]/;

describe('Release 5: the project board, from the project\'s own records', () => {
  const b = theProjectBoard(MASTERCARD_RECORDS as any, TODAY, { invoicesFollow: true, financeName: 'Brian' });

  it('draws the plan as the milestones in order, each with its day and its share, in full sentences', () => {
    expect(b.plan.map((r) => [r.title, r.says])).toEqual([
      ['Milestone 1, The inception report', 'Due 30 November. 30% of the contract is paid when it is done. It is started.'],
      ['Milestone 2, Field data from 6 markets', 'Due 31 January. 40% of the contract is paid when it is done.'],
      ['Milestone 3, The final report and workshop', 'Due 15 March. 30% of the contract is paid when it is done.'],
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
    expect(b.comingUp[1].says).toBe('When it is done, Brian is told that its invoice is ready to go out.');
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
    expect(late.plan[0]).toMatchObject({ says: 'Due 30 November. 30% of the contract is paid when it is done. It is started, and it is late.', tone: 'con' });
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

/**
 * THE MONEY FOLLOWS THE PROJECT, AS EACH READER READS IT. Every milestone the contract pays for has its invoice, waiting for it: done, the
 * invoice is ready and whoever runs the invoices is told; late, the month its payment is expected in moves, and whoever brought the work in
 * is told. Changed on 26 December 2026 (an invoice used to be made only once a milestone was accepted, and nothing said when it is paid).
 */
describe('Release 5: a project\'s milestones decide its invoices and when each is paid', () => {
  const milestone = (id: string, name: string, due: string, amount: string | null, more: any = {}) => ({
    id, groundId: 'g1', kind: 'milestone', name, stage: null, dueAt: new Date(`${due}T00:00:00Z`), updatedAt: new Date('2026-11-01T09:00:00Z'), ...more,
    fields: { ...(amount ? { Amount: amount, Client: 'Mastercard Foundation' } : {}), _contract: { planned: due }, ...(more.fields ?? {}) },
  });
  const aStore = (org: any = { release3InvoicesOn: true, release5ProjectsOn: true }, kind = 'a funded project', milestones: any[] = [
    milestone('m1', 'The inception report', '2026-11-30', 'KES 1,800,000'),
    milestone('m2', 'The field data', '2027-01-31', 'KES 2,400,000'),
    milestone('m3', 'The final report', '2027-03-15', 'KES 1,800,000'),
  ]) => {
    const grounds = [
      { id: 'g1', organizationId: 'o1', scenario: 'NEW_PROJECT', kindOfWork: kind, label: 'Mastercard market study', initiatorId: 'u-mercy', createdByUserId: 'u-wanjiku', closedAt: null },
      { id: 'fees', organizationId: 'o1', scenario: 'COLLECTIONS', kindOfWork: null, label: 'Invoices', initiatorId: 'u-brian', createdByUserId: null, closedAt: null },
    ];
    const items: any[] = [...milestones];
    const fits = (row: any, where: any = {}): boolean => Object.entries(where).every(([k, v]: any) =>
      k === 'OR' ? v.some((w: any) => fits(row, w)) : k === 'ground' ? fits(grounds.find((g) => g.id === row.groundId), v)
        : v && typeof v === 'object' && 'in' in v ? v.in.includes(row[k]) : (row[k] ?? null) === v);
    const prisma: any = {
      organization: { findUnique: async () => org },
      ground: { findUnique: async ({ where }: any) => grounds.find((g) => g.id === where.id) ?? null, findMany: async ({ where }: any) => grounds.filter((g) => fits(g, where)) },
      groundParticipant: { findMany: async () => [{ id: 'p-brian', userId: 'u-brian', roleAsDescribed: 'Finance', user: { firstName: 'Brian' } }] },
      workItem: {
        findMany: async ({ where }: any) => items.filter((i) => fits(i, where)).map((i) => ({ ...i, ground: { label: grounds.find((g) => g.id === i.groundId)!.label } })),
        create: async ({ data }: any) => { const row = { id: `b${items.length}`, createdAt: new Date('2026-11-01'), ownerParticipantId: null, dueAt: null, ...data }; items.push(row); return row; },
      },
    };
    const board = async (now: string) => buildTheCollectionsBoard({
      type: 'invoices or fee notes', billWord: 'invoice', rows: await theBillsOnRecord(prisma, 'fees', new Date(now)), people: [{ id: 'p-brian', firstName: 'Brian', isTheLead: true }],
      lastCheckIn: {}, now: new Date(now), zone: 'Africa/Nairobi', reader: { runsIt: true, participantId: 'p-brian' }, stallRuleSet: false, raising: { raiser: 'You', pattern: null },
    });
    return { prisma, items, board, m: (id: string) => items.find((i) => i.id === id)! };
  };
  const done = (m: any, on: string) => Object.assign(m, { stage: 'Delivered', fields: { ...m.fields, _stages: [{ stage: 'Delivered', on: `${on}T09:00:00.000Z`, by: 'check-in' }] } });

  it('puts every invoice on the invoices board at once, each with the month it is expected, and none asks for anything yet', async () => {
    const { prisma, board } = aStore();
    expect(await eachMilestoneHasItsInvoice(prisma, 'g1')).toBe(3);
    expect(await eachMilestoneHasItsInvoice(prisma, 'g1')).toBe(0);
    const b = await board('2026-11-02T06:00:00Z');
    expect(b.every.rows.map((r) => [r.who, r.amount, r.fallsDue, r.next])).toEqual([
      ['Mastercard Foundation', 'KES 1,800,000', 'Expected in November 2026, when the inception report for Mastercard market study is done', "None of the project's 3 milestones is done yet."],
      ['Mastercard Foundation', 'KES 2,400,000', 'Expected in January 2027, when the field data for Mastercard market study is done', "None of the project's 3 milestones is done yet."],
      ['Mastercard Foundation', 'KES 1,800,000', 'Expected in March 2027, when the final report for Mastercard market study is done', "None of the project's 3 milestones is done yet."],
    ]);
    expect(b.needsYou.rows).toEqual([]);
    expect(b.stand.groups.find((g) => g.group === 'on-event')).toMatchObject({ count: 3, says: 'It falls due when something happens, which has not happened yet.' });
  });

  it('a milestone done makes its invoice ready, and whoever runs the invoices reads it in the same words until it is late', async () => {
    const { prisma, m, board } = aStore();
    await eachMilestoneHasItsInvoice(prisma, 'g1');
    done(m('m1'), '2026-11-27');
    const ready = "The inception report for Mastercard market study is done. The invoice to Mastercard Foundation for KES 1,800,000 is ready to go out. 1 of the project's 3 milestones is done.";
    for (const day of ['2026-11-27', '2026-11-28', '2026-12-02']) expect((await theInvoicesLateToRaiseFor(prisma, 'o1', ['fees'], new Date(`${day}T12:00:00Z`))).map((l) => l.text)).toEqual([ready]);
    expect((await theInvoicesLateToRaiseFor(prisma, 'o1', ['fees'], new Date('2026-12-04T12:00:00Z')))[0].text)
      .toBe('Mastercard Foundation’s invoice for KES 1,800,000 is 7 days late to raise. It was due to go out on Friday 27 November, when the inception report for Mastercard market study was done.');
    expect((await board('2026-11-28T06:00:00Z')).needsYou.rows).toEqual([{
      title: 'The inception report for Mastercard market study is done', says: "The invoice to Mastercard Foundation for KES 1,800,000 is ready to go out. 1 of the project's 3 milestones is done. You raise it.",
    }]);
    /* The milestone put back is not done, so its invoice is not ready: the day is the project's, never kept on the bill. */
    Object.assign(m('m1'), { stage: 'Started' });
    expect(await theInvoicesLateToRaiseFor(prisma, 'o1', ['fees'], new Date('2026-11-28T12:00:00Z'))).toEqual([]);
  });

  it('a late milestone moves the month its payment is expected in, on every surface, and only whoever brought the work in is told', async () => {
    const { prisma, m, board } = aStore();
    await eachMilestoneHasItsInvoice(prisma, 'g1');
    const late = new Date('2027-02-03T06:00:00Z');
    done(m('m1'), '2026-11-27');
    const says = 'The field data for Mastercard market study was due on 31 January and is not done yet, so its payment of KES 2,400,000 is expected in February 2027 instead of January 2027.';
    expect((await theMovedPaymentsToTell(prisma, { organizationId: 'o1', userId: 'u-wanjiku' }, late)).map((x) => x.text)).toEqual([says]);
    for (const userId of ['u-mercy', 'u-brian']) expect(await theMovedPaymentsToTell(prisma, { organizationId: 'o1', userId }, late)).toEqual([]);
    expect((await board(late.toISOString())).every.rows.map((r) => r.fallsDue)).toContain('Expected in February 2027 instead of January 2027, when the field data for Mastercard market study is done');
    const moved = new Map((await thePaymentsThatMoved(prisma, ['g1'], late)).map((x) => [x.milestoneId, x.inShort]));
    const plan = theProjectBoard([{ id: 'm2', kind: 'milestone', name: 'The field data', stage: null, due: '2027-01-31', fields: { Share: '40%' } }], '2027-02-03', { movedPayments: moved }).plan;
    expect(plan[0].says).toBe('Due 31 January. 40% of the contract is paid when it is done. It is late. Its payment is now expected in February 2027 instead of January 2027.');
    /* Its day moved by the lead says so, and the days the contract gives the client to pay count. */
    Object.assign(m('m2'), { dueAt: new Date('2027-02-20T00:00:00Z'), fields: { ...m('m2').fields, _contract: { planned: '2027-01-31', paymentDays: 10 } } });
    expect((await thePaymentsThatMoved(prisma, ['g1'], late))[0]?.text).toBe('The field data for Mastercard market study is now due on 20 February, so its payment of KES 2,400,000 is expected in March 2027 instead of February 2027.');
  });

  it('gives every payment expected its month once: by the milestone, by the bill once it is sent, and none once it is paid', async () => {
    const { prisma, items, m } = aStore();
    const read = async (now: string) => (await thePaymentsExpected(prisma, 'o1', new Date(now))).map((x) => [x.what, x.expectedMonth, x.amount?.value]);
    const before = await read('2026-11-02T06:00:00Z');
    expect(before).toEqual([['The inception report', '2026-11', 1_800_000], ['The field data', '2027-01', 2_400_000], ['The final report', '2027-03', 1_800_000]]);
    await eachMilestoneHasItsInvoice(prisma, 'g1');
    expect(await read('2026-11-02T06:00:00Z')).toEqual(before);
    done(m('m1'), '2026-11-27');
    const bill = items.find((i) => i.kind === 'bill');
    Object.assign(bill, { stage: 'Invoiced', fields: { ...bill.fields, 'Promised by': '2026-12-20' } });
    expect((await read('2026-12-01T06:00:00Z'))[0]).toEqual(['The inception report', '2026-12', 1_800_000]);
    bill.stage = 'Paid';
    expect((await read('2026-12-21T06:00:00Z')).map((x) => x[0])).toEqual(['The field data', 'The final report']);
  });

  /* The Busara run, B4.2 and B4.4, 9 November 2027: "I have sent Mavuno Demo Trust invoice MDT-001 for the design report, 36,000 dollars, today." went on
     the final report's row in shillings, and she was asked when it fell due and told that nobody followed it up. */
  it('an invoice she says she sent is the waiting one for that milestone: its number, its currency, the day it falls due, and later paid, all on one row', async () => {
    const usd = (id: string, name: string, due: string, amount: string) => milestone(id, name, due, amount, { fields: { Client: 'Mavuno Demo Trust', _contract: { planned: due, paymentDays: 14 } } });
    const { prisma, items, m, board } = aStore(undefined, undefined, [usd('m1', 'The design report', '2027-11-05', 'USD 36,000'), usd('m2', 'The field data', '2028-01-31', 'USD 45,000'), usd('m3', 'The final report', '2028-03-15', 'USD 45,000')]);
    /* Written with the final report first, so its place in the list can never be what picks it. */
    await eachMilestoneHasItsInvoice(prisma, 'g1');
    const bills = () => items.filter((i) => i.kind === 'bill');
    const billOf = (id: string) => bills().find((b) => b.fields._fromAMilestone.milestoneId === id)!;
    const last = billOf('m3');
    items.splice(items.indexOf(last), 1);
    items.unshift(last);
    done(m('m1'), '2027-11-08');
    const lines: any[] = [];
    Object.assign(prisma, {
      recordEntry: { findMany: async ({ where }: any) => lines.filter((l) => !where?.checkInId || l.checkInId === where.checkInId) },
      groundParticipant: { findMany: async () => [{ id: 'p-faraja', partyType: 'INITIATOR', managingOnly: false, userId: 'u-brian', user: { firstName: 'Faraja' } }] },
    });
    prisma.workItem.update = async ({ where, data }: any) => Object.assign(items.find((i) => i.id === where.id), data);
    const says = async (checkInId: string, day: string, text: string, record: any) => {
      lines.push({ id: `l-${checkInId}`, checkInId, participantId: 'p-faraja', type: 'PROGRESS', text, createdAt: new Date(`${day}T09:00:00Z`) });
      const extract = jest.fn(async () => ({ records: [{ lineId: `l-${checkInId}`, kind: 'bill', ...record }] }));
      await fileTheBillsSaid({ prisma, anthropic: { extract } as any }, { groundId: 'fees', checkInId }, {});
      return (extract.mock.calls[0] as any)[1][0].content as string;
    };

    /* Before it goes out, her check-in knows how long the client has, so the day is said and never asked. */
    const { block } = await whatThisPersonShouldRaise(prisma, { groundId: 'fees', participantId: 'p-faraja' }, new Date('2027-11-09T06:00:00Z'));
    expect(block).toContain('It is for USD 36,000.');
    expect(block).toContain('The client has 14 days to pay, so if it goes out today it falls due on Tuesday 23 November.');
    expect(block).toContain('never ask when it falls due');

    const told = await says('c1', '2027-11-09', 'I have sent Mavuno Demo Trust invoice MDT-001 for the design report, 36,000 dollars, today.', {
      name: 'MDT-001', stage: 'Invoiced', sameAs: billOf('m1').id,
      details: [{ label: 'Client', value: 'Mavuno Demo Trust' }, { label: 'Number', value: 'MDT-001' }, { label: 'Matter', value: 'the design report' }, { label: 'Amount', value: '36,000 dollars' }],
    });
    expect(told).toContain(`[${billOf('m1').id}] Mavuno Demo Trust, for the design report for Mastercard market study, which is done, USD 36,000, Not yet raised`);
    expect(bills()).toHaveLength(3);
    expect([billOf('m1').stage, billOf('m1').fields.Number, billOf('m1').fields['Falls due']]).toEqual(['Invoiced', 'MDT-001', '2027-11-23']);
    expect([billOf('m2').stage, billOf('m3').stage]).toEqual(['Not yet raised', 'Not yet raised']);

    const b = await board('2027-11-09T10:00:00Z');
    expect(b.every.rows.find((r) => r.number)).toMatchObject({ who: 'Mavuno Demo Trust', number: 'MDT-001', amount: 'USD 36,000', fallsDue: '23 November', payment: { says: 'Not paid' } });
    expect(JSON.stringify(b)).not.toMatch(/KES|ready to go out|Nobody has said when/);

    /* Her morning, read from the same rows. */
    const morning = async (now: string) => theCollectionsDirectMorning({
      groundId: 'fees', label: 'Invoices', billWord: 'invoice', loans: false, bills: await theBillsOnRecord(prisma, 'fees', new Date(now)), served: { ...(await board(now)), raisingInvoices: true },
      people: [{ id: 'p-faraja', name: 'Faraja' }], hers: new Set(['p-faraja']), account: { waits: [], promises: [], entries: [] } as any, lastCheckIn: {}, firstOpened: {}, workingDays: null, now: new Date(now), zone: 'Africa/Nairobi',
    } as any);
    const sent = await morning('2027-11-10T06:00:00Z');
    expect(sent.parts.find((p) => p.key === 'target')!.lines[0].text).toBe('USD 36,000 is owed on 1 invoice. Nothing is paid with proof yet.');
    expect(sent.parts.find((p) => p.key === 'closing')!.lines[0].text).toBe('Mavuno Demo Trust owes USD 36,000 on MDT-001, and you follow it up.');

    /* Later, "MDT-001, paid" closes the same row. */
    await says('c2', '2027-11-22', 'MDT-001, paid.', { name: 'MDT-001', stage: 'Paid', details: [{ label: 'Paid', value: '36,000' }] });
    expect(bills()).toHaveLength(3);
    expect([billOf('m1').stage, billOf('m1').fields.Paid, billOf('m1').fields.Amount]).toEqual(['Paid', 'USD 36,000', '36,000 dollars']);
  });

  it('a morning with no invoice sent says nothing is owed by saying nothing about it', async () => {
    const { prisma, board } = aStore();
    await eachMilestoneHasItsInvoice(prisma, 'g1');
    const now = '2026-11-02T06:00:00Z';
    const t = theCollectionsDirectMorning({
      groundId: 'fees', label: 'Invoices', billWord: 'invoice', loans: false, bills: await theBillsOnRecord(prisma, 'fees', new Date(now)), served: { ...(await board(now)), raisingInvoices: true },
      people: [], hers: new Set(['p-brian']), account: { waits: [], promises: [], entries: [] } as any, lastCheckIn: {}, firstOpened: {}, workingDays: null, now: new Date(now), zone: 'Africa/Nairobi',
    } as any);
    expect(t.parts.flatMap((p) => p.lines).filter((l) => !l.boardOnly).map((l) => l.text).join(' ')).not.toMatch(/KES|owed|paid/);
    expect(t.subjectAfterTheName).toBe('nothing needs you today');
  });

  it('writes nothing with either switch off, on a check-in that is not a project, or for a milestone with no money that is not accepted', async () => {
    for (const org of [{ release3InvoicesOn: false, release5ProjectsOn: true }, { release3InvoicesOn: true, release5ProjectsOn: false }]) expect(await eachMilestoneHasItsInvoice(aStore(org).prisma, 'g1')).toBe(0);
    expect(await eachMilestoneHasItsInvoice(aStore(undefined, 'sales team').prisma, 'g1')).toBe(0);
    const noMoney = aStore(undefined, undefined, [milestone('m1', 'The tanks fixed', '2026-11-30', null, { stage: 'Delivered' }), milestone('m2', 'The handover', '2026-11-30', null, { stage: 'Accepted' })]);
    expect(await eachMilestoneHasItsInvoice(noMoney.prisma, 'g1')).toBe(1);
    expect(noMoney.items.filter((i) => i.kind === 'bill').map((i) => i.name)).toEqual(['Mastercard market study, The handover']);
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
      'Milestone 1, The inception report, is next. Due 30 November. 30% of the contract is paid when it is done. It is started.',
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
