import { companyPage } from './the-company-page';

/*
 * D-06-R1-01 (20-day run, retest 1, day 06). Thandiwe's Desk, priority 1 "Pay suppliers on time": "This priority is stalled because none
 * of the 8 check-ins feeding it from General ledger and reporting and Payables finished in the last 30 days" on the same card as "Fed by D2
 * Month-end close". The reading was written when every check-in of the owner's was guessed to feed the goal, and kept. The card's feeders
 * are the one source: a reading resting on a check-in that does not feed the priority now is not served.
 */
const now = new Date('2027-01-14T09:00:00Z');
const subject = { id: 's1', externalId: 'desk-1', type: 'OBJECTIVE', title: 'Pay suppliers on time', measure: null, target: null, ownerExternalId: 'thandiwe', parentExternalId: null, syncedAt: now, sourceDeletedAt: null, createdAt: now };
const ground = (id: string, label: string) => ({ id, label, organizationId: 'o1' });
const page = (restsOn: string[], says: string) => companyPage({
  name: 'Finance Shared Services', readsEverything: true, subjects: [subject], owners: new Map([['thandiwe', 'Thandiwe Nkosi']]),
  linkedGrounds: [{ id: 'g-close', subjectExternalId: 'desk-1' }],
  mayOpen: [ground('g-close', 'D2 Month-end close'), ...['g2', 'g3', 'g4', 'g5', 'g6', 'g7', 'g8'].map((id) => ground(id, id))],
  counts: { teams: 2, people: 9, checkInsThisWeek: 3 }, now, readsThePicture: true,
  picture: { readings: [{ priorityId: 's1', number: 1, tag: 'Stalled', says, restsOn }], notReaching: [], namedByTeams: [], saidAndShown: [] },
}) as any;

describe('D-06-R1-01: the Desk card reads its stall reason and its "Fed by" from the same check-ins', () => {
  it('a reading written over eight guessed feeders is not served beside "Fed by D2 Month-end close"', () => {
    const p = page(['g-close', 'g2', 'g3', 'g4', 'g5', 'g6', 'g7', 'g8'], 'This priority is stalled because none of the 8 check-ins feeding it finished in the last 30 days.');
    const card = (p.desk ?? p).priorities[0];
    expect(card.fedBy).toBe('Fed by D2 Month-end close');
    expect(card.reading).toBeNull();
  });

  it('a reading over the one check-in that feeds it is served with it', () => {
    const says = 'This priority is stalled because the one check-in that feeds it in General ledger and reporting has not finished in the last 30 days.';
    const card = ((p) => (p.desk ?? p).priorities[0])(page(['g-close'], says));
    expect(card.fedBy).toBe('Fed by D2 Month-end close');
    expect(card.reading).toEqual({ tag: 'Stalled', says });
  });
});
