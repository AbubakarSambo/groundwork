import { CheckInStatus, PartyType } from '@prisma/client';
import { checksInOnlyWhenTheyChoose, owesThisSession, whoASessionCounts } from './the-lead-checks-in-when-they-choose';
import { whoHasAnswered, whoIsInTheRound } from '../reports/how-many-have-answered';
import { whoIsLeftToCheckIn } from '../email/who-has-not-checked-in-yet';
import { whoIsStillExpected } from '../conversation/the-last-one-we-are-waiting-for';
import { whyNotNudge } from '../conversation/who-is-worth-nudging';
import { recordRoundCompletion } from './round-completion';
import { anAnswerWhere } from './an-answer-includes-a-refusal';
import { whenTheirNextCheckInWouldOpen } from './when-the-teams-next-check-in-opens';

/**
 * DECISION 133 (change 5): AFTER THEIR FIRST CHECK-IN THE LEAD CHECKS IN WHEN THEY CHOOSE.
 *
 * The lead (Wairimu) is never waited on, never left "to check in", never sent a participant
 * reminder, and counts in a session's numbers only when she checked in that session. Brian is a
 * participant and is counted exactly as before. A lead who chose "only the team" (managingOnly) is
 * treated the same way.
 */
const answered = (n: number) => [{ status: CheckInStatus.COMPLETED, sessionNumber: n }];
const wairimu = (checkIns: any[] = []) => ({ id: 'p-wairimu', partyType: PartyType.INITIATOR, managingOnly: false, userId: 'u-w', checkIns, user: { firstName: 'Wairimu', email: 'w@x.test' } });
const brian = (checkIns: any[] = []) => ({ id: 'p-brian', partyType: PartyType.PARTICIPANT, managingOnly: false, userId: 'u-b', checkIns, user: { firstName: 'Brian', email: 'b@x.test' } });

