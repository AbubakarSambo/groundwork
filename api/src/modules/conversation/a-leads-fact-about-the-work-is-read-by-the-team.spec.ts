import { THE_ASSESSMENT_PROMPT, THE_ASSESSMENT_SCHEMA, thePartsFrom, withWhomEachItemIsAbout, THE_LEAD_AND_WHOM_IT_IS_ABOUT } from './the-assessment';
import { mayReadTheLine } from './who-may-read-a-line';

/**
 * A LEAD'S FACT ABOUT THE WORK IS THE TEAM'S; A REMARK ABOUT THE PERSON IS NOT (Hafsah, 22 December 2026, fix plan 23, CC3 item 4;
 * D-03-R21-02). Patrick told Groundwork the thermostat on the Kigulya fridge was fitted. That is a fact about the work, and it was kept for
 * him and Ruth alone, so the team's card and report left it out. A remark about Ruth herself still stays between Patrick and Ruth.
 *
 * Which is which is the read's (`aboutWhom`, rule 4): the model judges it from the words. Who may then read the line is fixed in code
 * (whoMaySee, mayReadTheLine). This reads both: what the model is told, and what each reader is served from what the model gives back.
 */
const PATRICK_SAID = new Map<number, string>([
  [1, 'The thermostat on the Kigulya fridge was fitted on Monday'],
  [2, 'Ruth has been slow on the fridge reports again'],
]);
const THE_READ = {
  summary: 'x', nothingToRecord: [],
  everythingElse: [
    { words: 'The thermostat on the Kigulya fridge was fitted on Monday', from: [1] },
    { words: 'Ruth has been slow on the fridge reports again', from: [2] },
  ],
  /* What the model gives back when it follows its instructions: only the remark about Ruth is marked as about her. */
  marks: [{ words: 'Ruth has been slow on the fridge reports again', aboutWhom: 'Ruth' }],
};
const RUTH = 'p-ruth';
const PATRICK = 'p-patrick';
const ANOTHER = 'p-joel';

const linesAsStored = () => {
  const parts: any = withWhomEachItemIsAbout(
    thePartsFrom(THE_READ, PATRICK_SAID, { hasSetup: false, previous: null, givenRole: null, read: 1, isTheLead: true }) as any,
    (name) => (/^ruth/i.test(name) ? RUTH : null),
  );
  /* As the record's one writer stores it (the-record-from-the-assessment.ts): the person it is about only for a remark the lead made about them. */
  return (parts.everythingElse as any[]).map((i) => ({
    text: i.words,
    participantId: PATRICK,
    aboutParticipantId: i.whoMaySee === THE_LEAD_AND_WHOM_IT_IS_ABOUT ? i.aboutParticipantId ?? null : null,
  }));
};

describe("a lead's fact about the work is read by the team, and a remark about the person stays between the lead and that person", () => {
  it('the model is told that a fact about the work is not about the person, even when it names them', () => {
    expect(THE_ASSESSMENT_PROMPT).toContain('when it is a remark about that person rather than a fact about the work');
    expect(THE_ASSESSMENT_PROMPT).toContain('A fact about the work is not about the person, even when it names them or it is their work, so leave it out');
    expect(JSON.stringify(THE_ASSESSMENT_SCHEMA)).toContain('never a fact about the work');
  });

  it('Joel, another person in the check-in, reads the thermostat fact and never the remark about Ruth', () => {
    const lines = linesAsStored();
    const joel = lines.filter((l) => mayReadTheLine(l, { kind: 'the person', participantId: ANOTHER })).map((l) => l.text);
    console.log(`WHAT JOEL READS\n${joel.join('\n')}`);
    expect(joel).toEqual(['The thermostat on the Kigulya fridge was fitted on Monday']);
  });

  it('Ruth and Patrick read both', () => {
    const lines = linesAsStored();
    expect(lines.filter((l) => mayReadTheLine(l, { kind: 'the person', participantId: RUTH })).map((l) => l.text)).toEqual([...PATRICK_SAID.values()]);
    expect(lines.filter((l) => mayReadTheLine(l, { kind: 'the lead' })).map((l) => l.text)).toEqual([...PATRICK_SAID.values()]);
  });

  it('a remark by somebody who does not run the check-in is not made private by naming a colleague', () => {
    const parts: any = thePartsFrom(THE_READ, PATRICK_SAID, { hasSetup: false, previous: null, givenRole: null, read: 1, isTheLead: false });
    expect((parts.everythingElse as any[]).map((i) => i.whoMaySee)).toEqual(['the people in this check-in', 'the people in this check-in']);
  });
});
