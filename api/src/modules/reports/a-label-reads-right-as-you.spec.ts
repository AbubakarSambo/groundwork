/**
 * EVERY SENTENCE READS RIGHT WHEN A LABEL BECOMES "YOU" (group H, 6 December 2026).
 *
 * Baraka read "Next, you assigns an owner to the remaining depot this week" and "You assign the unassigned depot to an owner and collects
 * the 26 Oct Nairobi sign-off sheet". The report is written once, with labels, and each reader's copy swaps their own label for "you"; a
 * label followed by a verb cannot survive that. The writer is told, beside the only labels it may use, to write what somebody is to do
 * as the thing to do ("for <label> to ..."), what they did in the past, and each person once in a sentence.
 */
import { readFileSync } from 'fs';
import { join } from 'path';

describe('the report writer writes each person so the sentence reads right as "you"', () => {
  const svc = readFileSync(join(__dirname, 'reports.service.ts'), 'utf8');
  it('is told never to put a label before a verb that changes with "you"', () => {
    expect(svc).toContain('never a label followed by a verb that changes with "you" (is, has, says, sends, assigns)');
  });
  it('is told to write the next step as the thing to do, with the label after "for"', () => {
    expect(svc).toContain('The next step is for the initiator to give the remaining site an owner');
  });
  it('is told to name each person once in a sentence and never "he" or "she"', () => {
    expect(svc).toContain('Name each person once in a sentence; never again in the same sentence');
  });
  it('the examples are not the test pack\'s own lines', () => {
    const rule = svc.slice(svc.indexOf('A reader\'s own label becomes'), svc.indexOf('never "he" or "she" for them.'));
    expect(rule).not.toMatch(/\b(?:depots?|Nairobi|Kisumu|Nakuru|Mombasa|Ledgerline|Baraka|Imani|Lerato|Kito|Tobi|Fatuma)\b/);
  });
});
