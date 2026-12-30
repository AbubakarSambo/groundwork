import { theRecordsPrompt, AN_OFFICES_OPEN_ITEM_PROMPT } from './the-kind-of-work';

/**
 * AN OFFICE ITEM KEEPS THE DAY IT WAS SENT (the 21 December demo run, F2.4).
 *
 * Tunde's "We also sent a new IDEC application to the ministry today" never kept the day it was sent: an office item had no detail for
 * it, so the record held no sent day and the check-in asked for it again. An office item now keeps the day it was sent.
 *
 * The day a person's words mean is read by one owner (grounds/a-day-said-in-words-is-read-by-the-owner.spec.ts), and the risk writer takes an
 * item's due day from that owner, so the prompt sentences this spec once held for both are gone with the merge into one-source.
 */
describe('a day said in words, as the record of an office item reads it', () => {
  it('an office item keeps the day it was sent, read against the day it was said', () => {
    expect(AN_OFFICES_OPEN_ITEM_PROMPT).toContain('Sent (the day the office filed, sent or submitted it, as YYYY-MM-DD, read against the day the line was said, so "sent today" is that day)');
    expect(theRecordsPrompt("an office's open items" as any)).toContain(AN_OFFICES_OPEN_ITEM_PROMPT);
  });
});
