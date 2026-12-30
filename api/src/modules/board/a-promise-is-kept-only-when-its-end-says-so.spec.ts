import { thePersonsRecord } from './the-persons-record';
import { theRecordInWords } from './the-persons-record-in-words';

/**
 * A PROMISE IS KEPT ONLY WHEN ITS OWN END SAYS SO (20-day run, retest 21, D-02-R21-03 and D-03-R21-01).
 *
 * The D2U2 board said "Musa kept two of the two promises that came due", and the R8-03 board "Moses kept the one promise ... done by Saturday
 * 16 January", while both promises were open on their rows, Blockers said the PDF was still waiting on Musa, and Ask said Moses had not
 * finished the other nine tanks. The person's record counted a promise kept whenever a line seemed to say so, a second owner of "done"
 * beside the promise's own end. Now only the promise's stored end, written by its one writer, keeps it.
 */
const d = (s: string) => new Date(s);
const NOW = d('2027-01-19T06:00:00Z');
const MOSES = {
  id: 'c-tanks', participantId: 'p-moses', text: 'I will do three a week from now, so the other 9 should be finished', whenSaid: null, explicit: true,
  createdAt: d('2027-01-16T05:00:00Z'), status: 'UNKNOWN', settledAt: null,
};
const HIS_LINE = { id: 'l-six', checkInId: 'k1', sessionNumber: 1, type: 'PROGRESS', text: 'Six of the fifteen tanks are repaired and holding water. I will do three a week from now, so the other 9 should be finished.', createdAt: d('2027-01-16T05:00:00Z'), mark: null, proved: null, documentBehind: null, standing: 'said', aboutParticipantId: null };

const theRecordOf = (commitment: any) => thePersonsRecord({
  participantId: 'p-moses', now: NOW, zone: 'Africa/Kampala', sales: false, daily: null, beingRead: new Set<string>(),
  checkIns: [{ id: 'k1', sessionNumber: 1, status: 'COMPLETED', availableFrom: null, createdAt: d('2027-01-16T04:00:00Z'), completedAt: d('2027-01-16T05:10:00Z'), specificityLevel: 'specific', _count: { turns: 3 } }],
  theirTurns: [], lines: [HIS_LINE], items: [], commitments: [commitment], blockers: [], codes: [], ourTurns: [],
} as any);
const thePromisesAsPatrickReadsThem = (commitment: any) =>
  (theRecordInWords(theRecordOf(commitment), [], { self: false, firstName: 'Moses' }, 'Kakumiro water tank repairs') as any).parts.find((p: any) => p.key === 'promises');

describe('Moses\'s promise about the other nine tanks, as Patrick reads it', () => {
  it('open on its row, it is never read as kept, whatever a line beside it says', () => {
    const r = theRecordOf(MOSES);
    expect(r.promises.map((p) => p.outcome)).toEqual(['open']);
    expect(r.summary.keptOnTime + r.summary.keptLate).toBe(0);
    expect(JSON.stringify(thePromisesAsPatrickReadsThem(MOSES) ?? {})).not.toMatch(/kept/);
  });

  it('done on its row, it is kept, on the day its end was written', () => {
    const done = { ...MOSES, status: 'DONE', settledAt: d('2027-01-18T09:00:00Z') };
    const r = theRecordOf(done);
    expect(r.promises.map((p) => [p.outcome, p.keptOn])).toEqual([['kept on time', 'Monday 18 January']]);
  });
});
