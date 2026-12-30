import { anEmailAsRead } from './an-email-as-it-is-read-for-specs';
import { theWhatIsNewWords } from './heres-what-is-new';

/**
 * "NOBODY HAS CHECKED IN ON "SALES TEAM, Q4" YET" AFTER ALL FIVE HAD (messages test, 19 October, finding 17).
 *
 * Drop Access (test). Grace's "Here is what is new" emails were held for quiet hours and then not sent, because her summary took the day's
 * place, but their subjects were untrue: on Monday 12 October at 21:30, after all five had checked in, "Nobody has checked in on "Sales team,
 * Q4" yet, and here is what is new"; on Wednesday at 05:00, "Two of four people have checked in on "Sales team, Q4"", where there are five.
 * Each count is about one check-in, the second, as the body already said ("for the second check-in"); the subject now says so too.
 */
/* Changed 3 November (F5 part 3): Ask and What's new say the one count's own sentence (grounds/this-sessions-count.ts), as Today, the board and the list do; their own count wording is gone. The session is no longer named in the count (df0ff233a: the report's header says which session); the count is the clock's session's, so it stays true. */
/* Changed 30 December 2026 (every email looks right): the count is no longer in the subject, only beside the check-in it is about. */
describe('the count beside a check-in is true of it', () => {
  it('Monday 21:30: nobody has checked in for the second check-in yet, which is true', () => {
    const w = anEmailAsRead(theWhatIsNewWords([{ label: 'Sales team, Q4', ofHowMany: 4, answered: 0, notYet: ['Kevin', 'Mercy', 'Joseph'], moreToCome: true, round: 2, says: 'Nobody has checked in yet; Kevin, Mercy and Joseph haven’t started yet.' }], 0, 'https://app.test/grounds')!);
    expect(w.subject).toBe('Your check-in, and what’s new');
    expect(w.lines[1]).toBe('Sales team, Q4');
    /* All five answered the first one, so the check-in itself has started: only its second round has not. */
    expect(w.lines[2]).not.toBe('Not started');
  });

  it('Wednesday 05:00: two of the four people asked for the second check-in', () => {
    const w = anEmailAsRead(theWhatIsNewWords([{ label: 'Sales team, Q4', ofHowMany: 4, answered: 2, notYet: ['Mercy', 'Joseph'], moreToCome: true, round: 2, says: '2 of 4 have checked in; Mercy and Joseph haven’t started yet.' }], 0, 'https://app.test/grounds')!);
    expect(w.lines.slice(1, 3)).toEqual(['Sales team, Q4', '2 of 4 answered']);
  });
});
