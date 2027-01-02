import { withHowItsPromiseEnded, howEachPromiseEnded, withoutANextStepThatEnded, theLineThenItsReadingThenItsEnd } from './a-promise-line-carries-how-it-ended';
import { factsAbout } from './the-facts-about-a-person';
import { theirWholeRecord } from './the-picture-in-plain-sentences';
import { theWholeCheckIn } from './the-whole-check-in-is-read';
import { theNextStepTheyGave } from '../board/what-happens-next-to-a-record';
import { theFingerprints } from '../account/the-record-changed';

/** The cold room's account, as much of it as the story's fingerprint reads. */
const anAccount = (o: { promises?: any[]; lines?: any[] } = {}) => theFingerprints({ items: [], lines: o.lines ?? [], waits: [], promises: o.promises ?? [], targets: [], checkIn: { round: null, answered: 0 }, people: [], documents: [] } as any).story;

/**
 * RETEST 20, D-02-R14-07. Wairimu promised in the cold room check-in "I'll tell her myself" (the Powerline genset service date). She told
 * Achieng in another check-in, and the promise was settled DONE, yet the cold room's summary still said "so Wairimu needs to give you that
 * service date" and her row "promised to give you the Tuesday 12 January service date directly". The line the report is written from now
 * carries the promise's end, and a promise that ends after the report was written makes the report due to be written again.
 */
const LINE = { id: 'l-tell', text: "I'll tell her myself." };
const SETTLED = new Date('2027-01-16T12:00:00Z');

describe('a promise that has ended reaches the report with its end (D-02-R14-07)', () => {
  it('the line of a promise done says so, with the day, for the synthesis to read', () => {
    const read = withHowItsPromiseEnded<typeof LINE>([{ recordEntryId: 'l-tell', status: 'DONE', settledAt: SETTLED }])(LINE);
    console.log(`THE SYNTHESIS READS\n${read.text}`);
    expect(read.text).toBe("I'll tell her myself. [This promise has since been done on 16 January 2027, so it is no longer owed.]");
  });

  it('a promise not done says that, and an open promise or another line is read as it was', () => {
    expect(withHowItsPromiseEnded<typeof LINE>([{ recordEntryId: 'l-tell', status: 'NOT_DONE', settledAt: SETTLED }])(LINE).text)
      .toBe("I'll tell her myself. [This promise was settled as not done on 16 January 2027.]");
    /* Where nobody gave the day, the day it was told is not said as the day it was done (2 January 2027). */
    expect(withHowItsPromiseEnded<typeof LINE>([{ recordEntryId: 'l-tell', status: 'DONE', settledAt: new Date('2027-01-16T05:07:30Z') }])(LINE).text)
      .toBe("I'll tell her myself. [This promise has since been done, so it is no longer owed.]");
    expect(withHowItsPromiseEnded<typeof LINE>([{ recordEntryId: 'l-tell', status: 'UNKNOWN', settledAt: null }])(LINE)).toBe(LINE);
    expect(withHowItsPromiseEnded<typeof LINE>([{ recordEntryId: 'l-other', status: 'DONE', settledAt: SETTLED }])(LINE)).toBe(LINE);
  });

  /* Changed 24 December (one-source plan, step 3): the report is due again when the record it was written from moved, by its story's fingerprint
     (account/the-record-changed.ts), not by comparing when the promise's row changed with the report's stamp; those stamps are gone. */
  it('a promise that ends, or is called off, moves the story\'s fingerprint, so the report is written again; nothing else moving leaves it', () => {
    const open = anAccount({ promises: [{ id: 'pr-genset', status: 'UNKNOWN' }] });
    expect(anAccount({ promises: [{ id: 'pr-genset', status: 'DONE' }] })).not.toBe(open);
    expect(anAccount({ promises: [{ id: 'pr-genset', status: 'DROPPED' }] })).not.toBe(open);
    expect(anAccount({ promises: [{ id: 'pr-genset', status: 'UNKNOWN' }] })).toBe(open);
  });
});

/**
 * RETEST 20, D-12-R20-01. Mercy withdrew her Cooperative Bank letters through Ask at 19:28, and ten of her lines were disputed; S3-12's
 * report, written at 15:55, still said those documents backed the account and told Lilian to ask her where the letter came from. A line
 * the report read that is disputed or replaced since makes it due again, by whatever path the change came; one changed before the read is
 * in its stamp, so the hourly catch-up does not write it again and again.
 */
