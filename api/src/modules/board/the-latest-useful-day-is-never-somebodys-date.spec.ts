import { THE_RISK_WRITER_PROMPT, RISK_WRITER_VERSION } from './the-risk-writer';

/**
 * THE LATEST USEFUL DAY IS GROUNDWORK'S, NEVER SOMEBODY'S DATE (20-day run, retest 13, R9-03). Patrick's What needs you read "waiting on
 * your approval for another 20 sheets by Monday 18 January" beside the blocker card's "No time has been given for it.": Florence gave no
 * day. The risk writer worked out the latest useful day and wrote it into its sentence as hers. The day is said beside the sentence by
 * Groundwork (theDayToActOn); the sentence holds only days the record holds. Risks kept with the earlier writer are written again, since
 * the version they were written with has changed.
 */
describe('the risk writer, on a request nobody gave a day for', () => {
  it('is told the latest useful day is never written as somebody\'s date, and only days the record holds go in its sentence', () => {
    /* Changed 24 December 2026 (one-source plan, step 4, part 1): a day in the sentence is now only a pointer to the account (an item's due
       day says "has no due day" where nobody gave one), so the rule is said once, beside the pointer rule. */
    expect(THE_RISK_WRITER_PROMPT).toContain('never write the latest useful day into your sentence as a day somebody asked for or gave');
    expect(RISK_WRITER_VERSION).toContain('fix plan 13 Q7');
  });
});

/*
 * A DEADLINE STILL TO COME IS SAID AS COMING (the 21 December demo run, recording 9, F4.E4). On Thursday 7 January Hajiya Fatima's morning said
 * "The National Sugar Development Council Bill memo misses its deadline on Friday 8 January", the risk's short sentence, a day before the
 * deadline. The short sentence is read against today like the rest, and a risk is said as what could happen.
 */
describe('the risk writer, on a deadline that has not come yet', () => {
  it('is told to say a day still to come as coming and a risk as a risk, never as already missed, and risks written before are written again', () => {
    expect(THE_RISK_WRITER_PROMPT).toContain('a day still to come is said as coming, and what could be lost as a risk, never as already lost or certain');
    expect(THE_RISK_WRITER_PROMPT).toContain('never "misses its deadline"');
    expect(RISK_WRITER_VERSION).toContain('recording 9 F4.E4');
  });
});
