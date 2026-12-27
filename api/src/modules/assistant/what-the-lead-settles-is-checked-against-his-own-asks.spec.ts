import { CORRECTION_REPLY_PROMPT } from './the-reply-to-a-correction';
import { theCorrectionAsked, theVerdictMadeSafe, type WhatTheRecordHolds } from './a-correction-is-checked-like-a-claim';

/**
 * WHAT THE LEAD SETTLES IS CHECKED AGAINST WHAT HIS OWN CHECK-INS STILL ASK (channels month, run 11, R11-25). Amani runs the Monday check-in,
 * and "Faith's waiver is settled, no need to keep asking" had nothing in his record to close: the question Groundwork meant to ask Faith and
 * the proof it still wanted were not in it. They are now, by id, with the plain instruction that his word settles them, and only those ids
 * can be settled, and only when the verdict is backed.
 */
const RECORD: WhatTheRecordHolds = {
  promises: [], lines: [], numbers: [], documents: [], firstName: 'Amani',
  asks: [{ id: 'ci-faith-3#r1.stillOpen.0', who: 'Faith Wambui', checkIn: 'Monday department updates', says: 'Groundwork means to ask "Can you share a list or message from Amani showing the 38 reconnection fee waivers?"' }],
};

describe('the asks of the check-ins he runs', () => {
  it('are handed to the model with the instruction that his word settles them', () => {
    const asked = theCorrectionAsked("Faith's waiver is settled, so no need to keep asking about it.", RECORD);
    expect(asked).toContain('When they say one is settled, or not to be asked any more, that is their decision and it is backed');
    /* R12-15: the reply says what was done, never "You run the Monday check-in, so ...". Changed 22 December (BB4, D-02-R22-01): the reply is
       written after the writes, so this is said to the step that writes it (the-reply-to-a-correction.ts), not to the check. */
    expect(CORRECTION_REPLY_PROMPT).toContain('Never thank them for an instruction of their own.');
    /* Changed 28 December (retest 37, D-03-R37-06): what was written is said once for each thing they said, not row by row. */
    expect(CORRECTION_REPLY_PROMPT).toContain('Say what was written once for each thing they told you, naming the check-in it went into');
    expect(CORRECTION_REPLY_PROMPT).toContain('Say nothing else changed.');
    expect(asked).not.toContain('They run these check-ins, so');
    expect(asked).toContain('- ci-faith-3#r1.stillOpen.0: Faith Wambui, in Monday department updates: Groundwork means to ask');
  });

  it('only an id he was handed is settled, and only on a backed verdict', () => {
    const backed = theVerdictMadeSafe({ verdict: 'backed', found: 'It is settled.', settled: ['ci-faith-3#r1.stillOpen.0', 'ci-other#x'] }, RECORD);
    expect(backed?.settled).toEqual(['ci-faith-3#r1.stillOpen.0']);
    const unclear = theVerdictMadeSafe({ verdict: 'unclear', found: 'Which one do you mean?', settled: ['ci-faith-3#r1.stillOpen.0'] }, RECORD);
    expect(unclear?.settled).toEqual([]);
  });
});
