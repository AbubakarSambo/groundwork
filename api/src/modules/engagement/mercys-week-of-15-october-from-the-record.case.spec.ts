import { anEmailAsRead } from './an-email-as-it-is-read-for-specs';
import { theirWeekInWords } from './the-participants-week';

/**
 * MERCY'S "YOUR WEEK", THURSDAY 15 OCTOBER (Drop Access, messages test, fourth run). It listed her one wait for Joseph's samples twice:
 * "the sample units he promised" (Monday) and "the Tuskys Westgate samples" (Wednesday).
 */

describe("Mercy's week", () => {
  it('says her wait for the samples once, with the customer it is for', () => {
    const w = anEmailAsRead(theirWeekInWords('Mercy', {
      kept: { kept: 1, of: 1 }, keptWhat: ['Call Mrs. Njeri tomorrow to get the order signed'], keptSince: 'Monday 12 October', open: [],
      waitingOn: [{ what: 'the sample units he promised', from: 'Joseph' }, { what: 'the Tuskys Westgate samples', from: 'Joseph' }],
      waitingOnYou: [],
    }, 'https://app.test/you')!);
    expect(w.subject).toBe('You did the one thing you said you would');
    expect(w.lines).toEqual([
      'Your week, Mercy', '1 of 1 thing done', 'Since Monday 12 October.', 'Call Mrs. Njeri tomorrow to get the order signed.',
      'Waiting', 'You’re waiting for the Tuskys Westgate samples from Joseph.',
      'Open your page', 'Only you get this email.',
    ]);
  });
  it('two different things from the same person are still two', () => {
    const w = anEmailAsRead(theirWeekInWords('Mercy', { kept: null, open: [], waitingOn: [{ what: 'the Tuskys Westgate samples', from: 'Joseph' }, { what: 'the price list', from: 'Joseph' }], waitingOnYou: [] }, 'https://app.test/you')!);
    expect(w.lines.filter((l) => l.startsWith('You’re waiting for'))).toHaveLength(2);
  });
});
