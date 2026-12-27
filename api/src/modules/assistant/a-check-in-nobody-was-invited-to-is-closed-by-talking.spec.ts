import { theModelsTurn, saidBack, itIsHersAlone } from './a-check-in-set-up-by-talking';
import { whatWasDone } from './what-was-done';

/**
 * A CHECK-IN NOBODY WAS INVITED TO, CLOSED BY TALKING (20-day run day 02, D-177). Sipho's "Actually cancel D2 Payables daily. We will cover
 * it in the Monday meeting instead." got "I cannot cancel D2 Payables daily here ... it is still running and next asks everybody today",
 * while it waited for an admin and had invited nobody.
 */
describe('Sipho closes D2 Payables daily', () => {
  const live = [
    { id: 'g-pay', label: 'D2 Payables daily', brief: null, cadence: 'DAILY', waitsForAnAdmin: true, people: [] },
    { id: 'g-tax', label: 'D2 Tax weekly', brief: null, cadence: 'WEEKLY', people: [] },
  ];
  const nothing = { newOnes: [], changes: [], asked: 'talking', said: [] } as any;

  it('is said back first, and closing it is the only thing said', () => {
    const taken = theModelsTurn({ reply: 'x', changes: [{ checkIn: 1, close: true }] }, nothing, [], 'sipho', 'Actually cancel D2 Payables daily', live as any);
    expect(saidBack(taken!.so)).toBe('I will close "D2 Payables daily". Nobody in it has been invited, so nobody is told anything. Shall I make this change?');
    expect(itIsHersAlone(taken!.so)).toBe(false);
  });

  it('is never offered for one that has invited its people', () => {
    const taken = theModelsTurn({ reply: 'x', changes: [{ checkIn: 2, close: true }] }, nothing, [], 'sipho', 'cancel D2 Tax weekly', live as any);
    expect(taken?.so.changes ?? []).toEqual([]);
  });

  it('says it was closed only from what the writer returned', () => {
    expect(whatWasDone({ kind: 'closed', groundId: 'g-pay', label: 'D2 Payables daily' })).toBe('I have closed "D2 Payables daily". Nobody in it had been invited, so nobody was told anything.');
  });
});
