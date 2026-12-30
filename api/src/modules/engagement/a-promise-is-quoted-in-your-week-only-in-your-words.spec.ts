import { onePromiseOneState, theOwnWeekOf } from '../grounds/your-board';
import { anEmailAsRead } from './an-email-as-it-is-read-for-specs';
import { theirWeekInWords } from './the-participants-week';

/*
 * A PROMISE IS QUOTED IN YOUR WEEK ONLY IN YOUR OWN WORDS (20-day run, D-02-R26-04, the same rule as a line said since). The week said
 * "you said "Email Kevin the written quote on Monday"" of a promise stored as "I will email Kevin the written quote on Monday.": the text
 * served is the promise as an action (asAnAction), which nobody typed. Their words are quoted only where they typed them word for word
 * (mayBeQuoted); otherwise the promise is said plainly.
 */
const NOW = new Date('2027-01-22T08:00:00Z');
const row = (id: string, text: string, saidWordForWord: boolean) => ({
  id, groundId: 'g-r801', participantId: 'p-wanjiru', text, whenSaid: null, status: 'UNKNOWN', createdAt: new Date('2027-01-18T09:00:00Z'), saidWordForWord,
});

describe('your week quotes a promise only in your own words', () => {
  const said = onePromiseOneState([
    row('c-typed', 'I will email Kevin the written quote on Monday.', true),
    row('c-read', 'I will call Pioneer about the certificate on Wednesday.', false),
  ], [], () => 'R8-01 Pioneer insurance', NOW);
  const open = theOwnWeekOf({ saidYoudDo: said as any }).open;

  it('their typed words travel with the promise, and a promise not typed word for word has none', () => {
    expect(open.find((o) => /Email Kevin/.test(o.text))?.theirWords).toBe('I will email Kevin the written quote on Monday.');
    expect(open.find((o) => /Pioneer/.test(o.text))?.theirWords).toBeUndefined();
  });

  it('Wanjiru reads her own words quoted, and the other promise said plainly, never as words she typed', () => {
    const m = anEmailAsRead(theirWeekInWords('Wanjiru', { kept: null, open: open.map((o) => o.text), openSaid: open.map((o) => ({ ...o, day: 'Monday 18 January' })), waitingOn: [], waitingOnYou: [] } as any, 'https://app.test/you')!);
    console.log(`WHAT WANJIRU READS\n${m.lines.join('\n')}`);
    expect(m.lines).toContain('“I will email Kevin the written quote on Monday.”');
    expect(m.lines).toContain('Call Pioneer about the certificate on Wednesday.');
    expect(m.lines.filter((l) => l === 'You said this on Monday 18 January, in R8-01 Pioneer insurance')).toHaveLength(2);
    expect(m.words).not.toMatch(/[“"](?:Call Pioneer|Email Kevin)/);
  });
});
