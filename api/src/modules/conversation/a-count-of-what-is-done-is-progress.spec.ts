import { theRecordLinesIn } from './the-record-from-the-assessment';
import { anAssessmentHolding } from './an-assessment-for-a-spec';
import { saidWithoutTheirWords } from '../board/what-each-person-said-is-in-their-name';
import { THE_ASSESSMENT_PROMPT, ASSESSMENT_PROMPT_KEY } from './the-assessment';
import { thePromptsReadThroughGetActive } from '../prompts/the-prompts-read-through-get-active';

/**
 * A COUNT OF WHAT IS DONE IS PROGRESS, NEVER WHAT SUCCESS LOOKS LIKE (20-day run, retest 9, D-236). On Mwangaza's board Harriet read a
 * colleague's "Water point repairs, 3 of 8 done." under what success looks like. The assessment held it among the aims and marked it as a
 * report of what is already done (reportsWhatIsDone); the record now takes that reading, so it is a line of what happened.
 */
const item = (n: number, x: object) => ({ id: `r1.targets.${n}`, from: [n + 1], whoMaySee: 'the people in this check-in', saidWordForWord: true, ...x });

describe('the aims the assessment holds, as lines on the record', () => {
  const a: any = anAssessmentHolding();
  a.messages = [{ n: 1, turnId: 't1', where: 'check-in', at: null }, { n: 2, turnId: 't2', where: 'check-in', at: null }];
  a.targets = [
    item(0, { words: 'Water point repairs, 3 of 8 done.', aim: 'Ivan is repairing 8 water points.', target: 8, whose: 'Ivan', reportsWhatIsDone: true }),
    item(1, { words: 'All 8 water points working by the end of January.', aim: 'The team is aiming for all 8 water points working by the end of January.', target: 8, whose: 'The team' }),
  ];
  const lines = theRecordLinesIn(a, () => true);

  it('a count of what is done is what happened, and an aim is what success looks like', () => {
    expect(lines.map((l) => [l.type, l.text])).toEqual([
      ['PROGRESS', 'Water point repairs, 3 of 8 done.'],
      ['SUCCESS_DEFINITION', 'All 8 water points working by the end of January.'],
    ]);
  });

  it('so the board never says of the count that it says what success looks like', () => {
    expect(saidWithoutTheirWords('Ivan Mutua', lines[0].type)).not.toMatch(/success/);
    expect(saidWithoutTheirWords('Ivan Mutua', lines[1].type)).toBe('Ivan Mutua has said what success looks like.');
  });
});

describe('the assessment is told that a count against a total is what is done (D-236, check-in 403f0e65)', () => {
  /* Changed in fix round 5 (D-03-R4-02): the second half used to tell the model to give "a new total" as an aim of its own beside the
     count. Grace's "Kizirangfumbi sub-county has handed out 4,200 of its 6,000 nets." then became her target, named as her sentence,
     with 0 counted. A line that reports progress is progress only. */
  it('the instruction that runs, as seeded for the assessment, reads "3 of 8 done" as reportsWhatIsDone, and never as an aim beside it', () => {
    const seeded = thePromptsReadThroughGetActive().find((p) => p.key === ASSESSMENT_PROMPT_KEY)!;
    expect(seeded.content).toBe(THE_ASSESSMENT_PROMPT);
    expect(seeded.content).toContain('"Water point repairs, 3 of 8 done." and "Nine of the forty are migrated" say how far they have got, so reportsWhatIsDone is true, with the total as the target.');
    expect(seeded.content).toContain('"Kizirangfumbi sub-county has handed out 4,200 of its 6,000 nets." is one item, how far the work has got, and no aim.');
    expect(seeded.content).not.toContain('give that aim as its own item as well');
  });
});
