import { PartyType } from '@prisma/client';
import { person, answered, commitment, boardAs } from './the-switchboards-sections-harness';
import { BoardListener } from './board.listener';

/**
 * THE LEAD'S OWN PROMISE CARD READS ITS OWN LINE AND ITS OWN DAY (20-day run, retest 22, D-02-R22-05).
 *
 * D2U2 Kitengela yard, as stored on the bed (gw_sweep_twentyday). Achieng runs it and has checked in on her own seventeen times (her extra
 * check-ins, each optional). In her own extra check-in 13, on Saturday 16 January, she said "I'll attach it on Monday.", which the record
 * holds as "Attach Powerline's explanation for the Kitengela yard genset in this chat on Monday" (promise 95e95c38). On 19 January Musa
 * said "The broker has not released the renewed insurance certificate PDF yet ...". The reading of what was said of each promise was
 * handed "I'll attach it on Monday." alone and kept Musa's insurance line on it, so her What needs you and Today read "In check-in 13,
 * you said you would attach Powerline's explanation ... Musa Kiprono said on 19 January, "The broker has not released ..."", on a board
 * whose header said "Check-in 1 of 11".
 *
 * Two causes: the reading was not handed what the promise is (its action), and the card cited the lead's own extra check-in by its row's
 * number instead of by its day, as every other citation does (when-it-was-said.ts).
 */
const ACHIENG = 'p-achieng';
const MUSA = 'p-musa';
const HER_PROMISE = "I'll attach it on Monday.";
const WHAT_IT_IS = "Attach Powerline's explanation for the Kitengela yard genset in this chat on Monday";
const MUSAS_LINE = 'The broker has not released the renewed insurance certificate PDF yet, so Achieng did not get it by email on Sunday night and will not get it at the handover today.';

/* Her own extra check-ins 1 to 13, optional, the thirteenth on 16 January; the team's first session, answered by Musa. */
const hers = Array.from({ length: 13 }, (_, i) => ({ ...answered(ACHIENG, i + 1, i === 12 ? '2027-01-16T05:55:00Z' : '2027-01-14T08:00:00Z'), optional: true }));
const D2U2 = {
  people: [person(ACHIENG, 'u-achieng', 'Achieng', 'Oduya', PartyType.INITIATOR), person(MUSA, 'u-musa', 'Musa', 'Kiprono')],
  initiatorId: 'u-achieng',
  label: 'D2U2 Kitengela yard',
  checkIns: [...hers, answered(MUSA, 1, '2027-01-17T09:00:00Z')],
  commitments: [commitment('c-powerline', ACHIENG, HER_PROMISE, {
    action: WHAT_IT_IS, whenSaid: 'on Monday', statedInSession: 13, saidWordForWord: true, whenSaidWordForWord: true, createdAt: new Date('2027-01-16T05:54:22Z'),
  })],
  clock: { now: new Date('2027-01-19T03:30:00Z') },
};

describe('Achieng\'s own promise card on the D2U2 board (D-02-R22-05)', () => {
  it('is cited by the day she said it, never "In check-in 13" on a board of the team\'s first session', async () => {
    const b = await boardAs(D2U2 as any, 'u-achieng', 'MEMBER');
    const own = (b.leadActions ?? []).find((a: any) => a.id === 'own-c-powerline');
    /* The year is said only off the year the reader is in (the test runs in 2026; the bed's clock is in 2027). */
    expect(String(own?.says).replace(' 2027.', '.')).toBe('On 16 January, you said you would attach Powerline\'s explanation for the Kitengela yard genset in this chat on Monday 18 January. Your words were, "I\'ll attach it on Monday." Nobody has said yet whether it happened.');
    expect(JSON.stringify(b.leadActions)).not.toContain('In check-in 13');
  });

  it('the reading of what was said is handed what the promise is, and Musa\'s insurance line it no longer reads as about it comes off', async () => {
    const promise: any = { id: 'c-powerline', participantId: ACHIENG, text: HER_PROMISE, action: WHAT_IT_IS, createdAt: new Date('2027-01-16T05:54:22Z'), saidSinceEntryId: 'e-broker' };
    const prisma: any = {
      groundCommitment: { findMany: jest.fn(async () => [promise]), update: jest.fn(async ({ data }: any) => Object.assign(promise, data)) },
      recordEntry: { findMany: jest.fn(async () => [{ id: 'e-broker', participantId: MUSA, text: MUSAS_LINE, createdAt: new Date('2027-01-19T02:01:00Z'), standing: null }]) },
      groundParticipant: { findMany: jest.fn(async () => [{ id: ACHIENG, user: { firstName: 'Achieng', lastName: 'Oduya' } }, { id: MUSA, user: { firstName: 'Musa', lastName: 'Kiprono' } }]) },
    };
    const extract = jest.fn(async () => ({ said: [] }));
    expect(await new BoardListener(prisma, { extract } as any).readWhatWasSaidOfThePromises('g-d2u2')).toBe(1);
    expect((extract.mock.calls[0] as any[])[1][0].content).toContain(`Achieng Oduya, 2027-01-16 05:54: "${HER_PROMISE}", which is: ${WHAT_IT_IS}`);
    expect(promise.saidSinceEntryId).toBeNull();
    /* And the card she reads then says nobody has said, never Musa's insurance line. */
    const b = await boardAs({ ...D2U2, lines: [{ id: 'e-broker', participantId: MUSA, type: 'PROGRESS', text: MUSAS_LINE, checkInId: `c1-${MUSA}`, createdAt: new Date('2027-01-19T02:01:00Z'), verifiability: 'MEDIUM', anchoredDocumentId: null }] } as any, 'u-achieng', 'MEMBER');
    expect(JSON.stringify(b.leadActions)).not.toContain('broker');
  });

  it('a read that gave no answer leaves the line kept as it was', async () => {
    const promise: any = { id: 'c-powerline', participantId: ACHIENG, text: HER_PROMISE, action: WHAT_IT_IS, createdAt: new Date('2027-01-16T05:54:22Z'), saidSinceEntryId: 'e-broker' };
    const prisma: any = {
      groundCommitment: { findMany: jest.fn(async () => [promise]), update: jest.fn(async ({ data }: any) => Object.assign(promise, data)) },
      recordEntry: { findMany: jest.fn(async () => [{ id: 'e-broker', participantId: MUSA, text: MUSAS_LINE, createdAt: new Date('2027-01-19T02:01:00Z'), standing: null }]) },
      groundParticipant: { findMany: jest.fn(async () => []) },
    };
    expect(await new BoardListener(prisma, { extract: jest.fn(async () => null) } as any).readWhatWasSaidOfThePromises('g-d2u2')).toBe(0);
    expect(promise.saidSinceEntryId).toBe('e-broker');
  });
});
