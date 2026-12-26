import { askGroundwork, textOf } from './request-92-harness';
import { CANNOT_OPEN } from '../grounds/who-may-open-a-check-in';

/*
 * D-20-R25-04 (retest 25, day 20). Omari, a member in S20 Audit fieldwork, where only named leads open check-ins, asked "Please add this to the
 * audit fieldwork check-in: the Equity confirmation shows a difference of 12,400 shillings against the ledger" and read "You do not run a
 * check-in here yet ... I will set it up with you": nothing about the check-in he is in, and an offer the organisation's rule does not let him
 * take. What he reads now comes from his own check-ins and the organisation's rule, the reader Ask builds for him (theReader).
 */
const omari = { isAGuest: false, takesPartInOne: true, hasOneToUse: true, runsOne: false, leaveIsOn: true, spendingIsOn: true, contextIsHere: true, mayOpen: { may: false as const, because: CANNOT_OPEN } };
const HIS_WORDS = 'Please add this to the audit fieldwork check-in: the Equity confirmation shows a difference of 12,400 shillings against the ledger, I\'m looking into it.';

describe('somebody who runs no check-in is told where to say it, from their own check-ins and the rule on opening one', () => {
  it('Omari is told to say it in his next check-in, and is not offered one he may not open', async () => {
    const h = askGroundwork({ userId: 'omari-1' });
    jest.spyOn(h.service as any, 'theReader').mockResolvedValue(omari);
    const said = textOf(await (h.service as any).howToDoIt('org-a', 'p1', 'omari-1', 'u-omari', 'add_to_a_check_in', HIS_WORDS));
    console.log(`OMARI WRITES\n${HIS_WORDS}\nHE READS\n${said}`);
    expect(said).toBe('You do not run a check-in here, and that is done in a check-in you run. In a check-in you are in, say it in your next check-in there, and it goes on the record for the person who runs it.');
  });

  it('and asked how to set one up, he reads the organisation\'s own reason', async () => {
    const h = askGroundwork({ userId: 'omari-1' });
    jest.spyOn(h.service as any, 'theReader').mockResolvedValue(omari);
    const said = textOf(await (h.service as any).howToDoIt('org-a', 'p1', 'omari-1', 'u-omari', 'set_up_a_check_in', 'How do I set up a check-in?'));
    console.log(`OMARI ASKS HOW TO SET ONE UP AND READS\n${said}`);
    expect(said).toBe(CANNOT_OPEN);
  });
});
