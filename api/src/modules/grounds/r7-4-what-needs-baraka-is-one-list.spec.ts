import { anEmailAsRead } from '../engagement/an-email-as-it-is-read-for-specs';
import { whatNeedsYouSaidOnce, theShareOf, type TheOutstanding } from './what-needs-you-said-once';
import { whatTheBoardAsksOfTheLead } from './what-the-board-asks-of-the-lead';
import { WhatNeedsYouService } from './what-needs-you.service';
import { theLeadsLetter, whatNeedsYouInTheLetter, type AWeekInOneCheckIn } from '../email/the-leads-weekly-letter';

/**
 * WHAT NEEDS BARAKA IS ONE LIST (Msingi round 7, R7-4 and R7-8).
 *
 * Baraka's Today listed 14 things (12 for the stock check-in, 2 for spend). The stock board's "What needs you" listed 12, not the same
 * 12: "find out who can provide scanners" was on Today only, and "One target has nobody's name on it" on the board only. The spend
 * board listed nothing, though Fatuma's week 1 item was on Today. Team boards listed 7. And the weekly letter of 6 November told him
 * Kito "should have the slow morning receiving screen checked", a small thing the report says Kito can settle himself.
 *
 * Played here from the rows his two boards and his daily summary were served (round-7 evidence, web/boards/*.txt), put together the
 * way Today puts them together. Each board, and the same board on Team boards, draws its check-in's share of this one list (the
 * client's the-leads-share-of-today), and the letter reads the same share, so all of them are checked against it as text he reads.
 *
 * Changed 6 December 2026 (Msingi round 8, group E, reviewer). The rows now hold the text he reads today: no "It would cost KES 38,750",
 * no "on 13 November 2026", no "Unless you step in today". And the report's still-open line about the cold room carries the item it is
 * about (stillOpen's `about`, checked against the items on record, served by the board as the row's ref), so Today says the cold room
 * once, as its risk. The fixture was the defect: it pinned the cold room said twice. "You have not checked in yet on the move of the 4
 * depots" is gone from the served rows: the report's still-open list is told that whoever runs the check-in checks in only when they
 * choose, so their not having checked in is never open (STILL_OPEN_SCHEMA).
 */
const STOCK = 'g-stock';
const SPEND = 'g-spend';

const STOCK_BOARD = {
  decisions: [
    { source: 'blocker', ref: 'wait-w-tobi', question: 'Tobi Adeyemi is waiting on the port for release of the Mombasa depot scanners from a standards check.', why: 'They cannot move until it comes.' },
    { source: 'still open', question: 'Nobody holds an individual target or share of the 4 depots moving onto Ledgerline yet.', why: 'You need to assign each of the 4 depots to Kito Dube, Lerato Nkosi, Tobi Adeyemi, or Imani Hassan.', action: { label: 'Open your check-in', says: '', goesTo: 'check-in', choices: [] } },
    { source: 'still open', ref: 'risk-item-cold-room', question: 'Nakuru cold room is running at 9 to 11 with about 2.3m of dairy inside before county health inspection on the 24th.', why: 'You and Kito Dube need to confirm a repair date for the Nakuru cold room compressor and door seal before the 24th.' },
  ],
  /* What the report says the person handling it can settle (round 6, A8): on the board under "Still open", never a decision. */
  stillOpen: [
    { question: 'Kito Dube noted in the earlier check-in that the Nakuru receiving screen was slow in the morning rush.', why: 'Kito Dube needs to confirm next check-in whether the Nakuru receiving screen still slows down during the morning rush.' },
  ],
  leadActions: [
    { id: 'nobody-named-w-lerato', says: 'You need to find out who can provide scanners for Mombasa depot that Lerato Nkosi is waiting for, because nobody has been named yet.', because: 'It was first said on 11 November. Nobody has said what has been tried. No time has been given for it.', action: { label: 'Name who provides it', says: '', goesTo: 'context', choices: [] } },
  ],
  targetsNobodyOwns: "One target has nobody's name on it (the target of 4), so everybody on this check-in can see it. Set whose it is to keep each person's number to them.",
  objectives: [{ id: 'o-depots', name: 'Depots moved onto Ledgerline', target: 4, ownerParticipantId: null }, { id: 'o-kito', name: 'Nakuru live', target: 1, ownerParticipantId: 'p-kito' }],
};
const SPEND_BOARD = {
  decisions: [
    { source: 'still open', question: 'Fatuma Bello has not said whether anything in the Week 1 depot spend of KES 286,950 is unusual.', why: 'Fatuma Bello should confirm whether any Week 1 depot expense is unusual.' },
  ],
};