describe('a line disputed or replaced since the report was written makes it due again (D-12-R20-01)', () => {
  /* Changed 24 December (one-source plan, step 3): by the story's fingerprint, as above. A disputed line is not a line said, so it leaves the account. */
  const LETTER = { id: 'l-letter', text: 'The Cooperative Bank letter confirms the group account.', standing: 'proved' };

  it('Mercy disowning her letters after the report was written makes S3-12\'s report due, and a line proved since does too', () => {
    const written = anAccount({ lines: [LETTER] });
    expect(anAccount({ lines: [] })).not.toBe(written);
    expect(anAccount({ lines: [{ ...LETTER, standing: 'said' }] })).not.toBe(written);
    expect(anAccount({ lines: [LETTER] })).toBe(written);
  });
});

/**
 * RETEST 22, D-02-R14-07 (still). After the line carried its end, the cold room's report, rebuilt on 35, still said in In short and Over time
 * "Participant A should give the initiator that Tuesday 12 January service date" and "promised to tell the initiator the Tuesday 12 January
 * service date", and the genset incident's Next said "Wairimu Kamau will tell Achieng Oduya the exact date of the genset service", while
 * promise 6eb3697c was DONE and the same report's agreements said she gave it on 16 January. Each writer's input, rendered with the promise
 * done, now reads it as given: the picture writer's (the end was a bracket the line cleaner took off, and the reading came after it), the
 * synthesis's line (the reading after the end), and the item's next step (kept from the promise line) that the board, both report writers
 * and the risk writer read.
 */
describe('every writer of the cold room report reads the genset date promise as given (D-02-R14-07, retest 22)', () => {
  const DONE = [{ recordEntryId: 'dd32c25f', status: 'DONE', settledAt: SETTLED }];
  const READING = 'Wairimu will tell Achieng the Tuesday 12 January Powerline backup genset service date herself.';
  const GENSET = { id: 'genset', kind: 'incident', name: 'genset', stage: null, dueAt: null, ownerLabel: 'Participant A', sourceEntryId: 'dd32c25f',
    fields: { 'Where it stands': 'The backup genset did not start even though Powerline serviced it on Tuesday 12 January and it should have kicked in.', 'Next step': 'Wairimu Kamau will tell Achieng Oduya the exact date of the genset service.' } };

  it('the picture writer (In short, Over time, her paragraph) reads her line, its reading, and then that it was done', () => {
    const facts = factsAbout({ participantId: 'p-wairimu', label: 'Participant A', isLead: false, targets: [], said: [
      { text: "I'll tell her myself.", type: 'COMMITMENT', session: 1, on: new Date('2027-01-16T05:03:34Z'), standing: 'said', reading: READING, ended: howEachPromiseEnded(DONE)('dd32c25f') },
    ] }, 1)!;
    const read = theirWholeRecord(facts).join('\n');
    console.log(`THE PICTURE WRITER READS\n${read}`);
    expect(read).toContain(`"I'll tell her myself", their word, read as ${READING.replace(/\.$/, '')}. This promise has since been done on 16 January 2027, so it is no longer owed.`);
  });

  it('the synthesis reads the reading of the line before the promise\'s end', () => {
    const end = howEachPromiseEnded(DONE)('dd32c25f');
    const text = withHowItsPromiseEnded<{ id: string; text: string }>(DONE)({ id: 'dd32c25f', text: "I'll tell her myself." }).text;
    const line = theLineThenItsReadingThenItsEnd(text, ` (${READING})`, end);
    console.log(`THE SYNTHESIS READS\n${line}`);
    expect(line).toBe(`I'll tell her myself. (${READING}) [This promise has since been done on 16 January 2027, so it is no longer owed.]`);
    expect(theLineThenItsReadingThenItsEnd("Nothing was promised here.", ' (a reading)', null)).toBe('Nothing was promised here. (a reading)');
  });

  it('the genset incident keeps no next step from a promise that was done, so the board says nobody has said one and no writer reads it', () => {
    const item = withoutANextStepThatEnded<typeof GENSET>(DONE)(GENSET);
    const board = theNextStepTheyGave(item.fields as any);
    const report = theWholeCheckIn([{ ...item, stands: null }], { brief: null }, 1);
    console.log(`THE ITEMS THE REPORT WRITERS READ\n${report.split('\n')[1]}\nTHE BOARD'S NEXT: ${board?.next ?? 'Nobody has said what happens next.'}`);
    expect(board).toBeNull();
    expect(report).not.toContain('will tell');
    expect(report).toContain('Where it stands The backup genset did not start');
    /* Open, its step stands; another line's promise leaves it alone. */
    expect(withoutANextStepThatEnded<typeof GENSET>([{ recordEntryId: 'dd32c25f', status: 'UNKNOWN', settledAt: null }])(GENSET)).toBe(GENSET);
    expect(withoutANextStepThatEnded<typeof GENSET>([{ recordEntryId: 'other', status: 'DONE', settledAt: SETTLED }])(GENSET)).toBe(GENSET);
    expect(theNextStepTheyGave(GENSET.fields as any)?.next).toBe('Wairimu Kamau will tell Achieng Oduya the exact date of the genset service.');
  });
});
