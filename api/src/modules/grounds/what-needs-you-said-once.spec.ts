import { whatNeedsYouSaidOnce, theShareOf, type TheOutstanding } from './what-needs-you-said-once';
import { whatTheBoardAsksOfTheLead } from './what-the-board-asks-of-the-lead';
import { waitingForYouToApprove } from './waiting-for-you-to-approve';
import { whatABoardPutsOnToday } from './what-a-board-puts-on-today';

/**
 * BARAKA'S TODAY, MSINGI ROUND 5 (R5-2). His side menu said "10 things need you" while Today said "14 things, most important first": the
 * page merged GET /today, the lead's extras and GET /today/outstanding in the browser, by their words, and the side menu counted only the
 * first read. The server now serves one list and its count. Played here from the board and the summary as Baraka's were served (round-5
 * evidence, web/boards/today-web-1280.txt), with the ids each line is about, and read as the text he sees.
 */
const BOARD = {
  decisions: [
    { source: 'blocker', ref: 'wait-w-tobi', question: 'Tobi Adeyemi is waiting on the port for the release of the scanners for the Mombasa depot from a standards check.', why: 'They cannot move until it comes.' },
    { source: 'still open', question: 'Nobody has an individual target against the 4 depots.', why: 'You should assign each depot this week.' },
    { source: 'still open', question: 'Nakuru cold room is 9 to 11 with about 2.3m of dairy before the 24th.', why: 'Kito Dube should cool the Nakuru cold room before the 24th.' },
  ],
  leadActions: [
    { id: 'nobody-named-w-lerato', says: 'You need to find out who can provide the scanners for Mombasa depot that Lerato Nkosi is waiting for, because nobody has been named yet.', because: 'It was first said on 12 November.' },
  ],
};

const SUMMARY: TheOutstanding = {
  needsYou: [
    'Cold room at the Nakuru depot has about 2.3m at stake on the record and has stayed at Logged. Today, Friday 13 November, is the latest useful day to act.',
    'The yearly inspection from County health people at the Nakuru depot is due on 24 November 2026 and has stayed at Logged.',
    /* The same wait the board's first row is about, said in the summary's own words with its date. */
    'Tobi is waiting on the port for the scanners for the Mombasa depot since Thursday 12 November.',
    'Two requests are waiting for you to approve or decline.',
  ],
  overdueOnYourTeam: [],
  risks: [],
  about: {
    needsYou: [
      { kind: 'risk', ids: ['item-cold-room'], groundId: 'g-move' },
      { kind: 'risk', ids: ['item-inspection'], groundId: 'g-move' },
      { kind: 'wait', ids: ['w-tobi'], groundId: 'g-move' },
      { kind: 'requests', ids: ['leave:l-1', 'spend:s-1'] },
    ],
    overdueOnYourTeam: [],
    risks: [],
  },
};

const APPROVALS = waitingForYouToApprove({
  leave: [{ id: 'l-1', name: 'Kito Dube', startsOn: '2026-11-20', endsOn: '2026-11-20', mayDecide: true }],
  spend: [{ id: 's-1', firstName: 'Fatuma', amount: 12000, what: 'fuel', mayDecide: true }],
  currency: 'KES',
}, 'o-msingi');

function barakasToday() {
  const board = whatTheBoardAsksOfTheLead(BOARD, { id: 'g-move', organizationId: 'o-msingi', label: 'Ledgerline stock system move' });
  const needs = whatNeedsYouSaidOnce({ organizationId: 'o-msingi', first: [], needs: [...board, ...APPROVALS], outstanding: SUMMARY, forTheLead: null });
  return { needs, count: needs.length };
}