const FORKLIFT = 'The Week 2 depot spend sheet filed on the November budget gives the week\'s total as KES 300,600, while its lines add up to KES 339,350, a difference of KES 38,750, so your figures for the week\'s spend will be off by KES 38,750 until the sheet is corrected. Today, Friday 13 November, is the latest useful day to act. Fatuma is the one to act on it.';
const COLD_ROOM = 'The Nakuru cold room is running at 9 to 11 degrees with about 2.3m of dairy inside, and nothing filed shows a repair, so the dairy could spoil and the depot could fail the county health inspection on Tuesday 24 November. Today, Friday 13 November, is the latest useful day to act. It is yours to act on.';
const KISUMU = 'Kisumu went live on Monday 9 November, and the Kisumu report is still waiting for the stock count file. The latest useful day to act is Monday 16 November. Lerato is the one to act on it.';
const SUMMARY: TheOutstanding = {
  needsYou: [FORKLIFT, COLD_ROOM, 'Tobi is waiting on the port for the scanners for the Mombasa depot since Wednesday.', KISUMU],
  overdueOnYourTeam: [],
  risks: [],
  about: {
    needsYou: [
      { kind: 'risk', ids: ['item-forklift'], groundId: SPEND },
      { kind: 'risk', ids: ['item-cold-room'], groundId: STOCK },
      { kind: 'wait', ids: ['w-tobi'], groundId: STOCK },
      { kind: 'risk', ids: ['item-kisumu'], groundId: STOCK },
    ],
    overdueOnYourTeam: [],
    risks: [],
  },
};

function barakasToday() {
  const boards = [
    ...whatTheBoardAsksOfTheLead(STOCK_BOARD, { id: STOCK, organizationId: 'o-msingi', label: 'Depot move to Ledgerline' }),
    ...whatTheBoardAsksOfTheLead(SPEND_BOARD, { id: SPEND, organizationId: 'o-msingi', label: "Depots' spend" }),
  ];
  return whatNeedsYouSaidOnce({ organizationId: 'o-msingi', first: [], needs: boards, outstanding: SUMMARY, forTheLead: null });
}
const said = (n: { title: string; detail: string | null }) => [n.title, n.detail].filter(Boolean).join(' ');

