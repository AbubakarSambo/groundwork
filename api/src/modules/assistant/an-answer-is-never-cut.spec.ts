import { theAnswerInItsShape } from './a-question-is-answered-from-the-documents';

/** R73 (Halden round 3, group 5): ten Ask answers ended mid-sentence with "…". A point that does not fit is left out whole; nothing is cut. */
describe('an answer is never cut', () => {
  const long = (n: number) => `${'The levy payment to the state board was confirmed by the bank on Monday and the receipt is on file '.repeat(n).trim()}.`;
  it('keeps a long lead whole, as the answer', () => {
    const lead = `${long(5)} That is all.`;
    const said = theAnswerInItsShape({ lead, points: [] }, { points: 3, all: 1000 });
    expect(said).toBe(long(5));
    expect(said).not.toMatch(/…/);
  });
  it('drops a point that does not fit, whole, and keeps the ones that do', () => {
    const said = theAnswerInItsShape({ lead: 'Two payments are still open.', points: ['The ₦105m demurrage is unpaid.', long(4), 'HB. 1423 passed on Tuesday.'], offer: 'I can go through each one.' }, { points: 3, all: 300 });
    expect(said).toContain('The ₦105m demurrage is unpaid.');
    expect(said).toContain('HB. 1423 passed on Tuesday.');
    expect(said).not.toContain('levy payment');
    expect(said).not.toMatch(/…/);
    for (const line of said.split('\n').filter(Boolean)) expect(line).toMatch(/[.!?]$/);
  });
});
