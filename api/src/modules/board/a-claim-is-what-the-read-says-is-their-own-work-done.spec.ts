import { thePersonsRecord, type ThePersonsInputs } from './the-persons-record';
import { theRecordInWords } from './the-persons-record-in-words';

/**
 * A LINE CLAIMS SOMETHING DONE ONLY WHERE THE READ SAYS SO (retest 26, D-02-R26-02).
 *
 * On the D2U2 board, Your team, Achieng read: "Joy said once that something was sold, paid or signed, and nothing on file shows it yet." Joy's
 * line was "Doing well is everyone paid right and on time and the papers there when audit asks.", what doing well means to her, which the read
 * kept under the people she named and never as a claim. The word "paid" made it one. Whether a line is a claim of their own work done is the
 * read's (`whatItIs`, read back as `isWork`).
 */
const JOY = 'p-joy';
const at = (s: string) => new Date(s);
const LINE = 'Doing well is everyone paid right and on time and the papers there when audit asks.';
const inputs = (theirOwnWorkDone: { checkInId: string; words: string }[]): ThePersonsInputs => ({
  participantId: JOY, now: at('2027-01-21T16:00:00Z'), zone: 'Africa/Nairobi', sales: false, beingRead: new Set<string>(),
  checkIns: [{ id: 'c1', sessionNumber: 1, status: 'COMPLETED', availableFrom: at('2027-01-15T05:00:00Z'), createdAt: at('2027-01-15T05:00:00Z'), completedAt: at('2027-01-15T09:00:00Z'), specificityLevel: 'specific', _count: { turns: 1 } }] as any,
  lines: [{ id: 'l1', checkInId: 'c1', sessionNumber: 1, type: 'PROGRESS', text: LINE, createdAt: at('2027-01-15T09:00:00Z'), mark: 'said' }],
  items: [], commitments: [], blockers: [], codes: [], ourTurns: [], theirTurns: [], settled: [], theirOwnWorkDone,
});
const whatAchiengReads = (own: { checkInId: string; words: string }[]) =>
  theRecordInWords(thePersonsRecord(inputs(own)), [], { self: false, firstName: 'Joy' }, 'D2U2 Kitengela yard').parts.map((p) => p.says).join(' ');

describe('Joy\'s record, as Achieng, who runs the check-in, reads it', () => {
  it('a line the read did not hold as a claim says nothing was sold, paid or signed', () => {
    expect(thePersonsRecord(inputs([])).claims).toEqual([]);
    expect(whatAchiengReads([])).not.toMatch(/sold, paid or signed/);
  });

  it('a payment the read holds as her own work done is still said, with what shows it', () => {
    const said = whatAchiengReads([{ checkInId: 'c1', words: 'The March payroll was paid on Friday.' }]);
    expect(said).not.toMatch(/sold, paid or signed/);
    const paid = thePersonsRecord({ ...inputs([{ checkInId: 'c1', words: 'The March payroll was paid on Friday.' }]), lines: [{ id: 'l2', checkInId: 'c1', sessionNumber: 1, type: 'PROGRESS', text: 'The March payroll was paid on Friday.', createdAt: at('2027-01-15T09:00:00Z'), mark: 'said' }] });
    expect(paid.claims).toHaveLength(1);
    expect(theRecordInWords(paid, [], { self: false, firstName: 'Joy' }, 'D2U2 Kitengela yard').parts.find((p) => p.key === 'claims')?.says)
      .toBe('Joy said once that something was sold, paid or signed, and nothing on file shows it yet.');
  });
});