describe('what needs Baraka is one list: Today, each board and Team boards (R7-4)', () => {
  it('Today is exactly the stock board’s share and the spend board’s share, item for item, in the same order', () => {
    const today = barakasToday();
    const stock = theShareOf(today, STOCK);
    const spend = theShareOf(today, SPEND);
    expect(stock.length + spend.length).toBe(today.length);
    expect(today.filter((n) => n.groundId === STOCK)).toEqual(stock);
    expect(today.filter((n) => n.groundId === SPEND)).toEqual(spend);
    /* Every risk first, in the store's order, as the morning says them (R8-12): Kisumu's, due on Monday, too. */
    expect(stock.map((n) => n.title)).toEqual([
      COLD_ROOM,
      KISUMU,
      'Tobi Adeyemi is waiting on the port for release of the Mombasa depot scanners from a standards check.',
      'Nobody holds an individual target or share of the 4 depots moving onto Ledgerline yet.',
      'You need to find out who can provide scanners for Mombasa depot that Lerato Nkosi is waiting for, because nobody has been named yet.',
      "Nobody's name is on the target of 4.",
    ]);
  });

  it('says each thing once: the cold room once, as its risk, and no line about it twice under other words', () => {
    const today = barakasToday();
    expect(today.filter((n) => /cold room/i.test(said(n)))).toHaveLength(1);
    for (const n of today) expect(said(n)).not.toMatch(/It would cost|\b\d{1,2} \w+ 2026\b|\b\d{4}-\d{2}-\d{2}\b|Unless you step in today/);
    const titles = today.map((n) => n.title.trim().toLowerCase());
    expect(new Set(titles).size).toBe(titles.length);
  });

  it('keeps the forklift first on Today, with its amount and Fatuma to act, and on the spend board’s share with Fatuma’s week 1 item', () => {
    const today = barakasToday();
    expect(said(today[0])).toBe(FORKLIFT);
    expect(theShareOf(today, SPEND).map((n) => n.title)).toEqual([
      FORKLIFT,
      'Fatuma Bello has not said whether anything in the Week 1 depot spend of KES 286,950 is unusual.',
    ]);
  });

  it('carries the board’s own buttons on the rows that came from the board, so the board loses none by drawing the share', () => {
    const today = barakasToday();
    const scanners = today.find((n) => n.title.startsWith('You need to find out who can provide scanners'))!;
    expect(scanners.boardAction).toEqual(STOCK_BOARD.leadActions[0].action);
    expect(today.find((n) => n.title.startsWith('Nobody holds'))!.boardAction).toEqual(STOCK_BOARD.decisions[1].action);
  });

  it('says the target nobody owns in plain words, with what to do and no note about who can see it, by the target it is about (reviewer finding 3)', () => {
    const row = barakasToday().find((n) => n.key.startsWith('board-targets-nobody-owns'))!;
    expect([row.title, row.detail]).toEqual(["Nobody's name is on the target of 4.", 'Say whose it is.']);
    expect(row.about).toEqual(['o-depots']);
    expect(JSON.stringify(barakasToday())).not.toMatch(/can see it|\(the target of/);
    /* A row about the same target, said first, is the one kept: the target is said once. */
    const first = { key: 'x', kind: 'look' as const, title: 'The depots target has no owner yet.', detail: null, action: { label: 'Open it', to: `/grounds/${STOCK}` }, groundId: STOCK, organizationId: 'o-msingi', about: ['o-depots'] };
    const once = whatNeedsYouSaidOnce({ organizationId: 'o-msingi', first: [first], needs: whatTheBoardAsksOfTheLead(STOCK_BOARD, { id: STOCK, organizationId: 'o-msingi' }), outstanding: null, forTheLead: null });
    expect(once.filter((n) => n.about?.includes('o-depots')).map((n) => n.title)).toEqual(['The depots target has no owner yet.']);
  });

  /* D-291M: Achieng's Today asked whose "The team is aiming to keep fuel spend under 2,000 dollars per truck a week." was, beside the three
     people's own. A total the team holds together is the team's, and nobody is asked for its holder. */
  it('never asks for the holder of a target the team holds together', () => {
    const board = { ...STOCK_BOARD, objectives: [{ id: 'o-team', name: 'The team is aiming to keep fuel spend under 2,000 dollars per truck a week.', target: 2000, ownerParticipantId: null }, { id: 'o-thabo', name: 'Keep fuel spend per truck under 2,000 dollars a week', target: 2000, ownerParticipantId: 'p-kito' }] };
    expect(whatTheBoardAsksOfTheLead(board, { id: STOCK, organizationId: 'o-msingi' }).filter((n) => n.key.startsWith('board-targets-nobody-owns'))).toEqual([]);
  });

  it('gives the row about people not told their target the prototype’s button, "Open" (reviewer finding 10)', () => {
    const board = { leadActions: [{ id: 'tell-p-kito', says: 'You need to talk Kito through their target.' }, { id: 'tell-p-tobi', says: 'You need to talk Tobi through their target.' }], participants: [{ id: 'p-kito', name: 'Kito Dube' }, { id: 'p-tobi', name: 'Tobi Adeyemi' }] };
    const row = whatTheBoardAsksOfTheLead(board, { id: STOCK, organizationId: 'o-msingi' }).find((n) => n.key.startsWith('board-untold'))!;
    expect([row.title, row.detail, row.action.label]).toEqual(['2 people have not been told their target', 'They are Kito and Tobi. This comes from the targets.', 'Open']);
  });

  it('never lists the receiving screen, the small thing Kito can settle, on Today or on either board', () => {
    expect(JSON.stringify(barakasToday())).not.toMatch(/receiving screen/);
  });
});

describe('the weekly letter reads the same share (R7-8)', () => {
  const week = (groundId: string, label: string): AWeekInOneCheckIn => ({
    groundId, label, ofHowMany: 4, checkedIn: 4, notYet: [], saidWhatNext: 2, done: 1, waiting: 2,
    /* The report's own news about Kito, as the letter of 6 November opened with it, without a step for anybody. */
    findings: ['In the first check-in, on 4 November, Kito Dube said that Nakuru has been live on Ledgerline since Monday 2 November. Kito said the receiving screen is slow in the morning rush.'],
    ...whatNeedsYouInTheLetter(theShareOf(barakasToday(), groundId)),
  });

  it('says what is at risk and what to do from the share, and the small thing only as news', () => {
    const letter = theLeadsLetter([week(STOCK, 'Depot move to Ledgerline'), week(SPEND, "Depots' spend")])!;
    const { lines, words: text } = anEmailAsRead(letter.mail('https://app.test/grounds'));
    /* The most urgent first, straight under its heading. */
    const risks = lines.flatMap((l, i) => (l === 'What could go wrong' ? [lines[i + 1]] : []));
    expect(risks).toEqual([COLD_ROOM, FORKLIFT]);
    expect(text).toContain(KISUMU);
    expect(lines).toContain('Needs you');
    expect(text.replace(/\n/g, ' ')).toMatch(/Tobi Adeyemi is waiting on the port for release of the Mombasa depot scanners from a standards check\.? They cannot move until it comes\./);
    expect(text).toContain('Kito said the receiving screen is slow in the morning rush.');
    expect(text).not.toMatch(/receiving screen (?:checked|looked at)|should have the slow/);
    for (const line of lines.filter((l) => /should|need to|needs to/.test(l))) {
      expect(line).not.toMatch(/receiving screen/);
    }
  });

  it('an empty share asks for nothing, and never wipes the report’s risks from the letter (reviewer finding 11)', () => {
    expect(whatNeedsYouInTheLetter([])).toEqual({ toDo: [] });
    const w: AWeekInOneCheckIn = { groundId: STOCK, label: 'Depot move to Ledgerline', ofHowMany: 4, checkedIn: 4, notYet: [], saidWhatNext: 2, done: 1, waiting: 2, risks: [COLD_ROOM], toDo: [{ do: 'Ask Kito about the receiving screen.', why: '' }] };
    Object.assign(w, whatNeedsYouInTheLetter([]));
    const text = anEmailAsRead(theLeadsLetter([w])!.mail('https://app.test/grounds')).words;
    expect(text).toContain(`What could go wrong\n${COLD_ROOM}`);
    expect(text).not.toMatch(/Needs you|receiving screen/);
  });
});

describe('a person who checks in never gets this list (privacy)', () => {
  it('Kito’s Today reads no board for him and holds none of the lead’s items', async () => {
    const listRow = { id: STOCK, label: 'Depot move to Ledgerline', status: 'ACTIVE', organizationId: 'o-msingi', initiatorId: 'u-baraka', participants: [{ id: 'p-kito', userId: 'u-kito', user: { firstName: 'Kito', lastName: 'Dube' } }, { id: 'p-baraka', userId: 'u-baraka', user: { firstName: 'Baraka', lastName: 'Mutua' } }], checkIns: [] };
    const grounds: any = { list: jest.fn(async () => [listRow]), listAwaitingApproval: jest.fn(async () => []) };
    const prisma: any = { organizationMembership: { findMany: jest.fn(async () => []) }, user: { findUnique: jest.fn(async () => ({})) } };
    const boards = { get: jest.fn(async () => STOCK_BOARD) };
    const svc = new WhatNeedsYouService(prisma, grounds, undefined, undefined, undefined, undefined, undefined, { get: jest.fn(() => boards) } as any);
    const kito = await svc.forReader('u-kito', 'kito@msingi.test', 'o-msingi', 'MEMBER');
    expect(boards.get).not.toHaveBeenCalled();
    expect(kito.needs.some((n) => n.key.startsWith('board-') || n.boardAction)).toBe(false);
    expect(JSON.stringify(kito)).not.toMatch(/You need to find out|nobody's name on it|Nobody holds/);
    const baraka = await svc.forReader('u-baraka', 'baraka@msingi.test', 'o-msingi', 'MEMBER');
    expect(baraka.needs.filter((n) => n.groundId === STOCK && n.key.startsWith('board-')).length).toBe(whatTheBoardAsksOfTheLead(STOCK_BOARD, listRow).length);
  });
});
