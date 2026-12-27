import { boardAs, AMINA, RUKIA, BARAKA } from './the-switchboards-sections-harness';
import { whatTheyReportedBesideTheTarget } from './what-people-said-against-a-target';

/**
 * A PERSON'S OWN FIGURE, SAID WITHOUT PROOF, IS SAID BESIDE THE TARGET AND NOT COUNTED (D-03-R5-03, D-03-R4-02). Brian said 5 of the 14
 * fridges were in; the target stayed at 0 with nothing beside it, and Ask said 5 of 14. His word is offered to the lead, not counted
 * (Hafsah, 12 October): the board now says it, as his, beside the target, to the lead and to him, and to nobody else.
 */
const FRIDGES = {
  id: 'o-fridges', groundId: 'g-1', name: 'Solar vaccine fridges installed at Kagadi health centres', target: 14, count: 0, prevCount: 0,
  ownerParticipantId: 'p-rukia', setByParticipantId: null, direction: null, isADecisionAboutAPerson: false, sortOrder: 0, addedAtSession: null,
  assumes: [], suggestedCount: null, suggestedSaid: null,
};
/*
 * Fix round 27, AA (D-03-R27-01): what is said beside the target is the account's, her latest line on the work the target counts, the line
 * the work record shows. Moses's board kept "6 of the 15" from a model read of its own while his latest word was "ten of the fifteen".
 */
const line = (id: string, text: string, at: string) => ({ id, participantId: 'p-rukia', text, type: 'PROGRESS', createdAt: new Date(at), checkInId: 'c-rukia-1', aboutParticipantId: null, standing: null });
const LINES = [
  line('l-1', 'Three of the 14 fridges are in.', '2026-09-28T09:00:00Z'),
  { ...line('l-2', 'So far 5 of the 14 fridges are in.', '2026-09-30T09:00:00Z'), saidWordForWord: true },
];
const ITEM = { id: 'i-fridges', groundId: 'g-1', kind: 'milestone', name: 'the fridges', stage: 'Started', ownerParticipantId: 'p-rukia', sourceEntryId: 'l-1', createdAt: new Date('2026-09-28T09:05:00Z'), fields: { _aim: { objectiveId: 'o-fridges' }, Progress: 'So far 5 of the 14 fridges are in.', _from: { Progress: [{ value: 'So far 5 of the 14 fridges are in.', from: { kind: 'a line', entryId: 'l-2' } }] } } };
const besideIt = async (who: readonly [string, string], o: any = FRIDGES) =>
  ((await boardAs({ objectives: [o], items: [ITEM], lines: LINES, recordLines: LINES }, who[0], who[1])).objectives as any[]).flatMap((x) => (x.saidBy ?? []).map((s: any) => s.says)).filter(Boolean);

describe('a person\'s own figure, said without proof, beside the target', () => {
  it('the lead reads whose figure it is and that it is not counted', async () => {
    expect(await besideIt(AMINA)).toEqual(['Rukia Mwangi said on Wednesday 30 September, “So far 5 of the 14 fridges are in.” It is not counted until it is shown.']);
  });
  it('the person reads it as their own', async () => {
    expect(await besideIt(RUKIA)).toEqual(['You said on Wednesday 30 September, “So far 5 of the 14 fridges are in.” It is not counted until it is shown.']);
  });
  it('a colleague reads nothing of it', async () => {
    expect(await besideIt(BARAKA)).toEqual([]);
  });
  it('once proof or the lead puts it on the count, nothing more is said, and words not typed word for word are said without marks', () => {
    const r = { participantId: 'p-b', lineId: 'l', text: 'So far 5 of the 14 are in.', on: new Date('2026-09-30T09:00:00Z') };
    expect(whatTheyReportedBesideTheTarget(r, { name: 'Brian', isYou: false }, 5, new Date('2026-10-02T12:00:00Z'))).toBeNull();
    expect(whatTheyReportedBesideTheTarget(r, { name: 'Brian', isYou: false }, 3, new Date('2026-10-02T12:00:00Z'))).toBe('Brian said on Wednesday 30 September, So far 5 of the 14 are in. It is not counted until it is shown.');
  });
});

/*
 * Fix round 7, H1 (retest 6): the same figure is said on the person's own row, in place of "Brian Okello has none of the 14 fridges yet."
 * beside "Brian Okello reported 5 of the 14" on the same board. One owner of the sentence (whatTheySaidBesideTheTarget), read in both places.
 */
describe('a person\'s own figure on their row of the team', () => {
  it('the lead reads it on the row of the person who said it, and the row never says they have none', async () => {
    const board: any = await boardAs({ objectives: [FRIDGES], items: [ITEM], lines: LINES, recordLines: LINES }, AMINA[0], AMINA[1]);
    const rukia = ((board.eachPerson ?? []) as any[]).find((r) => r.participantId === 'p-rukia');
    expect(rukia?.saidOfTheirTarget).toBe('Rukia Mwangi said on Wednesday 30 September, “So far 5 of the 14 fridges are in.” It is not counted until it is shown.');
  });
});

/* D-02-R28-14. Hamid said "this week we are at 52 so far, last week was 60", and the weekly read "It stayed at 60 this week. The aim has been
   reached." with nothing beside it, because 60 was among his words. Only the figure the account read in his line being the count says nothing. */
describe('a figure said this week beside a count that holds another of its numbers', () => {
  const { whatTheyReportedBesideTheTarget: beside } = require('./what-people-said-against-a-target');
  const NOW = new Date('2027-01-22T12:00:00Z');
  const HAMID = { participantId: 'p-hamid', lineId: 'l-52', text: 'this week we are at 52 so far, last week was 60', on: new Date('2027-01-22T05:10:00Z'), wordForWord: true, figure: 52 };
  it('Hamid\'s 52 is said beside the count of 60', () => {
    expect(beside(HAMID, { name: 'Hamid', isYou: false }, 60, NOW)).toMatch(/^Hamid said on .+, “this week we are at 52 so far, last week was 60\.” It is not counted until it is shown\.$/);
  });
  it('nothing is said once the count is the figure read in his line', () => {
    expect(beside({ ...HAMID, figure: 60 }, { name: 'Hamid', isYou: false }, 60, NOW)).toBeNull();
  });
});
