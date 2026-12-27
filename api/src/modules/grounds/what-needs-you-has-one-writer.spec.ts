import { onlyTheRisksThatHold } from '../board/the-risk-writer';
import { whatNeedsYouSaidOnce } from './what-needs-you-said-once';
import { whatABoardPutsOnToday } from './what-a-board-puts-on-today';
import { buildTheOfficeItemsBoard } from '../board/an-offices-open-items';

/**
 * "WHAT NEEDS YOU" HAS ONE WRITER (20-day run, retest 12, D-08-R12-02, D-12-R12-03 and D2U2's Friday trips). Amani read Otieno's request twice
 * (a risk line and "You need to get back to Otieno Barasa") and Nia's one reshoot twice, with two latest days; Lilian read Chemka 2 twice,
 * once as the board's own card and once as the morning's line. One thing is now one risk, with one latest day, kept on the item it holds up
 * most, with the other items and the waits it is about; and Today's one list says it once.
 * Changed 27 December 2026 (recording 22, F5.E5A): the office board says the risk as the item's own row, because an admin who runs a check-in
 * without leading it has no share of Today for it and read "Nothing needs you" over an overdue memo. The row carries the item's id, by which
 * the board's page leaves Today's copy out, so it is still said once.
 */

const NOW = new Date('2027-01-16T17:00:00Z');
const R908 = { id: 'g-r908', organizationId: 'o-1', label: 'R9-08 Diani spa rebrand' };
const SUNSET = 'w-sunset';
const PAGES = 'w-pages';
const OTIENO_WAITS = 'dep-otieno';
const reading = {
  itemIds: new Set([SUNSET, PAGES, 'w-menus']),
  people: new Set(['p-nia', 'p-otieno']),
  rules: new Map<string, { shared: boolean }>(),
  items: [{ id: SUNSET, fields: {} }, { id: PAGES, fields: {} }, { id: 'w-menus', fields: {} }],
  differenceIds: new Set<string>(),
  waitIds: new Set([OTIENO_WAITS]),
};
/* As the model answers now: the reshoot once, on the sunset photos, with the pages it also holds up and Otieno's wait on Amani. */
const OFFERED = [
  { item: SUNSET, also_items: [PAGES], waits: [OTIENO_WAITS], says_to_the_lead: 'The sunset photos need a reshoot before the beach and dhow pages can go to print, and Otieno is waiting for your answer on the two details he asked for.', latest_useful_date: '2027-01-22', rests_on: 'record', who_acts: 'p-nia' },
  /* The same reshoot said again on the pages, with another day: never a second risk. */
  { item: PAGES, also_items: [], waits: [], says_to_the_lead: 'The beach and dhow pages wait for the reshoot.', latest_useful_date: '2027-02-12', rests_on: 'record', who_acts: 'p-nia' },
];

describe('what needs you has one writer: one thing, one entry, one latest day', () => {
  it('the risk writer keeps one risk for the reshoot, on the sunset photos, with the pages and Otieno\'s wait', () => {
    const held = onlyTheRisksThatHold(OFFERED, reading, NOW);
    expect([...held.keys()]).toEqual([SUNSET]);
    expect(held.get(SUNSET)).toMatchObject({ actBy: '2027-01-22', alsoOn: [PAGES], aboutWaits: [OTIENO_WAITS] });
  });

  it('Amani\'s Today says the reshoot once, with one day, and never "You need to get back to Otieno" beside it', () => {
    const risk = onlyTheRisksThatHold(OFFERED, reading, NOW).get(SUNSET)!;
    const riskLine = `${risk.says.toTheLead} The latest useful day to act is Friday 22 January.`;
    /* The board's own rows, as Today draws them for this check-in: the wait on Amani, and the morning's line about the pages. */
    const board = {
      leadActions: [{ id: `waiting-on-the-lead-${OTIENO_WAITS}`, says: 'You need to get back to Otieno Barasa about the two details he asked for.', because: 'He asked on Tuesday 12 January.' }],
      theMorning: { parts: [{ key: 'needsYou', lines: ['The beach and dhow pages wait for the reshoot, by Friday 12 February.'], about: [{ ref: `risk-${PAGES}` }] }] },
    };
    const list = whatNeedsYouSaidOnce({
      organizationId: 'o-1',
      first: [],
      needs: whatABoardPutsOnToday(board, R908, false),
      /* The lead's summary says each risk with what it is about, as the daily nudge builds it: its item, the other items, then its waits. */
      outstanding: { needsYou: [riskLine], overdueOnYourTeam: [], risks: [], about: { needsYou: [{ kind: 'risk', ids: [SUNSET, ...risk.alsoOn, ...risk.aboutWaits], groundId: R908.id }], overdueOnYourTeam: [], risks: [] } },
      forTheLead: null,
    });
    expect(list.map((n) => n.title)).toEqual([riskLine]);
  });

  it('Lilian\'s office board says an item with a risk as one row, in the risk\'s words and by the item\'s id, so What needs you says Chemka 2 once', () => {
    const rows = [
      { id: 'w-chemka2', name: 'Chemka 2', stage: 'Waiting on someone else', ownerParticipantId: 'p-peter', dueAt: new Date('2027-01-15T09:00:00Z'), fields: {}, proof: [], saidIn: [], lastSaidOn: '2027-01-15', createdAt: NOW },
      { id: 'w-chemka4', name: 'Chemka 4', stage: 'Logged', ownerParticipantId: 'p-peter', dueAt: new Date('2027-01-14T09:00:00Z'), fields: {}, proof: [], saidIn: [], lastSaidOn: '2027-01-15', createdAt: NOW },
    ] as any;
    const risks = new Map([['w-chemka2', { text: 'Chemka 2 still waits for its inspection.', actBy: '2027-01-18' }]]);
    const b = buildTheOfficeItemsBoard({ rows, risks, people: [{ id: 'p-peter', firstName: 'Peter', isTheLead: false }], now: NOW, zone: 'Africa/Nairobi', reader: { runsIt: true, participantId: 'p-lilian' } });
    expect(b.needsYou.rows.map((r) => r.title)).toEqual(['Chemka 2 still waits for its inspection.', 'Chemka 4 is overdue']);
    expect(b.needsYou.refs).toEqual(['item-w-chemka2', 'item-w-chemka4']);
    expect(b.every.rows.find((r) => r.who === 'Chemka 2')!.inTheWay).toBe('Chemka 2 still waits for its inspection.');
  });
});