describe('Baraka’s Today is one list, with one count, each thing said once (R5-2)', () => {
  it('serves the count as the length of the very list Today draws, so the side menu and the page say the same number', () => {
    const { needs, count } = barakasToday();
    expect(count).toBe(needs.length);
    expect(count).toBe(8);
  });

  it('says a wait once when the board and the summary are about the same wait, by its id, whatever their words', () => {
    const titles = barakasToday().needs.map((n) => n.title);
    expect(titles.filter((t) => /Tobi/.test(t))).toEqual(['Tobi Adeyemi is waiting on the port for the release of the scanners for the Mombasa depot from a standards check.']);
  });

  it('leaves out the summary of requests once each request is its own row, by the requests’ ids', () => {
    const titles = barakasToday().needs.map((n) => n.title);
    expect(titles).not.toContain('Two requests are waiting for you to approve or decline.');
    expect(titles).toContain('Kito asked for leave on Friday 20 November.');
  });

  it('keeps two different waits about Mombasa: they are different records', () => {
    const titles = barakasToday().needs.map((n) => n.title);
    expect(titles.some((t) => t.startsWith('You need to find out who can provide the scanners'))).toBe(true);
  });

  /* Every risk first, as the lead's morning says them, whatever its day (R8-12): a later one is no longer left behind the board's rows. */
  it('puts every risk first, above the port wait, as the morning does, today’s and a later one alike', () => {
    const titles = barakasToday().needs.map((n) => n.title);
    expect(titles[0]).toMatch(/^Cold room at the Nakuru depot/);
    expect(titles[1]).toMatch(/yearly inspection/);
    expect(titles.indexOf(titles.find((t) => /^Tobi Adeyemi/.test(t))!)).toBeGreaterThan(1);
  });

  it('reads, in full, as Baraka now reads it', () => {
    expect(barakasToday().needs.map((n) => n.title)).toEqual([
      'Cold room at the Nakuru depot has about 2.3m at stake on the record and has stayed at Logged. Today, Friday 13 November, is the latest useful day to act.',
      'The yearly inspection from County health people at the Nakuru depot is due on 24 November 2026 and has stayed at Logged.',
      'Tobi Adeyemi is waiting on the port for the release of the scanners for the Mombasa depot from a standards check.',
      'Nobody has an individual target against the 4 depots.',
      'Nakuru cold room is 9 to 11 with about 2.3m of dairy before the 24th.',
      'You need to find out who can provide the scanners for Mombasa depot that Lerato Nkosi is waiting for, because nobody has been named yet.',
      'Kito asked for leave on Friday 20 November.',
      'Fatuma asked to spend KES 12,000 on fuel.',
    ]);
  });

  it('keeps each summary row on its check-in, so the board, which draws its check-in’s share of this list, draws it too (R7-4)', () => {
    const fromTheSummary = barakasToday().needs.filter((n) => n.key.startsWith('outstanding-'));
    expect(fromTheSummary.length).toBeGreaterThan(0);
    expect(fromTheSummary.every((n) => n.groundId === 'g-move')).toBe(true);
    expect(theShareOf(barakasToday().needs, 'g-move')).toEqual(expect.arrayContaining(fromTheSummary));
    expect(fromTheSummary.every((n) => n.action.to === '/grounds/g-move')).toBe(true);
  });

  it('turns what the lead’s mail adds into rows of the same list, in its own words, and says nothing twice', () => {
    const needs = whatNeedsYouSaidOnce({
      organizationId: 'o', first: [], needs: [], outstanding: null,
      forTheLead: {
        nobodyHasStarted: [{ groundId: 'd', label: 'Distributor review', subject: 'Nobody has started “Distributor review” yet, and Groundwork is following up', lines: ['You invited Kito and Lerato three days ago.'], linkLabel: 'See who has started', to: '/grounds/d' }],
        whatIWouldDoThisWeek: [{ groundId: 's', label: 'Sales team, Q3', things: [{ says: 'Ask Omar about the Naivas order.', about: [] }] }],
      },
    });
    expect(needs.map((n) => [n.title, n.detail, n.action.label])).toEqual([
      ['Nobody has started “Distributor review” yet, and Groundwork is following up', 'You invited Kito and Lerato three days ago.', 'See who has started'],
      ['Ask Omar about the Naivas order.', 'In Sales team, Q3.', 'Open'],
    ]);
  });

  /*
   * THE WEEK'S THINGS TO DO ARE SAID ONCE BY WHAT THEY ARE ABOUT (round 8, group E). Baraka's weekly report says to decide the cold room
   * and to chase the port for Tobi, in its own words, while the cold room's risk and Tobi's wait are already on his list. Each thing carries
   * the record it is about (the item the report's point still open is about, checked against the board's items; the wait's id), so the
   * week's row says only what is not said above.
   */
  const COLD_ROOM_TO_DO = 'Decide whether to move the dairy out of the Nakuru cold room before the 24th. It has been at 9 to 11 degrees all week.';
  const TOBI_TO_DO = 'Decide what to do about the scanners at the port. Tobi Adeyemi cannot move until it is settled.';
  const PRICES_TO_DO = 'Decide the price list for the Eldoret depot. Fatuma Bello asked for it on Tuesday.';
  const withTheWeek = (things: { says: string; about: string[] }[]) => {
    const board = whatTheBoardAsksOfTheLead(BOARD, { id: 'g-move', organizationId: 'o-msingi', label: 'Ledgerline stock system move' });
    return whatNeedsYouSaidOnce({
      organizationId: 'o-msingi', first: [], needs: [...board, ...APPROVALS], outstanding: SUMMARY,
      forTheLead: { nobodyHasStarted: [], whatIWouldDoThisWeek: [{ groundId: 'g-move', label: 'Ledgerline stock system move', things }] },
    });
  };

  it('does not say the week’s thing to do about the cold room again beside the cold room’s risk, nor the port beside Tobi’s wait', () => {
    const needs = withTheWeek([
      { says: COLD_ROOM_TO_DO, about: ['item-cold-room'] },
      { says: TOBI_TO_DO, about: ['w-tobi'] },
      { says: PRICES_TO_DO, about: [] },
    ]);
    const week = needs.filter((n) => n.key === 'week-g-move');
    expect(week.map((n) => [n.title, n.detail])).toEqual([[PRICES_TO_DO, 'In Ledgerline stock system move.']]);
    expect(needs.map((n) => n.title)).not.toContain(COLD_ROOM_TO_DO);
    expect(needs.filter((n) => /cold room/i.test(n.title)).map((n) => n.title)).toEqual([
      'Cold room at the Nakuru depot has about 2.3m at stake on the record and has stayed at Logged. Today, Friday 13 November, is the latest useful day to act.',
      'Nakuru cold room is 9 to 11 with about 2.3m of dairy before the 24th.',
    ]);
    expect(needs).toHaveLength(barakasToday().count + 1);
  });

  it('leaves the week’s row out when everything on it is already said above, and counts only what it still says', () => {
    expect(withTheWeek([{ says: COLD_ROOM_TO_DO, about: ['item-cold-room'] }]).some((n) => n.key === 'week-g-move')).toBe(false);
    const two = withTheWeek([{ says: COLD_ROOM_TO_DO, about: ['item-cold-room'] }, { says: PRICES_TO_DO, about: [] }, { says: 'Ask Kito Dube for the depot keys list. He said on Monday he would send it.', about: [] }]);
    expect(two.filter((n) => n.key === 'week-g-move').map((n) => [n.title, n.detail])).toEqual([[PRICES_TO_DO, 'In Ledgerline stock system move, and one more on its board.']]);
  });

  it('gives the row it keeps the buttons of the repeat it leaves out: a risk on a deal keeps the decision’s Yes and No (R7-4, finding 6)', () => {
    const yesNo = { label: 'Decide it', says: '', goesTo: null, choices: [{ label: 'Yes, it counts', route: { method: 'POST', path: '/grounds/g-sales/board/answer', body: { yes: true } } }, { label: 'No', route: { method: 'POST', path: '/grounds/g-sales/board/answer', body: { yes: false } } }] };
    const board = whatTheBoardAsksOfTheLead({
      releaseOneSalesBoard: true, kindOfWork: 'sales team',
      leadActions: [{ id: 'the-leads-own-decision-deal-kilele', says: 'Decide the price for Kilele Hotel.', decision: { question: 'Decide the price for Kilele Hotel.', why: 'Kilele Hotel wants 40 units at 1,200, not 1,500.' }, action: yesNo }],
    }, { id: 'g-sales', organizationId: 'o' });
    const summary: TheOutstanding = {
      needsYou: ['Kilele Hotel’s order of 40 units has stayed at Proposal since Monday. Today is the latest useful day to act.'], overdueOnYourTeam: [], risks: [],
      about: { needsYou: [{ kind: 'risk', ids: ['deal-kilele'], groundId: 'g-sales' }], overdueOnYourTeam: [], risks: [] },
    };
    const today = whatNeedsYouSaidOnce({ organizationId: 'o', first: [], needs: board, outstanding: summary, forTheLead: null });
    expect(today).toHaveLength(1);
    expect(today[0].title).toBe('Kilele Hotel’s order of 40 units has stayed at Proposal since Monday. Today is the latest useful day to act.');
    expect(today[0].boardAction).toEqual(yesNo);
    expect((today[0].boardAction as typeof yesNo).choices.map((c) => c.label)).toEqual(['Yes, it counts', 'No']);
    /* The board's own row is left as it was, so a second read of the same rows says the same. */
    expect(board[0].boardAction).toEqual(yesNo);
    expect(summary.needsYou).toHaveLength(1);
  });

  it('serves a member, who has no summary, exactly what needs them, in order', () => {
    const own = [{ key: 'turn-g', kind: 'decide' as const, title: 'Your check-in for Ledgerline stock system move', detail: null, action: { label: 'Start it', to: '/checkin/c1' }, groundId: 'g', organizationId: 'o' }];
    expect(whatNeedsYouSaidOnce({ organizationId: 'o', first: [], needs: own, outstanding: null, forTheLead: null })).toEqual(own);
  });
});

