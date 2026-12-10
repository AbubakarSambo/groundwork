import { whatNeedsYouSaidOnce, theShareOf, type TheOutstanding } from './what-needs-you-said-once';
import { whatTheBoardAsksOfTheLead } from './what-the-board-asks-of-the-lead';
import { whatTheLeadIsToldOnToday } from '../engagement/what-the-lead-is-told-on-today';
import { whatTheLeadsWeeklyReportSays } from '../engagement/the-leads-own-weekly-report';
import { forTheLeadToDo, whereItComesFrom } from '../reports/the-weekly-report';

/**
 * BARAKA'S TODAY ON FRIDAY 27 NOVEMBER, MSINGI ROUND 8 (R8-12, U-H).
 *
 * That morning (n84) led with the StockPro licence: it renews on Tuesday 1 December at KES 1,180,000 unless Baraka asks Sokoware in
 * writing by Monday 30 November. His stock board's risks said the same. Today did not: it said the report's line about the same Mombasa
 * cutover, "Mombasa cutover on 4 Dec still waits on Owen's Ledgerline team.", and the licence was gone. On the spend side the forklift risk
 * (the remainder is overstated by KES 38,750) was gone the same way, behind the report's older line that called the remainder "understated".
 * Only a risk due that very day was put first; a risk due on Monday came after the report's line about the same item and was the one
 * folded away. Played here from the boards and the morning's risk store as round 8 served them (web/boards/today-web-1280.txt,
 * board-1-web-1280.txt, board-2-web-1280.txt), read as the text Baraka sees.
 */
const STOCK = 'g-ledgerline';
const SPEND = 'g-spend';

const LICENCE = "The Mombasa cutover is waiting for the Ledgerline team on Friday 4 December while StockPro keeps running there, and Sokoware's email says the StockPro licence will renew for twelve months on Tuesday 1 December at KES 1,180,000. You can take Sokoware's offer of a one-off 30-day extension at KES 155,000 instead if you ask in writing by Monday 30 November. The latest useful day to act is Monday 30 November. It is yours to act on.";
const FORKLIFT = 'The week 2 depot spend sheet reports KES 300,600 instead of KES 339,350 because its total leaves out the Mombasa forklift hire of KES 38,750, and that undercount carries into the week 4 sheet on your KES 1,600,000 November budget. Unless the sheets are corrected by Monday 30 November, you will close the month reading KES 431,250 left when only KES 392,500 remains. The latest useful day to act is Monday 30 November. Fatuma is the one to act on it.';
const COMPRESSOR = 'The Nakuru depot spend for the compressor is KES 84,000 on the week 3 depot spend sheet, and nothing is filed to support it. The receipt or note explaining this unusual spend was due on Friday 20 November, leaving you without backup for the charge. The latest useful day to act was Friday 20 November, so it needs acting on now. Your own rule is that each Friday the weekly depot spend includes the receipts or notes behind anything unusual. Fatuma is the one to act on it.';

/* The report's lines still open, as the boards serve them: each about its item, by the same ref a risk on that item carries. */
const STOCK_BOARD = {
  decisions: [
    { source: 'still open', ref: 'risk-item-mombasa', question: "Mombasa cutover on 4 Dec still waits on Owen's Ledgerline team.", why: 'For Tobi Adeyemi and Lerato Nkosi to complete Mombasa cutover on 4 Dec.' },
    { source: 'still open', ref: 'risk-item-inspection', question: "Nakuru's 24th County health inspection has no reported result.", why: 'For Kito Dube to report the 24th inspection result.' },
  ],
};
const SPEND_BOARD = {
  decisions: [
    { source: 'still open', ref: 'risk-item-week-2', question: 'The Week 2 depot spend sheet omitted one listed expense row from its weekly sum formula, leaving the carried-forward November spend and the remainder of the KES 1,600,000 November budget understated on the Week 3 sheet.', why: 'The next step is for Fatuma Bello to fix the Week 2 sheet sum formula and send corrected November totals against the KES 1,600,000 budget by Friday.' },
  ],
};

/* The morning's risks, from the one store, as the lead's summary serves them to Today (the-leads-daily-nudge: every risk, in the store's order). */
const MORNING: TheOutstanding = {
  needsYou: [COMPRESSOR, LICENCE, FORKLIFT],
  overdueOnYourTeam: [],
  risks: [],
  about: {
    needsYou: [
      /* Due on 20 November, so already past: the only kind Today used to put first. */
      { kind: 'risk', ids: ['item-compressor'], groundId: SPEND },
      /* Due on Monday 30 November: the kind Today used to put after the report's line about the same item. */
      { kind: 'risk', ids: ['item-mombasa', 'w-ledgerline-team'], groundId: STOCK },
      { kind: 'risk', ids: ['item-week-2'], groundId: SPEND },
    ],
    overdueOnYourTeam: [],
    risks: [],
  },
};

function barakasToday() {
  const boards = [
    ...whatTheBoardAsksOfTheLead(STOCK_BOARD, { id: STOCK, organizationId: 'o-msingi', label: 'Ledgerline stock system move' }),
    ...whatTheBoardAsksOfTheLead(SPEND_BOARD, { id: SPEND, organizationId: 'o-msingi', label: "Depots' spend" }),
  ];
  return whatNeedsYouSaidOnce({ organizationId: 'o-msingi', first: [], needs: boards, outstanding: MORNING, forTheLead: null });
}
const read = (n: { title: string; detail: string | null }) => [n.title, n.detail].filter(Boolean).join(' ');

