import { whatTheModelReads } from './who-a-message-is-for';
import { THE_GUIDE } from './what-the-assistant-can-do';

/**
 * D-09-R7-01 (20-day run, retest 7). On WhatsApp Wambui wrote "did Amani just put me in something new? I saw an email but I'm on my phone.
 * what is it and when do I have to answer?" and the reading chose next_check_in, the due list ("You have 22 check-ins waiting for you
 * now"), with the new R7-09 Diani pitch not in it. Which check-in is new is answered by my_check_in_for, which is told every check-in newest
 * first with who added them and when it asks them. The reading on WhatsApp is told so, in the guide it chooses from.
 */
describe('which check-in is new is the lane that knows the newest', () => {
  const thing = (key: string) => THE_GUIDE.find((g) => g.key === key)!;
  it('the guide says my_check_in_for answers which check-in they were just added to, and next_check_in the ones they already know', () => {
    expect(thing('my_check_in_for').does).toBe('ask what your check-in is for and who reads it, or which check-in you were just added to and when it asks you');
    expect(thing('next_check_in').does).toBe('ask when your next check-in opens, for the check-ins you already know');
  });
  it('and the WhatsApp reading is given both, beside her message', () => {
    const things = ['my_check_in_for', 'next_check_in'].map((key) => ({ key, does: thing(key).does, example: thing(key).example, theyMay: true }));
    const read = whatTheModelReads({ message: 'did Amani just put me in something new? what is it and when do I have to answer?', channel: 'whatsapp', open: [], guide: { role: 'a member', things } } as any, []);
    expect(read).toContain('my_check_in_for: ask what your check-in is for and who reads it, or which check-in you were just added to and when it asks you.');
    expect(read).toContain('It came by WhatsApp.');
  });
});
