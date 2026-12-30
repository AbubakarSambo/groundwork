/* Changed 30 December 2026 (every email looks right): the letter is an email made of the shared parts, so its words are read off the email itself. */
import { theWordsOf } from './a-mail-as-it-is-read-for-specs';
import { theLeadsLetter, theWeekOf, theWeekInSentences } from './the-leads-weekly-letter';

/**
 * MSINGI ROUND 8, R8-7 AND U-I, IN THE LETTER BARAKA READS. On Monday 16 November Tobi wrote to Groundwork that the Nakuru cold room
 * compressor had failed and he was on his way. Group A (ad31cd195) puts those words in his session for the week. Baraka's weekly letter of
 * Friday 20 November said "Tobi did not check in this week.", because the letter read only who had finished. Somebody whose open session
 * holds their words has started and not finished, by the one rule the check-in's page and the board read (whoSaid).
 */
const person = (id: string, first: string, last: string, extra: any = {}) => ({ id, userId: `u-${id}`, email: `${id}@msingi.test`, managingOnly: false, partyType: 'PARTICIPANT', nameGiven: null, lastNudgedAt: null, joinedAt: new Date('2026-11-02T06:00:00Z'), user: { firstName: first, lastName: last }, ...extra });
const people = [
  person('baraka', 'Baraka', 'Mutua', { partyType: 'INITIATOR' }),
  person('kito', 'Kito', 'Dube'), person('lerato', 'Lerato', 'Nkosi'), person('imani', 'Imani', 'Hassan'), person('tobi', 'Tobi', 'Adeyemi'),
];
const FRIDAY = new Date('2026-11-20T12:40:00Z');
const opened = new Date('2026-11-16T05:00:00Z');
const done = (participantId: string) => ({ participantId, sessionNumber: 3, status: 'COMPLETED', isSetup: false, optional: false, closedReason: null, availableFrom: opened, createdAt: opened, completedAt: new Date('2026-11-18T08:00:00Z'), missedReason: null, turns: [{ id: `t-${participantId}`, createdAt: new Date('2026-11-18T07:50:00Z') }] });
/* Tobi's session holds his 16 November email and is still open. */
const tobisSession = (turns: any[]) => ({ participantId: 'tobi', sessionNumber: 3, status: turns.length ? 'IN_PROGRESS' : 'PENDING', isSetup: false, optional: false, closedReason: null, availableFrom: opened, createdAt: opened, completedAt: null, missedReason: null, turns });
const TOBIS_EMAIL = [{ id: 't-tobi', createdAt: new Date('2026-11-16T04:40:00Z') }];

const aRecord = (tobi: any) => {
  const sessions = [done('kito'), done('lerato'), done('imani'), tobi];
  return {
    groundParticipant: { findMany: async () => people },
    checkIn: { findMany: async ({ where }: any) => (where?.status === 'COMPLETED' ? sessions.filter((s) => s.status === 'COMPLETED') : sessions) },
    groundCommitment: { findMany: async () => [], count: async () => 0 },
    groundDependency: { findMany: async () => [], count: async () => 0 },
  } as any;
};
const STOCK = { id: 'g-stock', label: 'Ledgerline stock system move', initiatorId: 'u-baraka' };

describe('the weekly letter never says somebody who wrote this week did not check in (R8-7)', () => {
  it('Tobi wrote on 16 November and has not finished: Baraka reads that he has started, never that he did not check in', async () => {
    const w = await theWeekOf(aRecord(tobisSession(TOBIS_EMAIL)), STOCK, FRIDAY);
    expect(w.checkedIn).toBe(3);
    expect(w.notYet).toEqual([]);
    expect(w.started).toEqual(['Tobi']);
    const said = theWeekInSentences(w);
    console.log(`WHAT BARAKA READS\n${said.join('\n')}`);
    expect(said).toEqual(['Tobi has started and not finished yet this week.']);
    const letter = theLeadsLetter([w])!;
    expect(theWordsOf(letter.mail('https://x.test'))).toContain('Tobi has started and not finished yet this week.');
    expect(theWordsOf(letter.mail('https://x.test'))).not.toContain('Tobi did not check in');
  });

  it('weekly, read through the session\'s one count: the same', async () => {
    const w = await theWeekOf(aRecord(tobisSession(TOBIS_EMAIL)), { ...STOCK, cadence: 'WEEKLY' }, FRIDAY);
    expect(w.notYet).not.toContain('Tobi');
    expect(theWeekInSentences(w).join(' ')).not.toContain('Tobi did not check in');
  });

  it('a person who said nothing this week is still said not to have checked in', async () => {
    const w = await theWeekOf(aRecord(tobisSession([])), STOCK, FRIDAY);
    expect(w.notYet).toEqual(['Tobi']);
    expect(w.started).toBeUndefined();
    expect(theWeekInSentences(w)).toEqual(['Tobi did not check in this week.']);
  });
});