describe('Baraka’s Today on 27 November says what his morning says needs him (R8-12)', () => {
  it('reads, in full, as Baraka now reads it: every risk first, as the morning said them, then what else the boards ask', () => {
    expect(barakasToday().map(read)).toEqual([
      COMPRESSOR,
      LICENCE,
      FORKLIFT,
      "Nakuru's 24th County health inspection has no reported result. For Kito Dube to report the 24th inspection result.",
    ]);
  });

  it('says the StockPro licence decision due on 30 November, which led the morning, and says the Mombasa cutover once, in the risk’s words', () => {
    const today = barakasToday();
    expect(today.filter((n) => /Mombasa cutover/.test(read(n))).map(read)).toEqual([LICENCE]);
    expect(theShareOf(today, STOCK).map((n) => n.title)[0]).toBe(LICENCE);
  });

  it('says the forklift once, as the risk says it, so the remainder is never called understated beside it (U-H)', () => {
    const today = barakasToday();
    expect(JSON.stringify(today)).not.toMatch(/understated/);
    expect(today.filter((n) => /[Ww]eek 2/.test(read(n))).map(read)).toEqual([FORKLIFT]);
  });

  it('keeps one count: the side menu’s number is the length of this list', () => {
    expect(barakasToday()).toHaveLength(4);
  });
});

/**
 * TODAY ASKS ONCE FOR AN OWNER FOR THE REMAINING DEPOT (R8-12, the second half). On 27 November Baraka's Today said it twice: the board's
 * row from the report's "Still open" line as it stood that day ("One depot has no owner, and move proof is missing for Nairobi, Nakuru,
 * Kisumu, and Mombasa."), and, last, "What I would do this week" from the stored weekly report's older copy of the same line ("For you to
 * assign the unowned depot, and for cutover proof to be collected."). The line is about no work item, so the two carried no record to be
 * matched by. Played from today-web-1280.txt: the board as it served the line, and the weekly report as the service serves its things to
 * do (forTheLeadToDo over whereItComesFrom, as the-weekly-report.service keeps them).
 */
describe('Baraka’s Today on 27 November asks once for an owner for the remaining depot (R8-12)', () => {
  const NOW = new Date('2026-11-27T15:45:00+03:00');
  const OWNER_BOARD = {
    decisions: [
      { source: 'still open', question: 'One depot has no owner, and move proof is missing for Nairobi, Nakuru, Kisumu, and Mombasa.', why: 'For you to assign the remaining depot and collect proof before 4 Dec.' },
    ],
  };
  /* The weekly report kept on Monday 23 November: its copy of the still-open line, and one thing from the plan, which is no board row. */
  const WEEK = {
    weekStart: '2026-11-23',
    whatChanged: { moved: [] },
    forNextWeek: [
      forTheLeadToDo({ do: 'For you to assign the unowned depot, and for cutover proof to be collected.', why: 'One depot has no owner and no cutover proof is on file.', from: whereItComesFrom('still-open-1') }),
      forTheLeadToDo({ do: 'Decide who signs off the Kisumu count sheets.', why: 'Lerato Nkosi asked on Monday.', from: whereItComesFrom('plan-1') }),
    ],
  };
  const prisma = {
    ground: { findMany: jest.fn(async () => [{ id: STOCK, label: 'Ledgerline stock system move', createdAt: new Date('2026-10-01'), chasingStopped: true, participants: [] }]) },
    user: { findUnique: jest.fn(async () => ({ firstName: 'Baraka' })) },
  };

  async function barakasTodayWithHisWeek() {
    const forTheLead = await whatTheLeadIsToldOnToday(prisma, { userId: 'u-baraka', organizationId: 'o-msingi' }, { weeklyReport: async () => WEEK }, NOW);
    const boards = whatTheBoardAsksOfTheLead(OWNER_BOARD, { id: STOCK, organizationId: 'o-msingi', label: 'Ledgerline stock system move' });
    return whatNeedsYouSaidOnce({ organizationId: 'o-msingi', first: [], needs: boards, outstanding: null, forTheLead });
  }

  it('reads, in full, as Baraka now reads it: the depot owner once, from the board, and the week’s other thing', async () => {
    expect((await barakasTodayWithHisWeek()).map(read)).toEqual([
      'One depot has no owner, and move proof is missing for Nairobi, Nakuru, Kisumu, and Mombasa. For you to assign the remaining depot and collect proof before 4 Dec.',
      'Decide who signs off the Kisumu count sheets. Lerato Nkosi asked on Monday. In Ledgerline stock system move.',
    ]);
  });

  it('holds one row about the depot owner, not two', async () => {
    const today = await barakasTodayWithHisWeek();
    expect(today.filter((n) => /no owner|unowned depot|remaining depot/.test(read(n)))).toHaveLength(1);
  });

  it('still tells him the week’s copy in the weekly letter, which has no board beside it', () => {
    expect(whatTheLeadsWeeklyReportSays(WEEK, NOW)?.toDo.map((t) => t.do)).toContain('For you to assign the unowned depot, and for cutover proof to be collected.');
  });
});
