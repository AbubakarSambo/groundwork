import { type TheAssessment } from './the-assessment';
import { theRecordLinesIn } from './the-record-from-the-assessment';

/**
 * A QUESTION STILL OPEN IS NOT PROGRESS (20-day run, retest 7, D-12-R3-02).
 *
 * Peter Langat ended his S3-12 check-in with "That is all I have for today, thank you." The assessment kept it as the words of a question
 * still open (which parts of the repair, the inspection and the bank account are his), and the record wrote it as a line of progress, so
 * Lilian's board listed his goodbye under Who owns what as "progress Peter Langat reported". What is still open is a question to ask: its
 * words only show where it came from, and they put no line on the record. Words it points at that say something stay, from the section
 * that reads them.
 */
const about = { groundId: 'g-s312', checkInId: 'c-peter-1', participantId: 'p-peter', who: 'Peter Langat', isTheLead: false, sessionNumber: 1, endedAt: '2027-01-14T22:47:16Z' };
const PETERS_ACCOUNT = 'The committee has not opened the bank account, the chairman is still waiting for the ID copies from two members.';
const PETERS_GOODBYE = 'That is all I have for today, thank you.';

const asRead = {
  about,
  messages: [{ n: 1, where: 'check-in', words: PETERS_ACCOUNT }, { n: 3, where: 'check-in', words: PETERS_GOODBYE }],
  claims: [{ id: 'c1', words: PETERS_ACCOUNT, from: [1], proof: 'said', whoMaySee: 'the people in this check-in' }],
  stillOpen: [
    { id: 's0', words: PETERS_GOODBYE, from: [3], question: 'Between fixing the leaking tap stand at Chemka 2, inspecting Chemka 4, and following up on the committee bank account, which parts belong to Peter?', whoMaySee: 'the people in this check-in' },
    { id: 's1', words: PETERS_ACCOUNT, from: [1], question: 'Has Peter checked the latest status of the bank account?', whoMaySee: 'the people in this check-in' },
  ],
} as unknown as TheAssessment;

describe("what Lilian's board holds from Peter's check-in", () => {
  const lines = theRecordLinesIn(asRead, () => true);

  it('his account of the bank is a line of what he said', () => {
    expect(lines.map((l) => [l.type, l.text])).toEqual([['PROGRESS', PETERS_ACCOUNT]]);
  });

  it('his goodbye, the words of a question still open, is no line on the record', () => {
    expect(lines.map((l) => l.text).join(' ')).not.toContain('That is all I have for today');
  });
});
