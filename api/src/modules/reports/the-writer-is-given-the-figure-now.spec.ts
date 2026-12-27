import { theFactsIn, aFactAsALine } from '../conversation/the-facts-on-record';
import { withWhatACorrectionSettled, theCorrectionsByALaterWord } from './a-correction-is-their-latest-word';

/**
 * D2U2, FIX PLAN 18, X3 (D-02-R14-09). Achieng said "Hamid is on 58 containers.", then "Hamid has hit all 60 containers.", and the record's
 * writer marked the first line replaced. Her check-in's assessment still read the change as "was 58 containers, now 60 containers", and that
 * reading went to the report writer beside the 60 line, so Hamid's row, the summary, the quick read and the judgement set 58 against 60.
 */
const ACHIENG = 'p-achieng';
const HAMID = 'p-hamid';
const assessment: any = {
  about: { checkInId: 'ci-10', groundId: 'g', participantId: ACHIENG, who: 'Achieng Oduya', isTheLead: true, sessionNumber: 2, endedAt: '2027-01-16T09:05:00Z' },
  messages: [],
  comparedWithLastTime: {
    figuresChanged: [{ id: 'f1', words: 'Hamid has hit all 60 containers.', what: 'sealed containers', before: '58 containers', now: '60 containers', whoMaySee: 'the people in this check-in', from: [] }],
  },
};

describe('the report writer is given the figure as it is now, never the one its sayer replaced', () => {
  it('Achieng replaced her 58 with her own 60: the writer reads 60 and no "was 58"', () => {
    const [fact] = theFactsIn(assessment, { kind: 'everybody in the check-in' }, 'THEIR_OWN', [58]);
    const line = aFactAsALine(fact, () => 'Saturday 16 January');
    expect(line).toContain('Hamid has hit all 60 containers.');
    expect(line).toContain('now 60 containers');
    expect(line).not.toMatch(/\b58\b/);
  });
  it('a change nobody corrected still says what it was', () => {
    const [fact] = theFactsIn(assessment, { kind: 'everybody in the check-in' }, 'THEIR_OWN', []);
    expect(fact.detail).toBe('sealed containers, was 58 containers, now 60 containers');
  });
});

describe('a report written before this is served with nothing that stands on the 58', () => {
  const corrections = theCorrectionsByALaterWord([
    { participantId: ACHIENG, text: 'Hamid is on 58 containers.', replacedAt: new Date('2027-01-17T16:03:24Z') },
    { participantId: ACHIENG, text: 'Hamid has hit all 60 containers.', replacedAt: null },
    { participantId: HAMID, text: 'The last truck went through the gate on Wednesday 13 January, so it is 60.', replacedAt: null },
  ]);
  const stored = {
    latestSummary: 'In the week of 11 January, you reported 58 sealed containers and Hamid Qureshi reported 60. Wairimu Kamau logged the plug trips.',
    people: [{ participantId: HAMID, says: 'Hamid Qureshi reported 60 sealed containers at Kitengela, which differs from the 58 sealed containers you reported. He says the season quota is closed.' }],
    theJudgement: { whatToDo: [{ move: 'The difference between 58 containers reported by you and 60 reported by Hamid Qureshi needs checking before closing the 26 March target.' }, { move: 'Ask Wairimu Kamau to log the plug trips.' }] },
  };
  it('every part reads only what is true now, and the rest stays word for word', () => {
    const { report } = withWhatACorrectionSettled(stored, corrections, () => null);
    expect(JSON.stringify(report)).not.toMatch(/\b58\b/);
    expect(report.latestSummary).toBe('Wairimu Kamau logged the plug trips.');
    expect(report.people[0].says).toBe('He says the season quota is closed.');
    expect(report.theJudgement.whatToDo.map((x: any) => x.move)).toEqual(['Ask Wairimu Kamau to log the plug trips.']);
  });
});
