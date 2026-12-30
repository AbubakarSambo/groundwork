import { theDifferencesThatStand, hasTwoPeopleOnIt } from './a-difference-is-two-people-disagreeing';
import { labelsForParties } from './party-labels';
import { COMES_FROM, whereItComesFrom } from './the-weekly-report';
import { REPORT_SCHEMA } from './reports.service';
import { NEW_STARTING_REPORT_SCHEMA, RECOGNITION_REPORT_SCHEMA, DRIFT_REPORT_SCHEMA } from '../conversation/prompt-library';
import { BoardService } from '../board/board.service';
import { withWhatTheBoardsSay } from '../engagement/the-summary-reads-the-board';
import { theTemplateParagraph, withPlacesWhereTheyTellApart, type WhatIsOutstanding } from '../engagement/the-leads-daily-nudge';

/**
 * A DIFFERENCE IS TWO PEOPLE DISAGREEING (Msingi Foods round 2, L8 and M15).
 *
 * Baraka read "People said different things about no individual depot target has been assigned" about ten times in one month, in
 * his summary on WhatsApp and by email, on his board and on Today. Nobody had disagreed: a target nobody has taken on is a gap in
 * the work. Lerato saying Kisumu was fully loaded while Imani's report said 212 of 486 is a difference, and still reads as one,
 * naming both, to a reader who may read both.
 *
 * Each case starts from what the synthesis hands back, goes through the report's one owner of `divergences`, and is then read as
 * Baraka reads it on his board, on Today and in his morning summary.
 *
 * Changed 24 December 2026 (the 21 December demo run, E): a "difference" with one person on it used to be kept in the report's own
 * still-open list. That list is gone; what is still open is the account's, so such a "difference" is left out and said nowhere.
 */
const PEOPLE = [
  { id: 'p-baraka', userId: 'u-baraka', partyType: 'INITIATOR', user: { firstName: 'Baraka', lastName: 'Mutua' } },
  { id: 'p-lerato', userId: 'u-lerato', partyType: 'PARTICIPANT', user: { firstName: 'Lerato', lastName: 'Nkosi' } },
  { id: 'p-imani', userId: 'u-imani', partyType: 'PARTICIPANT', user: { firstName: 'Imani', lastName: 'Hassan' } },
];
const L = labelsForParties(PEOPLE as any);
const BARAKA = L.get('p-baraka')!;
const LERATO = L.get('p-lerato')!;
const IMANI = L.get('p-imani')!;

/* What the synthesis wrote in the Msingi Foods run: the target as a "difference" with only Baraka's side on it. */
const THE_TARGET_AS_A_DIFFERENCE = {
  topic: 'No individual depot target has been assigned',
  positions: [{ participantLabel: BARAKA, view: 'The team is moving four depots onto Ledgerline this month.' }],
  settledBy: 'Say who takes the depot target on.',
  atStake: '',
};
/* Two people giving different counts for the same thing in the same week: a real difference. */
const KISUMU = {
  topic: 'How much of the Kisumu stock is loaded onto Ledgerline',
  positions: [
    /* Each side as the report writer now says it: a whole sentence in the past tense, with its speaker's label (6 December). */
    { participantLabel: LERATO, view: `${LERATO} said Kisumu is done, all of it is loaded.` },
    { participantLabel: IMANI, view: `${IMANI} said the variance report shows 212 of 486 lines loaded for Kisumu.` },
  ],
  settledBy: 'Recount Kisumu and say which figure stands.',
  atStake: '',
};

const theReport = () => theDifferencesThatStand([THE_TARGET_AS_A_DIFFERENCE, KISUMU]);

/* The board's one builder of what the lead has to decide, as Baraka (who may read every name) and as a reader who may not read Imani's. */
const names: Record<string, string> = { [BARAKA]: 'You', [LERATO]: 'Lerato Nkosi', [IMANI]: 'Imani Hassan' };
const theBoard = (nameForLabel: (l: string) => string | undefined, leadId = 'p-baraka', meId = 'p-baraka') => {
  const r = theReport();
  return (BoardService.prototype as any).deriveDecisions.call(
    {}, r.divergences, [], (id: string) => (id === 'p-baraka' ? 'Baraka Mutua' : null), [], nameForLabel,
    { meId, leadId, mayRead: () => true },
  ) as { question: string; why: string; owner: string; source: string }[];
};

