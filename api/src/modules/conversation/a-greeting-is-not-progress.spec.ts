import { THE_ASSESSMENT_PROMPT, type TheAssessment } from './the-assessment';
import { theRecordLinesIn } from './the-record-from-the-assessment';

/**
 * A GREETING IS NOT PROGRESS (Msingi round 3, L9).
 *
 * Lerato's voice note of 18 November began "Hi Baraka, it is Lerato. Quick one on Mombasa." and Imani's update began "Hello Baraka.". The
 * record kept "Hi Baraka, it is Lerato." and "Hello Baraka." as PROGRESS lines, said word for word, and Baraka's board listed them beside
 * the work. Both came from the assessment's `people` section: it asked for "each person and organisation mentioned", and the name a
 * message is addressed to read as a mention. The rule that a greeting is nothing to record was already there, under "EVERY MESSAGE IS
 * ACCOUNTED FOR"; the `people` line now agrees with it instead of overriding it.
 */
const LERATOS_NOTE = 'Hi Baraka, it is Lerato. Quick one on Mombasa. The standards people released the scanners this morning, so we collect them Friday. But Owen from Ledgerline says his team cannot come before the 4th of December. They are doing another client, so Mombasa cutover stays on the 4th. Kisumu is running okay. That is all from me.';

const about = { groundId: 'g-ops', checkInId: 'c-lerato-3', participantId: 'p-lerato', who: 'Lerato', isTheLead: false, sessionNumber: 3, endedAt: '2026-11-18T08:45:00Z' };
const theWork = [
  { id: 'w1', words: 'The standards people released the scanners this morning, so we collect them Friday.', from: [1], whoMaySee: 'the people in this check-in' },
  { id: 'w2', words: 'Mombasa cutover stays on the 4th.', from: [1], whoMaySee: 'the people in this check-in' },
  { id: 'w3', words: 'Kisumu is running okay.', from: [1], whoMaySee: 'the people in this check-in' },
];

describe('the assessment is told that who a message is addressed to is not a mention', () => {
  it('the people section says a greeting, a sign-off or saying who is writing is no item, with Lerato\'s and Imani\'s own words', () => {
    expect(THE_ASSESSMENT_PROMPT).toContain('Who a message is addressed to or signed by is not a mention: a greeting, a sign-off or saying who is writing ("Hello Amara.", "Hi Amara, it is Chidi.", "Thanks, Joy") says nothing about the work, so it is no item in any section; only the rest of that message is read for items, and a message that is only that goes in nothingToRecord.');
  });

  it('and it agrees with the rule that a greeting is nothing to record', () => {
    expect(THE_ASSESSMENT_PROMPT).toContain('in `nothingToRecord` when it holds nothing to record (a greeting,');
  });
});

describe('what Baraka\'s record holds from Lerato\'s voice note', () => {
  it('read as the round 3 run read it, the greeting was a line of progress', () => {
    const asRead = { about, messages: [{ n: 1, where: 'check-in', words: LERATOS_NOTE }], workUpdates: theWork, people: [{ id: 'p1', words: 'Hi Baraka, it is Lerato.', from: [1], name: 'Baraka', kind: 'person', whoMaySee: 'the people in this check-in' }] } as unknown as TheAssessment;
    expect(theRecordLinesIn(asRead, () => true).map((l) => l.text)).toContain('Hi Baraka, it is Lerato.');
  });

  it('read as the assessment is now told, the record holds the work and nothing else', () => {
    const asToldNow = { about, messages: [{ n: 1, where: 'check-in', words: LERATOS_NOTE }], workUpdates: theWork, people: [{ id: 'p1', words: 'Owen from Ledgerline says his team cannot come before the 4th of December.', from: [1], name: 'Owen', kind: 'person', organisation: 'Ledgerline', whoMaySee: 'the people in this check-in' }] } as unknown as TheAssessment;
    const lines = theRecordLinesIn(asToldNow, () => true).map((l) => [l.type, l.text]);
    expect(lines).toEqual([
      ['PROGRESS', 'The standards people released the scanners this morning, so we collect them Friday.'],
      ['PROGRESS', 'Mombasa cutover stays on the 4th.'],
      ['PROGRESS', 'Kisumu is running okay.'],
      ['PROGRESS', 'Owen from Ledgerline says his team cannot come before the 4th of December.'],
    ]);
    expect(lines.flat().join(' ')).not.toMatch(/Hi Baraka|Hello Baraka/);
  });
});
