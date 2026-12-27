import { theCarriedMessage, theCarrySaidBack, whatWasDoneWithTheCarry } from './a-message-is-carried';
import { CHECK_IN_SETUP_SCHEMA, NOTHING_YET, theModelsTurn } from './a-check-in-set-up-by-talking';
import { CORRECTION_PROMPT } from './a-correction-is-checked-like-a-claim';
import { CORRECTION_REPLY_PROMPT } from './the-reply-to-a-correction';
import { YOUR_COMMITMENTS_SOURCE, YOUR_TO_DOS_SOURCE, WHAT_NEEDS_YOU_SOURCE, aCheckInSource, aReportSource } from './a-source-says-where-it-came-from';

/**
 * CHANNELS MONTH, RUN 14: what Amani, Joseph and Halima read, from the record of what they were sent (tests/channels-eval/evidence/month/run-14).
 */

describe('R14-4: a carried message is quoted only when the words are his, word for word', () => {
  const changed = 'Approve the 84,000 for the pickup. You can pay it today.';
  it('Amani reads what went to Zawadi with no quote marks round words I changed', () => {
    const said = whatWasDoneWithTheCarry({ went: 'email' } as any, { to: 'Zawadi', share: false, n: 0, words: changed, exact: false });
    expect(said).toContain('I have sent Zawadi this summary of your message by email. Approve the 84,000 for the pickup. You can pay it today.');
    expect(said).not.toMatch(/[“”"]/);
  });
  it('his exact words keep their quote marks', () => {
    const said = whatWasDoneWithTheCarry({ went: 'email' } as any, { to: 'Zawadi', share: false, n: 0, words: 'Zawadi can pay it today.', exact: true });
    expect(said).toContain('I have sent Zawadi your message by email, as you wrote it. “Zawadi can pay it today.”');
  });
  it('Zawadi, and the say-back before it goes, read changed words without quote marks too', () => {
    const toZawadi = theCarriedMessage({ toFirst: 'Zawadi', fromFirst: 'Amani', words: changed, lines: [], share: false, link: null, exact: false });
    expect(toZawadi).toContain('Zawadi, Amani asked me to pass this to you. This is my summary of what Amani said. Approve the 84,000 for the pickup. You can pay it today.');
    expect(toZawadi).not.toMatch(/[“”"]/);
    const back = theCarrySaidBack({ first: 'Amani', to: 'Zawadi', words: changed, lines: [], share: false, exact: false });
    expect(back).toBe('Amani, I will send Zawadi this summary of your message. Approve the 84,000 for the pickup. You can pay it today. Shall I send it?');
  });
});

describe('R14-6: an answer from the record carries no line saying where it came from', () => {
  it('no source has a sentence to put under an answer, only the link', () => {
    const all = [YOUR_COMMITMENTS_SOURCE, YOUR_TO_DOS_SOURCE, WHAT_NEEDS_YOU_SOURCE,
      aCheckInSource({ whose: 'Femi', on: new Date('2026-09-24T09:00:00Z'), label: 'Sales team, Q3', groundId: 'g1', sessionNumber: 2 }),
      aReportSource({ on: null, label: 'Sales team, Q3', groundId: 'g1' })];
    for (const s of all) {
      expect(s).not.toHaveProperty('says');
      expect(JSON.stringify(s)).not.toMatch(/This is (?:from|about)/);
    }
  });
});

describe('R14-2: the department the lead names at set-up is kept for the person', () => {
  it('"Field operations is Joseph Kirui" keeps field operations as Joseph\'s department', () => {
    expect((CHECK_IN_SETUP_SCHEMA as any).input_schema.properties.newCheckIns.items.properties.people.items.properties.department).toBeDefined();
    const message = 'Field operations is Joseph Kirui +254711200021, customer care is Faith Mwende +254711200004.';
    const turn = theModelsTurn({
      reply: 'Shall I open it?',
      newCheckIns: [{ updatesOn: 'what each department achieved', cadence: 'WEEKLY', people: [
        { name: 'Joseph Kirui', phone: '+254711200021', department: 'field operations' },
        { name: 'Faith Mwende', phone: '+254711200004', department: 'customer care' },
      ] }],
    }, NOTHING_YET, [], 'me', message);
    expect(turn?.so.newOnes[0].people.map((p) => [p.name, p.department])).toEqual([['Joseph Kirui', 'field operations'], ['Faith Mwende', 'customer care']]);
  });
});

describe('R14-3: a correction that holds says what was checked and what changed', () => {
  /* Changed 23 December 2026 (BB4, e7aec11cc, retest 22: D-02-R21-01): the check says only what it found; what changed is said by the reply,
     written after the writes from the rows that were written, so nothing is said to have changed that was not. Both halves are held here. */
  it('the checker names what it found and never that anything changed; the reply names each change written, never only that it is put right', () => {
    expect(CORRECTION_PROMPT).not.toMatch(/what said otherwise is put right/);
    expect(CORRECTION_PROMPT).toContain('in found, say what came and when ("Your routes file came in on Monday 25 January at 6:20 in the evening.")');
    expect(CORRECTION_PROMPT).toContain('So found says only what the record shows: never that anything was or will be changed');
    /* Changed 28 December (retest 37, D-03-R37-06): what was written is still named, once for each thing they said, not row by row. */
    expect(CORRECTION_REPLY_PROMPT).toContain('Say what was written once for each thing they told you, naming the check-in it went into');
    expect(CORRECTION_REPLY_PROMPT).toContain('Never say anything was noted, marked, settled, ended, updated, kept, closed or put right unless it is one of the changes written.');
  });
});