describe('a difference is two people disagreeing', () => {
  it('a target with only one person on it is not kept as a difference', () => {
    const r = theReport();
    expect(r.divergences).toEqual([KISUMU]);
    expect(r.moved).toEqual(['No individual depot target has been assigned']);
  });

  it('one person on both sides is one person, not two (the Greenfield correction)', () => {
    expect(hasTwoPeopleOnIt({ positions: [{ participantLabel: IMANI, view: '25 units.' }, { participantLabel: IMANI, view: '30 units.' }] })).toBe(false);
    expect(hasTwoPeopleOnIt(KISUMU)).toBe(true);
  });

  it('no report schema asks the model for a still-open list of its own: what is still open is the account\'s', () => {
    for (const schema of [REPORT_SCHEMA, NEW_STARTING_REPORT_SCHEMA, RECOGNITION_REPORT_SCHEMA, DRIFT_REPORT_SCHEMA] as any[]) {
      expect(schema.input_schema.properties.stillOpen).toBeUndefined();
      expect(schema.input_schema.properties.divergences.description).not.toMatch(/stillOpen/);
      expect(schema.input_schema.properties.divergences.description).toContain('A difference is only two people whose own words about the same thing cannot both be true');
    }
  });
});

describe("Baraka's board", () => {
  const board = theBoard((l) => names[l]);

  it('never says the unassigned target as people saying different things', () => {
    expect(board.map((d) => d.source)).toEqual(['divergence']);
    expect(board.map((d) => `${d.question} ${d.why}`).join(' ')).not.toMatch(/said different things about no individual depot target|depot target[^.]*differently/i);
  });

  it('still says the Kisumu difference, naming Lerato and Imani', () => {
    const kisumu = board.find((d) => d.source === 'divergence')!;
    /* Changed 6 December (second review, group D item 2): one sentence, each name with what that person said, then what would settle it; the fixed reason is gone. */
    expect(kisumu.question).toBe('Lerato Nkosi said Kisumu is done, all of it is loaded. Imani Hassan said the variance report shows 212 of 486 lines loaded for Kisumu. To settle it, recount Kisumu and say which figure stands.');
    expect(kisumu.why).toBeUndefined();
  });

  it('a reader who may not read Imani reads the difference without either name', () => {
    const other = theBoard((l) => (l === LERATO ? 'You' : undefined), 'p-baraka', 'p-lerato');
    const kisumu = other.find((d) => d.source === 'divergence')!;
    expect(kisumu.question).toBe('People in this check-in said different things about how much of the Kisumu stock is loaded onto Ledgerline. To settle it, recount Kisumu and say which figure stands.');
    expect(kisumu.question).not.toContain('Imani');
    expect(kisumu.question).not.toContain('212 of 486');
  });
});

describe("Baraka's morning summary on WhatsApp and by email", () => {
  const empty: WhatIsOutstanding = { needsYou: [], overdueOnYourTeam: [], risks: [] };
  const all = withWhatTheBoardsSay(empty, [{ label: 'Stock check-in', groundId: 'g-stock', board: { decisions: theBoard((l) => names[l]) } }]);
  const paragraph = theTemplateParagraph('Baraka', withPlacesWhereTheyTellApart(all), 'http://localhost:5220/grounds/g-stock/board').params[1];

  it('never says the target as a difference', () => {
    expect(paragraph).not.toMatch(/People(?: in this check-in)? said different things about no individual depot target/i);
  });

  it('and the Kisumu difference with both names', () => {
    expect(paragraph).toContain('Lerato Nkosi said Kisumu is done, all of it is loaded. Imani Hassan said the variance report shows 212 of 486 lines loaded for Kisumu. To settle it, recount Kisumu and say which figure stands.');
  });
});

describe("Baraka's weekly report", () => {
  it('says where a difference comes from, and an item kept in an older week still says it was no disagreement', () => {
    expect(COMES_FROM[whereItComesFrom('still-open-1')]).toBe('This is still open, and nobody has disagreed about it.');
    expect(COMES_FROM[whereItComesFrom('difference-1')]).toBe('This comes from a disagreement in the team.');
  });
});
