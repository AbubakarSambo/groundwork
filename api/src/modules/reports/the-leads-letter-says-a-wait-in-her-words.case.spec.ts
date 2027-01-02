import { theWaitsAsTheAccountReadsThem } from '../account/the-account';
import { PartyType } from '@prisma/client';
import { forTheLeadFrom, type Reader } from './what-today-reads-from-the-record';
import { whatTheLeadsWeeklyReportSays } from '../engagement/the-leads-own-weekly-report';

/**
 * WANJIRU'S WEEKLY LETTER, FRIDAY 16 OCTOBER (Muchemi & Co., messages test, fourth run). It said "Decide what to do about proof of
 * payment. Aisha Kamau cannot move until it is settled, and it is waiting on Mr." (Mr. Baraka), and "Decide what to do about a response
 * to my reminder." (Aisha's own words, "my reminder"). From the record's own waits, as her list is built for her letter.
 */
const person = (id: string, userId: string, partyType: PartyType, first: string, last: string, t: number) => ({
  id, userId, partyType, email: null, roleAsDescribed: null, nameGiven: null, organisationGiven: null, managingOnly: false,
  createdAt: new Date(2026, 9, 1, 0, t), user: { firstName: first, lastName: last },
});
const PEOPLE = [person('p-wanjiru', 'u-wanjiru', PartyType.INITIATOR, 'Wanjiru', 'Muchemi', 0), person('p-aisha', 'u-aisha', PartyType.PARTICIPANT, 'Aisha', 'Kamau', 1)];
const WAIT = (id: string, what: string, onLabel: string) => ({ id, fromParticipantId: 'p-aisha', onParticipantId: null, onLabel, what, status: 'BLOCKING', blockerKind: null, then: null, createdAt: new Date('2026-10-12T08:41:28.189Z'), clearedAt: null });

async function wanjirusList() {
  const ground = { initiatorId: 'u-wanjiru', organizationId: 'org', kindOfWork: 'collections', whoSeesTargets: 'THEIR_OWN', participants: PEOPLE, dependencies: [WAIT('w-proof', 'proof of payment', 'Mr. Baraka'), WAIT('w-reminder', 'a response to my reminder', 'Upendo Schools')], objectives: [], personObjectives: [] };
  const prisma: any = {
    report: { findUnique: jest.fn(async () => ({ divergences: [] })) },
    checkIn: { findMany: jest.fn(async () => [{ participantId: 'p-aisha' }]) },
    organization: { findUnique: jest.fn(async () => ({ release1SalesBoardOn: false })) },
    groundContextItem: { findMany: async () => [] },
    wordedLine: { findUnique: async () => null },
  };
  const reader: Reader = { userId: 'u-wanjiru', isAdmin: false };
  const nameOf = (pid: string) => { const p = PEOPLE.find((x) => x.id === pid); return p ? `${p.user.firstName} ${p.user.lastName}` : 'a colleague'; };
  /* Changed in fix round 27 (37683c388): a wait is said by the account's one sentence for it, so the record handed in carries its account, as load() gives it. */
  const waits = theWaitsAsTheAccountReadsThem((ground as any).dependencies ?? []);
  return (await forTheLeadFrom(prisma, 'g-fees', { waits, account: { waits, items: [], documents: [], asOf: null }, ground, participants: PEOPLE, checkIns: [], nameOf } as any, reader, 8))!;
}

describe("Wanjiru's list of what to do this week", () => {
  it('"my reminder" is Aisha Kamau\'s, never said in Wanjiru\'s letter as hers', async () => {
    const item = (await wanjirusList()).find((x) => x.decide.includes('reminder'))!;
    /* Changed in fix round 27 (37683c388): the wait is said in the account's one sentence for it; "my" is still Aisha's, never Wanjiru's. */
    /* Changed 26 December: since f9d2abe72 what somebody waits for is said from the reader's side by the one owner (aThingInTheirOwnWords), so
       "my reminder", after "Aisha Kamau is waiting", is "their reminder": still hers, never Wanjiru's. This case was set against the older words. */
    expect(item.decide).toBe('Aisha Kamau is waiting on Upendo Schools for a response to their reminder. Aisha Kamau said so on Monday 12 October 2026.');
    expect(JSON.stringify(item)).not.toMatch(/\bmy\b/);
  });
  it('the letter keeps "Mr. Baraka" whole', async () => {
    const item = (await wanjirusList()).find((x) => x.decide.includes('proof of payment'))!;
    /* Changed in fix round 27 (37683c388): the holder is in the wait's own sentence now, whole, and the reason says only who cannot move. */
    expect(item.decide).toBe('Aisha Kamau is waiting on Mr. Baraka for proof of payment. Aisha Kamau said so on Monday 12 October 2026.');
    expect(item.why).toBe('Aisha Kamau cannot move until it is settled.');
    const letter = whatTheLeadsWeeklyReportSays({ weekStart: '2026-10-12', forNextWeek: [{ do: item.decide, why: `${item.why} Once it is settled, I can close it.` }] }, new Date('2026-10-16T14:00:00Z'))!;
    console.log(`WHAT WANJIRU'S LETTER SAYS\n${letter.toDo[0].do} ${letter.toDo[0].why}`);
    expect(letter.toDo[0].do).toContain('waiting on Mr. Baraka for proof of payment');
    expect(letter.toDo[0].why).toBe('Aisha Kamau cannot move until it is settled.');
  });
});
