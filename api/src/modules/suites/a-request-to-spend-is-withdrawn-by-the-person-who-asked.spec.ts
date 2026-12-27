import { BadRequestException, ForbiddenException, NotFoundException } from '@nestjs/common';
import { aSpendingOrganisation, ORG, TODAY, phoneOf } from './a-spending-organisation-for-specs';
import { aRequestsHistory } from './a-request-is-recorded';

/**
 * A REQUEST TO SPEND IS WITHDRAWN BY THE PERSON WHO ASKED, AS EACH READER READS IT (20-day run, day 14, D-14-R2-03).
 *
 * Gloria asked for the same printing money twice, and when she asked Groundwork to take the second request back she read "I cannot
 * withdraw a spend request here". Now the person who asked may withdraw it while it waits, nobody else may, and whoever was deciding it
 * is told there is nothing left to decide.
 *
 * Baridi Appliances (a-spending-organisation-for-specs.ts), Monday 5 October 2026. Kamau, in Operations, asks for KES 5,000 for printing.
 * Fatuma, his manager, decides it. Grace is the admin.
 */
beforeEach(() => jest.useFakeTimers({ now: TODAY, doNotFake: ['setTimeout', 'setInterval', 'setImmediate', 'nextTick', 'queueMicrotask', 'clearTimeout', 'clearInterval', 'clearImmediate'] }));
afterEach(() => jest.useRealTimers());

async function withPrinting() {
  const o = aSpendingOrganisation();
  await o.svc.ask(ORG, 'u-kamau', { amount: 5000, what: 'printing' });
  const id = o.requests[o.requests.length - 1].id;
  o.sent.length = 0;
  return { ...o, id };
}

describe('Kamau withdraws his own request to spend while it waits', () => {
  it('it is withdrawn, Fatuma is told on WhatsApp, and nobody can approve it after', async () => {
    const o = await withPrinting();
    const done = await o.svc.withdraw(o.as('u-kamau'), o.id);
    expect(done).toEqual({ thing: 'KES 5,000 for printing', wasWaitingFor: 'Fatuma' });
    expect(o.requests.find((r) => r.id === o.id).status).toBe('withdrawn');
    expect(o.sent).toEqual([{ to: phoneOf('u-fatuma'), text: 'Hi Fatuma, Kamau has withdrawn the request to spend KES 5,000 for printing. There is nothing for you to decide on it now.', context: {} }]);
    await expect(o.svc.decide(o.as('u-fatuma'), o.id, 'approved', TODAY)).rejects.toThrow('This request has already been decided.');
    expect((await o.svc.board(o.as('u-fatuma'), TODAY)).waiting.find((w) => w.id === o.id)).toBeUndefined();
  });

  it('Kamau reads it as withdrawn, in his own requests and in its history', async () => {
    const o = await withPrinting();
    await o.svc.withdraw(o.as('u-kamau'), o.id);
    const mine = (await o.svc.mine(o.as('u-kamau'))).requests.find((r) => r.id === o.id)!;
    expect(mine.status).toBe('withdrawn');
    expect(mine.where).toBe('You withdrew your request to spend KES 5,000 for printing before it was decided.');
    expect((await aRequestsHistory(o.prisma, ORG, 'spend', o.id, 'u-kamau')).said).toContain('You withdrew it on 5 October, before it was decided.');
  });

  it('only the person who asked may withdraw it, and only while it waits', async () => {
    const o = await withPrinting();
    await expect(o.svc.withdraw(o.as('u-fatuma'), o.id)).rejects.toThrow(ForbiddenException);
    await expect(o.svc.withdraw(o.as('u-grace'), o.id)).rejects.toThrow('Only the person who asked for it can withdraw a request to spend.');
    await expect(o.svc.withdraw({ userId: 'u-kamau', organizationId: 'org-other' }, o.id)).rejects.toThrow(NotFoundException);
    expect(o.requests.find((r) => r.id === o.id).status).toBe('waiting');
    await o.svc.decide(o.as('u-fatuma'), o.id, 'approved', TODAY);
    await expect(o.svc.withdraw(o.as('u-kamau'), o.id)).rejects.toThrow(BadRequestException);
    expect(o.requests.find((r) => r.id === o.id).status).toBe('approved');
  });
});

describe('In Ask, Kamau says he wants it withdrawn', () => {
  it('it is said back first, and withdrawn only on his yes', async () => {
    const o = await withPrinting();
    const a: any = o.assistant;
    const asked = await a.proposeAWithdrawal(ORG, 'p-kamau', 'u-kamau', 'Please withdraw my request for the printing money.');
    expect(asked.blocks[0].body).toBe('You are withdrawing your request to spend KES 5,000 for printing, asked for on Monday 5 October. Once it is withdrawn, nobody can approve it, and I will tell whoever is deciding it. Is that right?');
    expect(o.requests.find((r) => r.id === o.id).status).toBe('waiting');
    const parked = o.proposals[o.proposals.length - 1];
    expect(parked.kind).toBe('request_withdrawal');
    const yes = await a.resolveParkedWithdrawal(ORG, 'p-kamau', parked, 'accept');
    expect(yes.blocks[0].body).toBe('Your request to spend KES 5,000 for printing is withdrawn now. I have told Fatuma that there is nothing to decide.');
    expect(o.requests.find((r) => r.id === o.id).status).toBe('withdrawn');
  });

  it('a no leaves it waiting', async () => {
    const o = await withPrinting();
    const a: any = o.assistant;
    await a.proposeAWithdrawal(ORG, 'p-kamau', 'u-kamau', 'cancel my printing request');
    const no = await a.resolveParkedWithdrawal(ORG, 'p-kamau', o.proposals[o.proposals.length - 1], 'decline');
    expect(no.blocks[0].body).toBe('All right. Your request to spend KES 5,000 for printing is still waiting, and nothing has changed.');
    expect(o.requests.find((r) => r.id === o.id).status).toBe('waiting');
  });

  it('with nothing waiting, he is told so, with where his requests are', async () => {
    const o = await withPrinting();
    await o.svc.decide(o.as('u-fatuma'), o.id, 'approved', TODAY);
    const a: any = o.assistant;
    const r = await a.proposeAWithdrawal(ORG, 'p-kamau', 'u-kamau', 'withdraw my printing request');
    expect(r.blocks[0].body).toBe('You have no request to spend that is still waiting, so there is nothing to withdraw. Your request to spend KES 5,000 for printing is approved by Fatuma.');
  });
});
