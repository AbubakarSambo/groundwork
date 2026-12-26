import { whatEachCheckInFeeds } from './what-a-check-in-feeds';
import { whatFeedsIt } from './a-goal-on-the-desk';

/*
 * D-06-01 (20-day run, day 06, Thandiwe on the Desk at 375). She ticked only "D2 Month-end close" for her new goal, and it read "Fed by D2S
 * Journals check, D2 Month-end close, D2 Payables daily, ...", because every check-in of hers tied to nothing was guessed to feed the one
 * goal she owned. What she reads now is the check-in she ticked.
 */
describe('D-06-01: a goal added on the Desk is fed only by the check-ins ticked for it', () => {
  const grounds = [
    { id: 'close', label: 'D2 Month-end close', initiatorId: 'u-thandiwe', subjectExternalId: 'desk-1' },
    { id: 'journals', label: 'D2S Journals check', initiatorId: 'u-thandiwe', subjectExternalId: null },
    { id: 'payables', label: 'D2 Payables daily', initiatorId: 'u-thandiwe', subjectExternalId: null },
  ];
  const people = new Map([['u-thandiwe', 'p-thandiwe']]);

  it('reads "Fed by D2 Month-end close." for the goal she added and ticked one check-in for', () => {
    const feeds = whatEachCheckInFeeds(grounds, [{ externalId: 'desk-1', ownerExternalId: 'p-thandiwe', sourceSystem: 'desk' }], people);
    const fed = grounds.filter((g) => feeds.get(g.id) === 'desk-1').map((g) => g.label);
    expect(whatFeedsIt(fed)).toBe('Fed by D2 Month-end close.');
  });

  it('still reads a goal from the organisation’s own system as fed by its owner’s check-ins tied to nothing', () => {
    const feeds = whatEachCheckInFeeds(grounds, [{ externalId: 'sys-1', ownerExternalId: 'p-thandiwe', sourceSystem: 'api' }], people);
    expect(feeds.get('journals')).toBe('sys-1');
  });
});
