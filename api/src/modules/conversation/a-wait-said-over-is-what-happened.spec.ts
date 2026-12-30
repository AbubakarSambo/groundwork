/**
 * A WAIT THEY SAY IS OVER IS WHAT HAPPENED, NOT A WORRY (20-day run, D-119, Water points).
 *
 * Ivan's check-in 4 was one sentence: "6 of 8 done this week once the parts and fuel came." The assessment read it right (6 of 8
 * repaired, the fuel wait CLEARED), but the record took a cleared blocker as a WORRY, and the longer line that held it took the same
 * kind. Every report reads the record, so Harriet read that the repairs were still waiting on fuel. The record line is what she reads
 * about Ivan's week; it is proved here as the line itself.
 */
import { theRecordLinesIn } from './the-record-from-the-assessment';
import { anAssessmentHolding } from './an-assessment-for-a-spec';

const IVAN = '6 of 8 done this week once the parts and fuel came.';
const item = (section: string, x: object) => ({ id: `r1.${section}.0`, from: [1], whoMaySee: 'the people in this check-in', saidWordForWord: true, ...x });

function ivansWeek(status: 'CLEARED' | 'BLOCKING') {
  const a: any = anAssessmentHolding();
  a.messages = [{ n: 1, turnId: 't1', where: 'check-in', at: '2027-01-04T06:02:00.000Z' }];
  a.blockers = [item('blockers', { what: 'fuel for the motorbikes', words: 'fuel came.', status, onLabel: 'fuel supply' })];
  /* As the bed's assessment of his check-in 4 holds it (6bed17da). */
  a.claims = [
    item('claims', { words: '6 of 8 done this week', claim: 'Six of the eight water point repairs were completed this week', proof: 'said' }),
    { ...item('claims', { words: 'the parts and fuel came.', claim: 'The spare parts and fuel arrived', proof: 'said' }), id: 'r1.claims.1' },
  ];
  a.numbers = [item('numbers', { words: '6 of 8', figure: '6 of 8' })];
  a.stillOpen = [item('stillOpen', { words: IVAN, question: 'When will the remaining 2 be done?' })];
  return a;
}

describe('a wait they say is over is what happened', () => {
  it('Ivan saying the fuel came is a line about his work, never a worry', () => {
    const lines = theRecordLinesIn(ivansWeek('CLEARED'), () => true);
    expect(lines.map((l) => l.text).join(' ')).toContain('6 of 8 done this week');
    expect(lines.filter((l) => l.type !== 'PROGRESS')).toEqual([]);
  });

  it('a wait that still holds is still a worry', () => {
    const lines = theRecordLinesIn(ivansWeek('BLOCKING'), () => true);
    expect(lines.some((l) => l.type === 'WORRY' && /fuel/.test(l.text))).toBe(true);
  });
});

/**
 * D-307A and D-238 (20-day run, Halima's agreement). Halima's terms ("We are quoting KES 12,000 a month") were stored as progress from
 * memory, so the end card told her "You gave this from memory". The read now keeps an offer or a term as what it is, and each line
 * carries Groundwork's short summary of it from the same read.
 */
describe('a term they set out, and the summary of each line', () => {
  const halima = () => {
    const a: any = anAssessmentHolding();
    a.messages = [{ n: 1, turnId: 't1', where: 'check-in', at: '2027-01-04T06:02:00.000Z' }];
    a.claims = [item('claims', { words: 'We are quoting KES 12,000 a month, paid on the 5th.', claim: 'KES 12,000 a month, paid on the 5th', proof: 'said', needsProof: false, isWork: false, isATerm: true })];
    a.areas = [{ ...item('areas', { words: 'We are quoting KES 12,000 a month, paid on the 5th.', item: 'The monthly fee she quoted and when it is paid' }), whoMaySee: 'the lead only' }];
    return a;
  };

  it('keeps a term as a term, with its summary', () => {
    const lines = theRecordLinesIn(halima(), () => true);
    expect(lines).toEqual([expect.objectContaining({ type: 'TERM', text: 'We are quoting KES 12,000 a month, paid on the 5th.', summary: 'The monthly fee she quoted and when it is paid' })]);
  });

  it('a line with no summary in the read has none', () => {
    const lines = theRecordLinesIn(ivansWeek('CLEARED'), () => true);
    expect(lines.every((l) => l.summary === null)).toBe(true);
  });
});

describe('the read says a claim is a term they set out', () => {
  it('is read back as a term that needs no proof and is not work done', () => {
    const { whatAClaimIsReadBack } = require('./the-assessment');
    expect(whatAClaimIsReadBack({ id: 'x', words: 'We are quoting KES 12,000 a month.', from: [1], whatItIs: 'a term they set out' })).toMatchObject({ needsProof: false, isWork: false, isATerm: true });
    expect(whatAClaimIsReadBack({ id: 'x', words: 'I sent the quote.', from: [1], whatItIs: 'their own work done' })).not.toHaveProperty('isATerm');
  });
});
