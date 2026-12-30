import { readFileSync } from 'node:fs';
import { join } from 'node:path';
import { theMarksReadAgain, THE_MARKS_READ_AGAIN } from './the-record-marks-read-again';
import { keepTheMarksReadAgain } from '../../../scripts/read-the-record-marks-again';
import { THE_RECORD_MARK, THE_ASSESSMENT_SCHEMA } from './the-assessment';

/**
 * A KEPT MARK IS READ AGAIN BY THE RULE AS IT IS NOW (retest 32, D-02-R28-08).
 *
 * Neema's assessment of 18 January kept "says otherwise" on her "Mercy runs the drivers' hours", against Mercy's "I don't keep the overtime,
 * Joy has those sheets", read before fix round 31 said that a line about a different thing is not otherwise. Her board and weekly kept
 * saying "Somebody else in the check-in says otherwise about one of them".
 */
const NEEMA = {
  claims: [
    { id: 'r1.claims.0', claim: 'Mercy runs the drivers\' hours for yard overtime.', words: 'Mercy runs the drivers\' hours.', proof: 'said', theRecord: 'says otherwise', otherLine: { who: 'Mercy Atieno', on: '2027-01-18', words: 'I don\'t keep the overtime, Joy has those sheets.', saidWordForWord: true } },
    { id: 'r1.claims.1', claim: 'Musa went on leave on Wednesday 20 January.', words: 'Then Musa went on leave Wednesday', proof: 'said', theRecord: 'agrees', otherLine: { who: 'Musa Kiprono', on: '2027-01-17', words: 'Leave starts on the 20th.', saidWordForWord: true } },
    { id: 'r1.claims.2', claim: 'I told Achieng at 9:40.', words: 'I told Achieng at 9:40.', proof: 'said' },
  ],
  acrossTime: { patterns: [] },
};

const aModel = (marks: { id: string; theRecord: string }[]) => {
  const asked: { system: string; content: string }[] = [];
  return { asked, extract: async (system: string, messages: any[]) => { asked.push({ system, content: messages[0].content }); return { marks } as any; } };
};

describe('a kept mark is read again by the rule', () => {
  it('and a line about a different thing is no longer set against the claim', async () => {
    const model = aModel([{ id: 'r1.claims.0', theRecord: 'neither' }, { id: 'r1.claims.1', theRecord: 'agrees' }]);
    const { assessment, changed } = await theMarksReadAgain(NEEMA, '2027-01-18', model);
    expect(changed).toEqual([{ id: 'r1.claims.0', was: 'says otherwise', now: 'neither', claim: 'Mercy runs the drivers\' hours.', other: 'I don\'t keep the overtime, Joy has those sheets.' }]);
    expect(assessment.claims[0]).not.toHaveProperty('theRecord');
    expect(assessment.claims[0]).not.toHaveProperty('otherLine');
    expect(assessment.claims[0].claim).toBe(NEEMA.claims[0].claim);
    /* Nothing else is touched. */
    expect(assessment.claims[1]).toBe(NEEMA.claims[1]);
    expect(assessment.claims[2]).toBe(NEEMA.claims[2]);
    expect((assessment as any).acrossTime).toBe(NEEMA.acrossTime);
  });

  it('asks once, with only the marked claims, each with its day and the other person\'s words', async () => {
    const model = aModel([]);
    await theMarksReadAgain(NEEMA, '2027-01-18', model);
    expect(model.asked).toHaveLength(1);
    expect(model.asked[0].content).toContain('[r1.claims.0]');
    expect(model.asked[0].content).toContain('said on 2027-01-18');
    expect(model.asked[0].content).toContain('Mercy Atieno on 2027-01-18: "I don\'t keep the overtime, Joy has those sheets."');
    expect(model.asked[0].content).not.toContain('9:40');
  });

  it('keeps every mark where the model gives no answer, and asks nothing where nothing is marked', async () => {
    const failing = { extract: async () => { throw new Error('down'); } };
    expect((await theMarksReadAgain(NEEMA, null, failing)).changed).toEqual([]);
    const none = aModel([]);
    await theMarksReadAgain({ claims: [NEEMA.claims[2]] }, null, none);
    expect(none.asked).toHaveLength(0);
  });

  it('reads by the one rule the assessment is read by', () => {
    expect(THE_MARKS_READ_AGAIN).toContain(THE_RECORD_MARK);
    const claims = (THE_ASSESSMENT_SCHEMA as any);
    expect(JSON.stringify(claims)).toContain(JSON.stringify(THE_RECORD_MARK).slice(1, -1));
  });
});

describe('the marks read again are kept', () => {
  it('only while the assessment is still the one they were read from', async () => {
    let held: any = { claims: [{ id: 'c1', theRecord: 'old' }], acrossTime: null };
    const prisma = { checkIn: { updateMany: async ({ where, data }: any) => {
      if (JSON.stringify(where.sessionReport.equals) !== JSON.stringify(held)) return { count: 0 };
      held = data.sessionReport;
      return { count: 1 };
    } } };
    const row = { id: 'ci', sessionReport: held };
    expect(await keepTheMarksReadAgain(prisma, row, [{ id: 'c1', theRecord: 'new' }])).toBe(true);
    expect(held).toEqual({ claims: [{ id: 'c1', theRecord: 'new' }], acrossTime: null });

    const changedSince = held;
    expect(await keepTheMarksReadAgain(prisma, row, [])).toBe(false);
    expect(held).toBe(changedSince);
  });
});

describe('and the one-time script reads them again, dry by default', () => {
  const SCRIPT = readFileSync(join(__dirname, '../../../scripts/read-the-record-marks-again.ts'), 'utf8');
  it('writes only with --write, asks first where it may go on, and reads each record across time again after', () => {
    expect(SCRIPT).toMatch(/const may = await mayGoOn\(\);\n  if \(!may\) process\.exit\(1\);/);
    expect(SCRIPT).toMatch(/if \(may\.writes && !\(await keepTheMarksReadAgain\(/);
    expect(SCRIPT).toMatch(/theirRecordAcrossTimeReadAgain\(prisma, groundId, participantId, \{ write: true \}\)/);
  });
});
