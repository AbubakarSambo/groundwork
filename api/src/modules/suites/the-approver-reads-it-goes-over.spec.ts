import { whatWaitsForYouToDecide } from './what-waits-for-you-to-decide';
import { aDecisionSaidBack } from './a-request-in-words';
import { overTheAllowanceSaid } from './a-leave-request-as-the-approver-reads-it';

/*
 * D-13-R4-01 (20-day run, day 13). Brian was told his 3 and 4 March go one working day over his allowance and "Whoever approves it will
 * see that". Clare's notice and both confirmations never said it, and she approved. What the approver must read before a yes is the
 * leave board's own sentences, and every place she decides reads them.
 */
describe('the approver reads that it goes over the allowance', () => {
  const over = overTheAllowanceSaid('Brian', 2, 1)!;
  const clash = 'Daniel is also off on some of those days. On the busiest of them, Field operations would be two short.';
  const leave = { board: async () => ({ waiting: [{ id: 'l1', name: 'Brian Mugisha', startsOn: '2027-03-03', endsOn: '2027-03-04', mayDecide: true, beforeTheYes: `${over} ${clash}` }] }) };

  it('in the confirmation she is asked before the yes', async () => {
    const [r] = await whatWaitsForYouToDecide({ userId: 'u-clare', organizationId: 'o' }, { leave });
    expect(aDecisionSaidBack(r, 'approved')).toBe(
      "You are approving Brian's leave from Wednesday 3 March to Thursday 4 March. This is 1 working day more than the 1 Brian has left, so it goes over Brian’s allowance. Daniel is also off on some of those days. On the busiest of them, Field operations would be two short. Is that right?",
    );
  });
});
