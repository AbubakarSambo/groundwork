import { factsAbout } from './the-facts-about-a-person';
import { aPersonAsTheWriterReadsIt, thePictureInstruction } from './the-picture-in-plain-sentences';
import { theWholeCheckIn } from './the-whole-check-in-is-read';
import { whenALineWasSaid } from './an-item-and-its-history';
import { theFactSaid, theItemsAsAWriterReadsThem } from '../account/the-facts-said';
import { whereItStandsInWords } from '../conversation/where-the-check-ins-work-stands';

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
/* Changed in the one-source plan, step 4, part 6: where an item stands is the check-in's account's, said by its one renderer. The bank's receipt
   moved 029 to Paid, so the account knows it as shown by a file. */
const asTheAccountSaysIt = (stage: string, files: any[]) => theFactSaid({ fact: 'stands', ref: 'i' }, {
  /* Changed 26 December: the stage beside its sentence, as the account always carries it; the stand is said from the stage (8c8bd0c2a). */
  items: [{ id: 'i', stage, standsSaid: whereItStandsInWords(stage), known: files.length ? 'shown by a file' : 'their word', whose: 'p-musa', files }],
} as any, new Map([['p-musa', 'Participant A']]));
const PAID = asTheAccountSaysIt('Paid', [{ name: 'the bank receipt', isProof: true, takenBack: false }]);
const THE_029 = { kind: 'office item', name: 'IDEC-2026-029', stage: 'Paid', stands: PAID, dueAt: null, fields: { _stages: STAGES }, ownerLabel: 'Participant A' };

const musa = () => factsAbout({
  participantId: 'p-musa', label: 'Participant A', isLead: false,
  said: [
    { text: 'IDEC-2026-029 is still unpaid, 3 invoices are waiting on the bank.', type: 'PROGRESS', session: 2, on: new Date('2026-11-09T10:30:00Z') },
    { text: 'The 029 certificate is held until the bank pays, and 2 more are queued.', type: 'WORRY', session: 2, on: new Date('2026-11-09T10:40:00Z') },
  ],
  targets: [],
}, 4)!;

describe('the facts a finding is written from', () => {
  it('give the day each line was said, not the day its check-in closed', () => {
    expect(whenALineWasSaid({ createdAt: '2026-11-09T10:30:00Z', checkIn: { completedAt: '2026-11-16T18:00:00Z' } }).toISOString()).toBe('2026-11-09T10:30:00.000Z');
    const f = musa();
    expect(f.dayOfWhereTheyAre).toBe('9 November');
    expect(f.dayOfWhatIsInTheWay).toBe('9 November');
  });

  /* Changed for Msingi round 5 (U10): the day a stage was written is not the day it happened, so the stage is given with no day. Changed 24
     December 2026 (one-source plan, step 4): where 029 stands is no longer said in words beside Musa for the writer to copy; the writer is
     handed the check-in's items by id, each as the account says it, and points at it. */
  it('give where 029 stands as the account says it, by its id: last said to be paid, and the bank receipt shows it, with no day', () => {
    const account: any = {
      asOf: new Date('2026-11-30T09:00:00Z'), lines: [], waits: [], targets: [], wall: { whoSeesTargets: 'THEIR_OWN' },
      items: [{ id: 'w-029', name: THE_029.name, kind: 'office item', ownerParticipantId: 'p-musa', whose: 'p-musa', stage: 'Paid', standsSaid: whereItStandsInWords('Paid'), known: 'shown by a file', stood: [],
        due: null, dueSaid: null, details: [], waits: [], cameFrom: null, saidSince: [],
        files: [{ id: 'f', name: 'the bank receipt', isProof: true, takenBack: false, filedBy: 'p-musa', on: new Date('2026-11-28T10:00:00Z'), shows: null }] }],
    };
    const given = JSON.parse(theItemsAsAWriterReadsThem(account, new Map([['p-musa', 'Participant A']])));
    expect(given.items[0]).toMatchObject({ id: 'w-029', name: 'IDEC-2026-029', owner: '[p-musa] Participant A', stands: 'last said to be paid, and the bank receipt shows it', files: [{ name: 'the bank receipt', filedBy: '[p-musa] Participant A' }] });
    expect(JSON.stringify(given)).not.toMatch(/unpaid/);
    /* Where it stands has no day; the day the receipt was filed is the file's own. */
    expect(given.items[0].stands).not.toMatch(/November/);
    expect(given.items[0].files[0].on).toBe('Saturday 28 November');
  });

  it('are handed to the writer as the writer reads them, and the writer is never given "unpaid" as where 029 stands', () => {
    const lines = aPersonAsTheWriterReadsIt(musa(), () => 'Musa Bello');
    const each = lines.split('\n').map((l) => l.trim());
    /* Where it stands is the account's, by id, never in words here (one-source plan, step 4). */
    expect(lines).not.toMatch(/where their items stand/);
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
    expect(block).toContain('- office item: IDEC-2026-029, Participant A\'s, last said to be paid, and the bank receipt shows it');
    expect(block).not.toMatch(/since 28 November|from 9 November/);
    expect(block).toContain('Where an item stands is said as given here, and in the shared picture only as a pointer to it');
  });
});
