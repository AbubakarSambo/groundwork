/**
 * A PROMISE CALLED OFF WRONGLY IS PUT BACK BY A CORRECTION (retest 32, D-17-R31-01 and D-17-R32-02; the first principle).
 *
 * George's "I'll get a photo of the voucher on Monday morning." was stored as called off by a correction that should not have touched it. Lilian's
 * Ask then told her he was "no longer bringing you a photo", while the board's What to do still asked her to follow it up. George could not put it
 * right by saying so: the correction check was never handed a promise called off (the list of what stands holds none), and a promise could only
 * end, never be open again. Now the check is handed every promise of theirs called off, says it as called off, and can find it OPEN again; the one
 * writer puts it back as said and not yet settled, with nothing of how it ended kept.
 */
import { anOrganisationForAnExecutive, aTable, ORG } from '../outstanding/an-organisation-for-an-executive';
import { theCorrectionAsked, theVerdictMadeSafe } from './a-correction-is-checked-like-a-claim';
import { settleAPromiseByACorrection } from './a-commitment-has-one-writer';
import { thePromisesNow } from '../board/where-each-thing-stands-now';

const PHOTO = "I'll get a photo of the voucher on Monday morning.";
const SAID = "I never called that off. I'll still send the photo of the voucher on Monday morning.";

const georgesWorld = () => {
  const o = anOrganisationForAnExecutive(new Date('2027-01-23T13:00:00Z'));
  /* Amina stands for George: she is in Ebele's check-in, as George is in Lilian's. */
  (o.tables as any).groundCommitment = aTable([
    { id: '613d76f7', groundId: 'g-ministry', participantId: 'gp-amina', text: PHOTO, status: 'DROPPED', settledBy: 'SAID', settledAt: new Date('2027-01-23T07:48:47Z'),
      settledWords: 'the supplier is not paid yet', settledByParticipantId: 'gp-amina', settledInCheckInId: null, createdAt: new Date('2027-01-21T09:00:00Z') },
  ], 'c');
  return o;
};

describe('George says he never called off his photo of the voucher', () => {
  it('the check is handed his called-off promise, said as called off, and as his own', async () => {
    const o = georgesWorld();
    const record = await (o.assistant as any).whatTheRecordHoldsFor(ORG, 'u-amina');
    const it = record.promises.find((p: any) => p.id === '613d76f7');
    expect(it).toMatchObject({ status: 'DROPPED', text: PHOTO });
    expect(it.who).toBeUndefined();
    /* The fixture's places carry no label, so the check-in is "a check-in" here. */
    expect(theCorrectionAsked(SAID, record)).toContain(`- 613d76f7: "${PHOTO}", said in a check-in on Thursday 21 January 2027, now called off, kept as settled on Saturday 23 January 2027`);
  });

  it('the check may find it open again, and the one writer puts it back as said and not yet settled', async () => {
    const o = georgesWorld();
    const record = await (o.assistant as any).whatTheRecordHoldsFor(ORG, 'u-amina');
    const checked = theVerdictMadeSafe({ verdict: 'backed', found: 'Your promise to send the photo was marked as called off.', promises: [{ id: '613d76f7', is: 'OPEN', on: '' }] }, record);
    expect(checked?.promises).toEqual([{ id: '613d76f7', nowIs: 'OPEN' }]);
    expect(await settleAPromiseByACorrection(o.prisma, { id: '613d76f7', table: 'commitment', nowIs: 'OPEN', words: SAID, byUserId: 'u-amina' })).toBe(1);
    expect(o.tables.groundCommitment.rows[0]).toMatchObject({ status: 'UNKNOWN', settledBy: null, settledAt: null, settledWords: null, settledByParticipantId: null });
    /* Every reader of what stands reads it again as open. */
    expect((await thePromisesNow(o.prisma, { status: 'UNKNOWN', participantId: 'gp-amina' })).map((p: any) => p.id)).toEqual(['613d76f7']);
  });

  it('somebody outside the check-in is handed nothing of it', async () => {
    const record = await (georgesWorld().assistant as any).whatTheRecordHoldsFor(ORG, 'u-tunde');
    expect(record.promises.map((p: any) => p.id)).not.toContain('613d76f7');
  });
});