describe('the lead checks in when they choose', () => {
  it('is never waited on in a session she skipped, in the first round or any later one', () => {
    for (const n of [1, 2, 5]) {
      expect(whoHasAnswered([wairimu(), brian()] as any, n).onTheCheckIn).toEqual(['p-brian']);
      expect(whoIsInTheRound([wairimu(), brian()] as any, n).map((p: any) => p.id)).toEqual(['p-brian']);
    }
    /* The one count (1 November 2026). */
    expect(whoHasAnswered([wairimu(), brian(answered(2))] as any, 2)).toMatchObject({ answered: ['p-brian'], onTheCheckIn: ['p-brian'], notYet: [] });
  });

  it('counts in a session\'s numbers when she checked in that session', () => {
    expect(whoHasAnswered([wairimu(answered(3)), brian()] as any, 3)).toMatchObject({ answered: ['p-wairimu'], onTheCheckIn: ['p-wairimu', 'p-brian'], notYet: ['p-brian'] });
    expect(whoIsInTheRound([wairimu(answered(3)), brian()] as any, 3).map((p: any) => p.id)).toEqual(['p-wairimu', 'p-brian']);
  });

  it('is never named as somebody who has not checked in yet, or as the one everybody waits for', () => {
    expect(whoIsLeftToCheckIn([wairimu(), brian()] as any, { justCheckedIn: 'p-x', readerEmail: 'someone@x.test' })).toEqual({ names: ['Brian'], count: 1 });
    expect(whoIsStillExpected('p-brian', [wairimu(), brian()] as any).map((p: any) => p.id)).toEqual([]);
  });

  it('is never sent a participant reminder, and the reason says why in a full sentence', () => {
    const base = { hasAccepted: true, session: { id: 'ci', status: 'NOT_STARTED' }, stillHere: true, emailNotifications: true, hoursSinceLastNudge: null };
    expect(whyNotNudge({ ...base, id: 'p-wairimu', partyType: PartyType.INITIATOR } as any)).toBe('they lead this check-in and check in only when they choose');
    expect(whyNotNudge({ ...base, id: 'p-brian', partyType: PartyType.PARTICIPANT } as any)).toBeNull();
  });

  it('treats a lead who chose "only the team" before as optional too', () => {
    expect(checksInOnlyWhenTheyChoose({ partyType: PartyType.INITIATOR, managingOnly: true })).toBe(true);
    expect(checksInOnlyWhenTheyChoose({ partyType: PartyType.INITIATOR, managingOnly: false })).toBe(true);
    expect(checksInOnlyWhenTheyChoose({ partyType: PartyType.PARTICIPANT, managingOnly: false })).toBe(false);
  });

  it('closes a round without her: the round reads only the people who owe it, and the lead only if she answered', async () => {
    const findMany = jest.fn(async () => [{ id: 'p-brian', userId: 'u-b' }]);
    const prisma: any = {
      groundParticipant: { findMany },
      checkIn: { count: jest.fn(async () => 1), findMany: jest.fn(async () => []) },
      roundCompletion: { create: jest.fn(async (a: any) => a.data) },
      leaveRequest: { findMany: jest.fn(async () => []) },
      user: { findMany: jest.fn(async () => []) },
    };
    await recordRoundCompletion(prisma, { emit: jest.fn() } as any, 'g1', 2).catch(() => undefined);
    /* Since run 6 (20 November) the round asks whoARoundWaitsFor, which keeps this clause and also leaves out whoever has left or was never reached. */
    expect((findMany.mock.calls[0] as any[])[0].where).toMatchObject({ groundId: 'g1', leftAt: null, AND: [whoASessionCounts(2, anAnswerWhere)] });
    expect(whoASessionCounts(2, anAnswerWhere).OR[0]).toEqual({ managingOnly: false, partyType: PartyType.PARTICIPANT });
  });

  /*
   * A LEAD WHO ANSWERS ALONE (the Busara run, B2.3). Wairimu set up a weekly check-in to answer by herself and was told she would check in
   * every Tuesday, and no second session came: the decision is about a lead with a team.
   */
  it('a lead who is the only person answering is on the check-in\'s own days, until somebody else answers too', () => {
    expect(owesThisSession(wairimu(), [wairimu()])).toBe(true);
    expect(owesThisSession(wairimu(), [wairimu(), brian()])).toBe(false);
    /* Read from one row, with who else answers on its check-in. */
    expect(owesThisSession({ ...wairimu(), ground: { participants: [] } })).toBe(true);
    expect(owesThisSession({ ...wairimu(), ground: { participants: [brian()] } })).toBe(false);
    /* Somebody who left, or who only reads it, does not answer in it. Somebody in another check-in does not either. */
    expect(owesThisSession(wairimu(), [wairimu(), { ...brian(), leftAt: new Date() }, { ...brian(), managingOnly: true }])).toBe(true);
    expect(owesThisSession({ ...wairimu(), groundId: 'g1' }, [{ ...brian(), groundId: 'g2' }])).toBe(true);
    /* A lead who only runs it answers nothing, alone or not. */
    expect(checksInOnlyWhenTheyChoose({ partyType: PartyType.INITIATOR, managingOnly: true }, [])).toBe(true);
  });

  it('a lead who answers alone is counted, waited for and reminded like anybody else', () => {
    expect(whoHasAnswered([wairimu()] as any, 2)).toMatchObject({ onTheCheckIn: ['p-wairimu'], notYet: ['p-wairimu'], answered: [] });
    const due = { hasAccepted: true, session: { id: 'ci', status: 'NOT_STARTED' }, stillHere: true, emailNotifications: true, hoursSinceLastNudge: null };
    expect(whyNotNudge({ ...due, ...wairimu() } as any, [wairimu()])).toBeNull();
    expect(whyNotNudge({ ...due, ...wairimu() } as any, [wairimu(), brian()])).toBe('they lead this check-in and check in only when they choose');
  });

  it('a lead who answers alone is told the day the next one opens; the lead of a team is not', () => {
    const weekly = { status: 'ACTIVE', cadence: 'WEEKLY', cadenceAnchorDay: 2, startsAt: new Date('2027-10-05T05:00:00Z'), createdAt: new Date('2027-10-05T05:00:00Z') };
    const done = { sessionNumber: 1, availableFrom: new Date('2027-10-05T05:00:00Z') };
    const now = new Date('2027-10-05T09:00:00Z');
    expect(whenTheirNextCheckInWouldOpen({ ...weekly, participants: [] }, wairimu(), done, 'Africa/Nairobi', now)).toEqual(new Date('2027-10-12T05:00:00Z'));
    expect(whenTheirNextCheckInWouldOpen({ ...weekly, participants: [brian()] }, wairimu(), done, 'Africa/Nairobi', now)).toBeNull();
  });
});