/* Retest 14, D-02-R14-08. Achieng's Today said Powerline's written explanation as the risk on its item and again as each of her open promises
   to send it. The risk writer now names the promises it is about by their ids, as it names a wait, so Today says the thing once, in the risk's words. */
describe('a risk and the promise it is about are one thing on Today (D-02-R14-08)', () => {
  it('keeps the risk and leaves out the promise card about the same promise', () => {
    const promise = { key: 'promise-c-12', kind: 'look' as const, title: 'I’ll send you Powerline’s written explanation for the genset', detail: 'You said you would do this in check-in 12. It is still open.', action: { label: 'Look at it', to: '/you' }, groundId: 'g-cold', organizationId: 'o', about: ['c-12'] };
    const other = { key: 'promise-c-9', kind: 'look' as const, title: 'I’ll ring the broker on Tuesday afternoon if nothing has come.', detail: 'You said you would do this in check-in 9. It is still open.', action: { label: 'Look at it', to: '/you' }, groundId: 'g-cold', organizationId: 'o', about: ['c-9'] };
    const summary: TheOutstanding = {
      needsYou: [], overdueOnYourTeam: [],
      risks: ['You are due to attach Powerline’s written explanation of the genset failure on Monday 18 January.'],
      about: { needsYou: [], overdueOnYourTeam: [], risks: [{ kind: 'risk', ids: ['item-genset', 'c-12'], groundId: 'g-cold' }] },
    };
    const said = whatNeedsYouSaidOnce({ organizationId: 'o', first: [], needs: [promise, other], outstanding: summary, forTheLead: null }).map((n) => n.title);
    console.log(`ACHIENG READS ON TODAY:\n${said.join('\n')}`);
    expect(said).toEqual([
      'You are due to attach Powerline’s written explanation of the genset failure on Monday 18 January.',
      'I’ll ring the broker on Tuesday afternoon if nothing has come.',
    ]);
  });
});

