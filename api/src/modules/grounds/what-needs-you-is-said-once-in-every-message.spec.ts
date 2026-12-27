import { theLinesSaidOnce, theRecordABoardRowIsAbout } from './what-needs-you-said-once';
import { aLineOnRecord } from '../assistant/a-message-is-carried';

/**
 * WHAT NEEDS YOU IS SAID ONCE, IN EVERY MESSAGE, BY THE ONE LIST'S RULE (one-source audit, 20 December, R5).
 *
 * The lead's morning and the summary that goes when the morning has nothing to say put their own lists together: a risk from the store, the
 * board's row about the wait the risk is about, and the difference it was written from could all be in one "Needs you today:". Today said
 * them once. Each message now keeps only the lines the one list keeps (theLinesSaidOnce). And a line carried to somebody in Ask reads a risk
 * only through the store's own reader wall, never off the item's fields.
 */
describe("Baraka's morning says the Mombasa scanners once", () => {
  const lines = [
    { text: 'The Mombasa cutover needs the scanners by Friday 27 November, or the go-live moves a week.', ref: 'risk-i-scanners', about: ['i-scanners', 'w-tobi-scanners', 'diff-scanner-count'] },
    { text: 'You need to get back to Tobi, who is waiting on you for the scanners.', ref: 'wait-w-tobi-scanners' },
    { text: 'The delivery note says 12 scanners and the order says 14.', ref: 'difference-diff-scanner-count' },
    { text: 'One thing is waiting for you to confirm on the check-in. Nothing goes on record until you do.' },
    { text: 'The Kisumu count is two days past its day.', ref: 'risk-i-kisumu', about: ['i-kisumu'] },
  ];
  const once = theLinesSaidOnce(lines, (l) => ({ text: l.text, records: l.about ?? theRecordABoardRowIsAbout(l.ref), aRisk: !!l.ref?.startsWith('risk-') }));

  it('keeps the risk, drops the wait and the difference it is about, and keeps everything else in its place', () => {
    console.log(`BARAKA READS:\nNeeds you today:\n${once.map((l) => l.text).join('\n')}`);
    expect(once.map((l) => l.text)).toEqual([
      'The Mombasa cutover needs the scanners by Friday 27 November, or the go-live moves a week.',
      'One thing is waiting for you to confirm on the check-in. Nothing goes on record until you do.',
      'The Kisumu count is two days past its day.',
    ]);
  });

  it('the same sentence twice is said once, and two lines about different things are both said', () => {
    const twice = [{ text: 'Call Amani today.' }, { text: 'Call Amani today.' }, { text: 'Call Neema today.' }];
    expect(theLinesSaidOnce(twice, (l) => ({ text: l.text, records: [] })).map((l) => l.text)).toEqual(['Call Amani today.', 'Call Neema today.']);
  });
});

describe('a line carried in Ask reads a risk only through the store\'s reader wall', () => {
  const kept = {
    key: 'k', says: { toTheLead: 'You will lose the Westgate order if the quote is not sent.', toTheTeam: 'The Westgate order will be lost if the quote is not sent.' },
    actBy: '2026-11-27', cost: null, restsOn: null, restsOnShared: false, actsParticipantId: null, cameFrom: null, aboutDifferences: [], aboutWaits: [], alsoOn: [], writtenOn: '2026-11-24', writtenWith: 'x',
  };
  const item = { id: 'i-westgate', groundId: 'g-sales', name: 'Westgate quote', ownerParticipantId: 'p-mercy', fields: { _risk: kept, Client: 'Westgate Deli' } };

  it('where the wall hands the sender the risk, the team\'s sentence goes with its day', () => {
    const line = aLineOnRecord(item, '2026-11-25', 'Grace', kept as any);
    console.log(`THE CARRIED LINE READS: ${line.said}`);
    expect(line.said).toMatch(/^The Westgate order will be lost if the quote is not sent\./);
    expect(line.said).not.toMatch(/You will lose/);
  });

  it('where the wall does not, the risk kept on the item\'s fields is not read', () => {
    const line = aLineOnRecord(item, '2026-11-25', 'Grace', null);
    expect(line.said).toBe('');
    expect(line.riskKey).toBeNull();
  });
});
