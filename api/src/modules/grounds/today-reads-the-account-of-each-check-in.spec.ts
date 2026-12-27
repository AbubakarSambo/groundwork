/**
 * TODAY READS EACH CHECK-IN'S ACCOUNT FOR WHAT YOU SAID YOU WOULD DO AND WHO IS WAITING ON YOU (retest 26, D-02-R26-03, D-03-R26-03).
 *
 * Achieng's Today listed promises from the You page's own reading, one of them ("Then I phone the broker Wednesday morning for a copy") on no
 * board; Moses's Today said 2 things while My work said 3, with Patrick's two waits on him. Both now come from the account, cut for the reader.
 */
const ACCOUNT = {
  promises: [
    { id: 'k1', participantId: 'p-moses', text: 'I will count the tanks on Friday.', status: 'UNKNOWN', theySaidIt: true },
    { id: 'k2', participantId: 'p-moses', text: 'I sent the list.', status: 'DONE', theySaidIt: true },
    { id: 'k3', participantId: 'p-patrick', text: 'I will call the supplier.', status: 'UNKNOWN', theySaidIt: true },
  ],
  waits: [
    { id: 'w1', fromParticipantId: 'p-patrick', onParticipantId: 'p-moses', what: 'the site list', open: true },
    { id: 'w2', fromParticipantId: 'p-patrick', onParticipantId: 'p-moses', what: 'the repair count', open: true },
    { id: 'w3', fromParticipantId: 'p-patrick', onParticipantId: 'p-moses', what: 'the old photos', open: false },
  ],
};
jest.mock('../account/the-account', () => ({ ...jest.requireActual('../account/the-account'), theAccountOf: jest.fn(async () => ACCOUNT) }));
jest.mock('../account/the-account-for-this-reader', () => ({ theAccountForThisReader: (a: any) => a }));

import { WhatNeedsYouService, whatYourCheckInsHoldForYou } from './what-needs-you.service';

const G = {
  id: 'g1', label: 'R8-03 Rainwater tanks', initiatorId: 'u-patrick', peersVisibleToEachOther: true,
  participants: [
    { id: 'p-patrick', userId: 'u-patrick', user: { firstName: 'Patrick', lastName: 'Ssempa' } },
    { id: 'p-moses', userId: 'u-moses', user: { firstName: 'Moses', lastName: 'Okwir' } },
  ],
};

describe('Moses\'s Today, from the account of R8-03', () => {
  it('says his open promise and each open wait on him, by name, and nothing closed', async () => {
    const svc: any = Object.create(WhatNeedsYouService.prototype);
    svc.prisma = {};
    const needs = await whatYourCheckInsHoldForYou(svc.prisma, 'u-moses', 'org', [G]);
    expect(needs.map((n: any) => n.title)).toEqual([
      'I will count the tanks on Friday.',
      'Patrick Ssempa is waiting on you for the site list.',
      'Patrick Ssempa is waiting on you for the repair count.',
    ]);
    expect(needs[0].detail).toBe('You said you would do this in R8-03 Rainwater tanks. It is still open.');
  });

  it('Patrick, who runs it, is told his own promise here and the waits by his board', async () => {
    const svc: any = Object.create(WhatNeedsYouService.prototype);
    svc.prisma = {};
    const needs = await whatYourCheckInsHoldForYou(svc.prisma, 'u-patrick', 'org', [G]);
    expect(needs.map((n: any) => n.title)).toEqual(['I will call the supplier.']);
  });
});
