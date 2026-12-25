import { factsAbout } from './the-facts-about-a-person';
import { factsAsLines, thePictureInstruction } from './the-picture-in-plain-sentences';
import { theWholeCheckIn } from './the-whole-check-in-is-read';
import { anItemWithItsHistory, whenALineWasSaid } from './an-item-and-its-history';

/**
 * A FINDING COMES FROM THE ITEMS AND THEIR HISTORY, AND SAYS WHEN THINGS WERE SAID (Halden round 3, group 15; R76, scoring-c).
 *
 * The IDEC report of 30 November said 029 was unpaid. Musa said so on 9 November; on 28 November the bank's receipt moved IDEC-2026-029 to
 * Paid. And it quoted old words as if they were said in the week of 16 November, because a line's week was the day its check-in closed.
 * The writer of the findings (the picture) and the synthesis read what is checked here: where each item stands, from the item and its
 * history and nothing else, and each thing a person said as what they said, on the day they said it. The wording itself is the model's,
 * so a real run shows the finding a person reads; this checks every fact the writer is handed for it, and the instruction that goes with
 * them. Changed in the group 15 review: the hint "SINCE THEY SAID THAT, THE RECORD SHOWS" laid over the latest stand is gone, and so is the
 * stand as "the latest thing they reported"; where an item stands is the record's line for it, first.
 */
const STAGES = [
  { stage: 'Waiting on someone else', on: '2026-11-09T11:00:00.000Z', by: 'check-in' },
  { stage: 'Paid', on: '2026-11-28T10:00:00.000Z', by: 'document' },
];
const THE_029 = { kind: 'office item', name: 'IDEC-2026-029', stage: 'Paid', dueAt: null, fields: { _stages: STAGES }, ownerLabel: 'Participant A' };

const musa = () => factsAbout({
  participantId: 'p-musa', label: 'Participant A', isLead: false,
  said: [
    { text: 'IDEC-2026-029 is still unpaid, 3 invoices are waiting on the bank.', type: 'PROGRESS', session: 2, on: new Date('2026-11-09T10:30:00Z') },
    { text: 'The 029 certificate is held until the bank pays, and 2 more are queued.', type: 'WORRY', session: 2, on: new Date('2026-11-09T10:40:00Z') },
  ],
  targets: [],
  items: [anItemWithItsHistory(THE_029)],
}, 4)!;

describe('the facts a finding is written from', () => {
  it('give the day each line was said, not the day its check-in closed', () => {
    expect(whenALineWasSaid({ createdAt: '2026-11-09T10:30:00Z', checkIn: { completedAt: '2026-11-16T18:00:00Z' } }).toISOString()).toBe('2026-11-09T10:30:00.000Z');
    const f = musa();
    expect(f.dayOfWhereTheyAre).toBe('9 November');
    expect(f.dayOfWhatIsInTheWay).toBe('9 November');
  });

  /* Changed for Msingi round 5 (U10): the day a stage was written is not the day it happened, so the stage is given with no day. */
  it('give where 029 stands from the item and its history: Paid, and before that waiting on somebody else to act, with no day', () => {
    const f = musa();
    expect(f.whereTheirItemsStand).toEqual(['IDEC-2026-029 is Paid, and before that waiting on somebody else to act']);
  });

  it('give an item with no history kept as its stage alone, and an item they did not name after the ones they did', () => {
    const f = factsAbout({
      participantId: 'p-musa', label: 'Participant A', isLead: false,
      said: [{ text: 'The Form M for the pumps is with the bank.', type: 'PROGRESS', session: 2, on: new Date('2026-11-09T10:30:00Z') }],
      targets: [],
      items: [anItemWithItsHistory(THE_029), anItemWithItsHistory({ name: 'Form M for the pumps', stage: 'With the bank', fields: {} })],
    }, 4)!;
    expect(f.whereTheirItemsStand).toEqual(['Form M for the pumps is With the bank', 'IDEC-2026-029 is Paid, and before that waiting on somebody else to act']);
  });

  it('are handed to the writer as the writer reads them, and the writer is never given "unpaid" as where 029 stands', () => {
    const lines = factsAsLines(musa(), () => 'Musa Bello');
    const each = lines.split('\n').map((l) => l.trim());
    /* Where it stands comes first, from the record. */
    expect(each[1]).toBe('where their items stand now, from the record: IDEC-2026-029 is Paid, and before that waiting on somebody else to act');
    /* What Musa said is only what he said, on its day. */
    expect(lines).toContain('what they said on 9 November, in their words: "IDEC-2026-029 is still unpaid, 3 invoices are waiting on the bank"');
    expect(lines).toContain('what they named as being in the way on 9 November, in their words: "The 029 certificate is held until the bank pays, and 2 more are queued"');
    /* Every line that says where something stands or is now says Paid, and the only "unpaid" is inside Musa's own words of 9 November. */
    for (const l of each.filter((x) => /stand|\bnow\b|latest/i.test(x))) expect(l).not.toMatch(/unpaid/i);
    /* Changed for Msingi round 5 (R5-7): everything Musa said is also given, each line with its day, so "unpaid" is in his 9 November words twice. */
    for (const l of each.filter((x) => /unpaid/i.test(x))) expect(l).toMatch(/^(what they said on 9 November, in their words: "|on 9 November, ")/);
    expect(lines).not.toMatch(/latest thing they reported|SINCE THEY SAID THAT|in the week of 16 November/);
  });

  it('come with an instruction to say the day and where the item stands now', () => {
    const said = thePictureInstruction({ peopleAnswered: 2, peopleExpected: 3, differenceTopics: [], aboutOnePerson: false });
    expect(said).toContain('WHEN IT WAS SAID, AND WHERE IT STANDS NOW.');
    expect(said).toContain('never the stage they gave then');
  });

  it('and the synthesis reads each item with where it stands, and no day the row moved', () => {
    const block = theWholeCheckIn([THE_029 as any], { brief: null }, 4);
    expect(block).toContain('- office item: IDEC-2026-029, Participant A\'s, Paid, and before that waiting on somebody else to act');
    expect(block).not.toMatch(/since 28 November|from 9 November/);
    expect(block).toContain('never an older stage somebody said before it moved');
  });
});
