import { theAccountOf } from './the-account';
import { theAccountForThisReader } from './the-account-for-this-reader';
import { commitmentsOverTime } from '../reports/what-the-record-shows-over-time';

/**
 * A PROMISE CARRIES WHO SAID IT, FROM THE ACCOUNT TO EVERY READER (fix round 25, cause A: D-02-R25-01, D-17-R25-01).
 *
 * The account kept a few fields of each promise and dropped `explicit`, so Over time, which reads the account's promises, read every promise
 * as set by the lead: "You committed Hamid Qureshi to something ... Hamid Qureshi did not say it." Hamid had said it himself. The account's
 * promise now carries `theySaidIt`, and Over time reads that. Made-up names.
 */
const NOW = new Date('2027-01-21T08:00:00Z');

function aPrisma() {
  const ground = { id: 'g1', label: 'Yard', initiatorId: 'u-lead', organizationId: 'o1', participants: [{ id: 'p-lead', userId: 'u-lead' }, { id: 'p-hamid', userId: 'u-hamid' }] };
  const promises = [
    { id: 'c-his', groundId: 'g1', participantId: 'p-hamid', text: 'I will send them the list by Thursday the 21st.', whenSaid: 'by Thursday the 21st', explicit: true, status: 'UNKNOWN', saidSinceEntryId: 'e-not-sent', source: 'CHECK_IN', statedInSession: 1, saidAgainIn: [], saidWordForWord: true, whenSaidWordForWord: true, createdAt: new Date('2027-01-18T09:00:00Z'), settledAt: null, settledBy: null },
    { id: 'c-set', groundId: 'g1', participantId: 'p-hamid', text: 'check the crane hours', whenSaid: null, explicit: false, status: 'UNKNOWN', source: 'CHECK_IN', statedInSession: 1, saidAgainIn: [], saidWordForWord: false, whenSaidWordForWord: false, createdAt: new Date('2027-01-18T09:05:00Z'), settledAt: null, settledBy: null },
  ];
  return {
    ground: { findUnique: async () => ground },
    groundCommitment: { findMany: async () => [...promises, {
      id: 'c-invoice', groundId: 'g1', participantId: 'p-hamid', text: 'I will send the new invoice tonight.', whenSaid: 'tonight', explicit: true, status: 'DONE', source: 'CHECK_IN', statedInSession: 1,
      saidAgainIn: [], saidWordForWord: true, whenSaidWordForWord: true, recordEntryId: 'e-promise', createdAt: new Date('2027-01-18T10:00:00Z'), settledAt: new Date('2027-01-18T23:22:00Z'),
      settledBy: 'SAID', settledInCheckInId: 'ci-2', settledWords: 'Here is the new invoice as promised, 48,000 without the drone.',
    }] },
    recordEntry: { findMany: async () => [
      { id: 'e-not-sent', checkInId: 'ci-3', participantId: 'p-lead', aboutParticipantId: 'p-somebody-else', text: 'The list never reached them.', type: 'UPDATE', standing: null, anchoredDocumentId: null, createdAt: new Date('2027-01-19T09:00:00Z'), checkIn: { sessionNumber: 2 } },
      { id: 'e-other', checkInId: 'ci-2', participantId: 'p-hamid', text: 'The crane is back on Monday.', type: 'UPDATE', standing: null, anchoredDocumentId: null, createdAt: new Date('2027-01-18T23:10:00Z'), checkIn: { sessionNumber: 2 } },
      { id: 'e-settles', checkInId: 'ci-2', participantId: 'p-hamid', text: 'Here is the new invoice as promised, 48,000 without the drone. The boat is extra.', type: 'UPDATE', standing: 'proved', anchoredDocumentId: 'd-invoice', createdAt: new Date('2027-01-18T23:16:00Z'), checkIn: { sessionNumber: 2 } },
    ] },
  };
}

describe('a promise carries who said it, from the account to Over time', () => {
  it('the account says who said each promise', async () => {
    const a = await theAccountOf(aPrisma(), 'g1', NOW);
    expect(a.promises.map((p) => [p.id, p.theySaidIt])).toEqual([['c-his', true], ['c-set', false], ['c-invoice', true]]);
    expect(a.promises[0].createdAt.toISOString()).toBe('2027-01-18T09:00:00.000Z');
  });

  it('and how it was settled: the line that settled it, the line it was made from, and whether a file shows the settling line (D-08-R24-01)', async () => {
    const a = await theAccountOf(aPrisma(), 'g1', NOW);
    const invoice = a.promises.find((p) => p.id === 'c-invoice')!;
    expect(invoice).toMatchObject({ settlingLineId: 'e-settles', settledWithAFile: true, shown: true, recordEntryId: 'e-promise', saidWordForWord: true, whenSaidWordForWord: true });
    expect(a.promises.find((p) => p.id === 'c-his')).toMatchObject({ settlingLineId: null, settledWithAFile: false, shown: false });
  });

  it('and what was last said of it while it is open, and never to somebody who may not read that line (mayReadTheLine)', async () => {
    const a = await theAccountOf(aPrisma(), 'g1', NOW);
    const his = (x: { promises: any[] }) => x.promises.find((p) => p.id === 'c-his')!.saidHappened;
    expect(his(a)).toMatchObject({ id: 'e-not-sent', participantId: 'p-lead' });
    expect(a.promises.find((p) => p.id === 'c-invoice')!.saidHappened).toBeNull();
    expect(his(theAccountForThisReader(a, { participantId: 'p-hamid', runsIt: false }))).toBeNull();
  });

  it('Over time, as the lead reads it, says Hamid promised his own, and only the lead set the one she set', async () => {
    const a = await theAccountOf(aPrisma(), 'g1', NOW);
    const [his, set] = commitmentsOverTime(a.promises.filter((p) => p.status === 'UNKNOWN') as any, (pid) => (pid === 'p-hamid' ? 'Hamid Qureshi' : 'you'), 3, 'You');
    expect(his.say).not.toMatch(/did not say it|committed Hamid Qureshi/);
    expect(his.say).toContain('Hamid Qureshi said, "I will send them the list by Thursday the 21st."');
    expect(set.say).toMatch(/Hamid Qureshi did not say it/);
  });
});
