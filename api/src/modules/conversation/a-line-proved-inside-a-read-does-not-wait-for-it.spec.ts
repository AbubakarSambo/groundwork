/**
 * A LINE PROVED INSIDE A READ DOES NOT WAIT FOR WHAT THE PROOF SETS OFF (recording 18, F2.6 and F2.8).
 *
 * Ngozi sent the list of the bills the office follows on Monday. Her lines were read against it, one was proved, and the proof said the record
 * changed and waited for what that sets off. That follower waits for every document of the check-in still being read, the read of her lines
 * against her file included, which was waiting for it. Neither finished, so on Thursday Ask told Hajiya Fatima "Ngozi Eze has sent something
 * in National Assembly that is still being read now", and the snapshot said the same, about a file read three days before.
 */
import { confirmTheLine } from './confirmed-by-who-received-it';
import { aReadIsUnderWay, theAnswersStillBeingRead, whenTheDocumentsBeingReadAreDone, theAnswersBeingReadForTheModel } from './the-read-is-owed';
import { theRecordChangedIsToldBy } from '../account/the-record-changed';

const prisma = {
  recordEntry: { update: jest.fn(async () => ({ text: 'The Customs bill passed second reading.', checkInId: null, participant: { groundId: 'g-assembly' }, checkIn: null })) },
  checkIn: { findMany: jest.fn(async () => []) },
  groundParticipant: { findMany: jest.fn(async () => [{ id: 'p-ngozi', nameGiven: 'Ngozi Eze', user: { firstName: 'Ngozi' } }]) },
};

const settle = () => new Promise((r) => setTimeout(r, 0));

describe('a line proved inside the read of her lines against her file', () => {
  it('is proved, the read ends, the follower runs after it, and nobody is told her file is still being read', async () => {
    const theReadAgainstHerFile = aReadIsUnderWay({ groundId: 'g-assembly', participantId: 'p-ngozi', against: 'bills-we-follow.pdf' });
    let followed = false;
    theRecordChangedIsToldBy({ emitAsync: async () => { await whenTheDocumentsBeingReadAreDone('g-assembly'); followed = true; return []; } });

    /* The read proves her line, as anchorRecordToDocuments does, and then ends. */
    const proved = await Promise.race([
      confirmTheLine(prisma, { lineId: 'line-ngozi', byDocument: { id: 'd-bills', passage: 'second reading', origin: 'typed' } }).then(() => 'proved'),
      new Promise((r) => setTimeout(() => r('still waiting'), 200)),
    ]);
    expect(proved).toBe('proved');
    expect(followed).toBe(false);
    theReadAgainstHerFile();
    await settle();
    expect(followed).toBe(true);

    const still = await theAnswersStillBeingRead(prisma, 'g-assembly');
    expect(still).toEqual([]);
    expect(theAnswersBeingReadForTheModel(still.map((r) => ({ firstName: r.firstName, label: 'National Assembly', documents: r.documents })))).toBe('');
  });
});
