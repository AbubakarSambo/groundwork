import * as fs from 'fs';
import * as path from 'path';
import { withoutADateNobodyGave } from './a-date-nobody-gave';
import { afterTheCut, aCutThatLeavesAFragment } from './a-cut-never-leaves-a-fragment';

/**
 * R9-24 (channels month, run 9). Zawadi emailed "All fine, nothing big this week." on 5 February and read "What have you done to move that
 * forward since then?". The log shows one cut, "a calendar day nobody gave". The day came from the product's own risk block, which tells the
 * check-in "The courier invoice from the week before Friday 22 January 2027 is still held by another person", and that block was not in what
 * the checks treat as already said (4caf9ffe7 added only the difference questions). So the sentence naming the courier was cut, and the
 * question pointing at it was sent alone.
 */
const RISK = 'A RISK ON THEIR OWN WORK, READ FROM THE RECORD AGAINST TODAY.\n- On courier invoice from last week: The courier invoice from the week before Friday 22 January 2027 is still held by another person, based only on the note from that day.';
const REPLY = 'On 22 January the courier invoice was still with another person. What have you done to move that forward since then?';
const HER_WORDS = ['All fine, nothing big this week.\n\nZawadi'];

describe('a question whose subject was cut away never goes (R9-24)', () => {
  it('the risk block\'s days are already said, so the sentence naming the courier stays', () => {
    expect(withoutADateNobodyGave(REPLY, HER_WORDS).text).toBe('What have you done to move that forward since then?');
    expect(withoutADateNobodyGave(REPLY, [...HER_WORDS, RISK]).text).toBe(REPLY);
    const CONVO = fs.readFileSync(path.join(__dirname, 'conversation.service.ts'), 'utf8').replace(/\/\*[\s\S]*?\*\//g, '');
    expect(CONVO).toContain('const fromTheRecord = [...theDifferenceWords, ...[whereTheWorkStands, theRisksOnTheirWork, recordAlreadyHolds].filter((b): b is string => !!b?.trim())];');
  });

  it('and if a cut still leaves a question pointing at what it took, the question is a fragment and nothing is sent', () => {
    const after = 'What have you done to move that forward since then?';
    expect(aCutThatLeavesAFragment(REPLY, after)).toBe(true);
    expect(afterTheCut(REPLY, after, { closing: false, mayRestore: false })).toBe('');
    /* The untrue text is never put back, on any turn. */
    expect(afterTheCut(REPLY, after, { closing: false, mayRestore: false })).not.toContain('22 January');
  });

  it('a question that stands on its own after a cut still goes', () => {
    const before = 'On 22 January you were waiting on Mr Sankale. What did Kijani spend this week, and on what?';
    const after = 'What did Kijani spend this week, and on what?';
    expect(aCutThatLeavesAFragment(before, after)).toBe(false);
    expect(afterTheCut(before, after, { closing: false, mayRestore: false })).toBe(after);
  });

  it('an untrue cut gives the model its reason when the turn is asked for once more', () => {
    const CONVO = fs.readFileSync(path.join(__dirname, 'conversation.service.ts'), 'utf8');
    expect(CONVO).toMatch(/whyTheGuardsCut\.push\(WHY_IT_WAS_CUT\.notOnRecord\);\s*screened = \{ \.\.\.screened, text: afterTheCut\(screened\.text, noDateInvented\.text/);
  });
});
