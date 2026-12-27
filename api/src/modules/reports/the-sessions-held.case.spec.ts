import { theSessionsHeld } from './the-sessions-held';
import { theRoundOn } from '../grounds/this-sessions-count';
import { FC } from '../board/the-final-check-bed';

/* The round as the owner reads it (theRoundOn), from a ground's own rows. */
const theRoundOf = (ground: any, now: Date) => theRoundOn({ ground: { findUnique: async () => structuredClone(ground) } }, 'g', { now });

/**
 * Changed 21 December (fix plan 15, U3): the sessions held are read from the round owner, not from COMPLETED rows, so the fixture is handed
 * to theRoundOn. From the run: Grace answered sessions 1, 2 and 3 of the daily check-in, and the judgement said she had not held them.
 * Grace's three are her own extra check-ins (optional), which the round owner, like the board, does not count as sessions (D-335W), so she is
 * no longer said to have answered 3 of 3; the sessions are still said to have been held, which is what the judgement had wrong.
 */
describe('the sessions held, as a fact for the judgement', () => {
  it('says three sessions were held, and counts only the people the round counts', async () => {
    const R = FC.drop;
    const round = await theRoundOf({
      ...R.ground, participants: R.participants,
      checkIns: R.checkIns.map((c: any) => ({ ...c, turns: R.turns.filter((t: any) => t.checkInId === c.id && t.role === 'PERSON').slice(0, 1) })),
    }, new Date('2026-10-16T14:30:00.000Z'));
    const label = (first: string) => R.participants.find((p: any) => p.user?.firstName === first).id;
    const said = theSessionsHeld(round, [{ participantId: label('Grace'), who: 'the initiator' }, { participantId: label('Peter'), who: 'Participant D' }]);
    expect(said).toContain('3 check-ins have been held.');
    expect(said).toContain('  Check-in 1 was held on Monday 12 October.');
    expect(said).not.toContain('the initiator answered');
    expect(said).toContain('  Participant D answered 1 of the 3 check-ins.');
  });

  /*
   * D-12-R14-03, S3-12 as the bed held it: Peter Langat finished check-in 1 on 15 January and it was opened again for his emailed checklists
   * (IN_PROGRESS with completedAt); Mercy Jeptoo finished hers on 17 January after answering from 15 January. The judgement read "Peter
   * answered 0 of the 1 check-in held on Sunday 17 January 2027 because check-in 1 remained open", while the board, the weekly report and
   * Ask said he answered, on 15 January.
   */
  it('counts a check-in finished and opened again for more as answered, and holds the round on the day of its first answer', async () => {
    const at = (s: string) => new Date(s);
    const round = await theRoundOf({
      organizationId: 'o', scenario: null, cadence: 'WEEKLY',
      participants: [{ id: 'lilian', userId: 'u0', partyType: 'INITIATOR' }, { id: 'peter', userId: 'u1', partyType: 'PARTICIPANT' }, { id: 'mercy', userId: 'u2', partyType: 'PARTICIPANT' }],
      checkIns: [
        { id: 's', participantId: 'lilian', sessionNumber: 1, status: 'COMPLETED', isSetup: true, createdAt: at('2027-01-14T22:00:00Z'), completedAt: at('2027-01-14T22:35:21Z'), turns: [] },
        { id: 'p1', participantId: 'peter', sessionNumber: 1, status: 'IN_PROGRESS', createdAt: at('2027-01-14T22:36:00Z'), availableFrom: at('2027-01-21T05:00:00Z'), completedAt: at('2027-01-14T22:50:39Z'), turns: [{ id: 't1', createdAt: at('2027-01-14T22:38:22Z') }] },
        { id: 'm1', participantId: 'mercy', sessionNumber: 1, status: 'COMPLETED', createdAt: at('2027-01-14T22:36:00Z'), availableFrom: at('2027-01-21T05:00:00Z'), completedAt: at('2027-01-17T00:30:16Z'), turns: [{ id: 't2', createdAt: at('2027-01-14T22:36:50Z') }] },
        { id: 'p2', participantId: 'peter', sessionNumber: 2, status: 'NOT_STARTED', createdAt: at('2027-01-17T00:31:00Z'), availableFrom: at('2027-01-28T05:00:00Z'), turns: [] },
        { id: 'm2', participantId: 'mercy', sessionNumber: 2, status: 'NOT_STARTED', createdAt: at('2027-01-17T00:31:00Z'), availableFrom: at('2027-01-28T05:00:00Z'), turns: [] },
      ],
    }, at('2027-01-17T13:56:00Z'));
    const said = theSessionsHeld(round, [{ participantId: 'peter', who: 'Participant A' }, { participantId: 'mercy', who: 'Participant B' }]);
    expect(said).toContain('1 check-in has been held.');
    expect(said).toContain('  Check-in 1 was held on Friday 15 January.');
    expect(said).toContain('  Participant A answered 1 of the 1 check-ins.');
    expect(said).toContain('  Participant B answered 1 of the 1 check-ins.');
    expect(said).not.toMatch(/answered 0|Sunday 17 January/);
  });
});