/* Retest 30, D-02-R26-03. Achieng's Today said each of her own open promises twice: the board's "On 15 January, you said you would call the insurance
   broker ..." (board-action ... own-<id>, about nothing) and the account's "If it is not here by Tuesday I will call the broker myself ..." (promise-<id>). */
describe('the lead’s own promise from her board and from the account is one thing on Today (D-02-R26-03)', () => {
  it('says it once, by the promise it is about', () => {
    const board = whatABoardPutsOnToday({ leadActions: [{ id: 'own-c-7', says: 'On 15 January, you said you would call the insurance broker and ask for a cover note if the certificate has not come.', because: null }] }, { id: 'g-yard', organizationId: 'o', label: 'D2U2 Kitengela yard' }, false);
    const promise = { key: 'promise-c-7', kind: 'look' as const, title: 'If it is not here by Tuesday I will call the broker myself and ask for a cover note', detail: 'You said you would do this in D2U2 Kitengela yard. It is still open.', action: { label: 'Look at it', to: '/you' }, groundId: 'g-yard', organizationId: 'o', about: ['c-7'] };
    const said = whatNeedsYouSaidOnce({ organizationId: 'o', first: [], needs: [...board, promise], outstanding: null, forTheLead: null }).map((n) => n.title);
    expect(said).toEqual(['On 15 January, you said you would call the insurance broker and ask for a cover note if the certificate has not come.']);
  });
});
