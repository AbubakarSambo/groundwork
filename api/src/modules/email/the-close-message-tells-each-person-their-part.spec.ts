import { theLinesOf, theWordsOf } from './a-mail-as-it-is-read-for-specs';
import { RoundDigestService } from './round-digest.service';
import { digestBody, theirOwnPart } from './nothing-lands-at-3am';

/* The one count: Faith and Halima answered check-in 1, Zawadi did not. */
jest.mock('../reports/how-many-have-answered', () => ({
  howManyHaveAnswered: async () => ({ expected: 3, expectedIds: ['gp-faith', 'gp-halima', 'gp-zawadi'], answeredIds: ['gp-faith', 'gp-halima'], declinedIds: [], waitingOn: [], completed: 2, awayUntil: {}, notLetInIds: [] }),
}));
jest.mock('../reports/reports.service', () => ({ ReportsService: class ReportsService {} }));
jest.mock('../whatsapp/whatsapp.service', () => ({ WhatsAppService: class WhatsAppService {} }));

/**
 * THE CLOSE MESSAGE IS WRITTEN FOR EACH PERSON FROM THEIR OWN PART (channels month, run 13, R13-7).
 *
 * When check-in 1 of Amani's "Monday check-in" closed, Faith and Zawadi, with no risk in their part, read only "Check-in 1 of Monday check-in
 * has closed. 3 of 4 people checked in. Read it on the check-in's board at http://...". Zawadi had not checked in, and was not told so, nor
 * that her update still counts. Each person asked in it now reads whether their answer is in, or that they missed it and can still send it,
 * and when their next one opens, from their own next check-in.
 */
const PEOPLE = [
  { id: 'gp-amani', userId: 'u-amani', email: 'amani@tumaini.test', partyType: 'INITIATOR', managingOnly: true, createdAt: new Date() },
  { id: 'gp-faith', userId: 'u-faith', email: 'faith@tumaini.test', partyType: 'PARTICIPANT', managingOnly: false, createdAt: new Date() },
  { id: 'gp-zawadi', userId: 'u-zawadi', email: 'zawadi@tumaini.test', partyType: 'PARTICIPANT', managingOnly: false, createdAt: new Date() },
];
/* Zawadi's check-in 2 opened as check-in 1 closed; Faith's opens on a Monday some weeks from now, at 8 in Nairobi. */
const A_MONDAY_AHEAD = (() => { const d = new Date(Date.now() + 40 * 86400000); d.setUTCDate(d.getUTCDate() + ((8 - d.getUTCDay()) % 7)); d.setUTCHours(5, 0, 0, 0); return d; })();
const SAID = A_MONDAY_AHEAD.toLocaleDateString('en-GB', { weekday: 'long', day: 'numeric', month: 'long', timeZone: 'Africa/Nairobi' });
const NEXT: Record<string, { sessionNumber: number; availableFrom: Date }> = {
  'gp-zawadi': { sessionNumber: 2, availableFrom: new Date('2026-01-25T05:00:00Z') },
  'gp-faith': { sessionNumber: 2, availableFrom: A_MONDAY_AHEAD },
};

function theCheckIn() {
  const tables: any = {
    ground: { findUnique: async () => ({ organizationId: 'org-tumaini', label: 'Monday check-in', initiatorId: 'u-amani', scenario: 'PULSE_CHECK', peersVisibleToEachOther: false, overWhatsApp: false, participants: PEOPLE }) },
    checkIn: { findFirst: async (q: any) => NEXT[q?.where?.participantId] ?? null },
    person: { findFirst: async (q: any) => (typeof q?.where?.email === 'string' ? { externalId: q.where.email, timezone: 'Africa/Nairobi' } : null) },
    emailPreference: { findUnique: async () => ({ id: 'pref', roundDigest: true, nudges: true, unsubscribedAt: null, quietBeforeHour: 0, quietAfterHour: 23 }) },
    organization: { findUnique: async () => ({ name: 'Tumaini Water Services', timezone: 'Africa/Nairobi', timeZone: 'Africa/Nairobi' }) },
  };
  const prisma: any = new Proxy(tables, { get: (t, m: string) => t[m] ?? new Proxy({}, { get: (_x, k: string) => async () => (k === 'findMany' ? [] : k === 'count' ? 0 : null) }) });
  const email = { sendRoundDigest: jest.fn(async () => 'sent') };
  const svc = new RoundDigestService(prisma, email as any, { get: () => 'https://app.myground.work' } as any, { get: () => ({ get: async () => ({}) }) } as any);
  return { svc, email };
}

const CLOSED = { groundId: 'g-monday', sessionNumber: 1, participantCount: 3, waitedOn: 3, accountsGiven: 2 } as any;

describe('the close message is written for each person from their own part', () => {
  it('Zawadi is told she missed it, that check-in 2 is open and her update still counts; Faith that her answer is in and when the next opens', async () => {
    const { svc, email } = theCheckIn();
    await svc.onRoundCompleted(CLOSED);
    const to = (who: string) => (email.sendRoundDigest.mock.calls as any[]).find((c) => c[0] === who)?.[1];
    console.log(`WHAT ZAWADI READS\n${theWordsOf(to('zawadi@tumaini.test'))}\n\nWHAT FAITH READS\n${theWordsOf(to('faith@tumaini.test'))}`);
    /* Changed 30 December 2026 (every email looks right): the email has its own layout. The words WhatsApp says are checked in the next case (theirOwnPart, digestBody). */
    expect(to('zawadi@tumaini.test').subject).toBe('Monday check-in has closed. 2 of 3 checked in');
    expect(theLinesOf(to('zawadi@tumaini.test'))).toEqual([
      'Monday check-in has closed',
      '2 of 3 checked in',
      'You missed this one. Check-in 2 is open now, so you can still send your update, and it will count.',
      'See the board (https://app.myground.work/grounds/g-monday)',
    ]);
    expect(theWordsOf(to('faith@tumaini.test'))).toContain(`Your answer is in. The next one opens on ${SAID}.`);
    expect(SAID).toMatch(/^Monday /);
    expect(theWordsOf(to('faith@tumaini.test'))).not.toMatch(/You missed this one/);
    /* Amani runs it: his message is what it found, with no "your answer" line. */
    expect(theWordsOf(to('amani@tumaini.test'))).not.toMatch(/Your answer is in|You did not check in|You missed this one/);
  });

  it('somebody who missed it with nothing open yet is told it still counts and when the next one opens', () => {
    expect(theirOwnPart({ answered: false, next: { number: 3, openNow: false, when: 'on Monday 1 February' } })).toEqual(['You did not check in for this one. You can still send me your update, and it will count. The next one opens on Monday 1 February.']);
    expect(theirOwnPart({ answered: true, next: null })).toEqual(['Your answer is in.']);
    expect(digestBody({ groundLabel: 'X', sessionNumber: 1, participantCount: 2, accountsGiven: 2, needsAttention: 0, permalink: 'p', yours: { answered: true, next: { number: 2, openNow: true, when: null } } })).toContain('Your answer is in. Check-in 2 is open now.');
  });

  /*
   * RECORDING 24, F4.E1: Thursday's close message was written in the night, held to the morning, and on Friday said "The next one opens on
   * Friday 8 January". When the next one opens is said from the moment the message goes, seven in Nairobi here, so it is "today at 8:00 am".
   */
  it('a close message written in the night says the next one opens today, at its hour, when it goes in the morning', async () => {
    jest.useFakeTimers({ doNotFake: ['nextTick', 'setImmediate', 'queueMicrotask'] }).setSystemTime(new Date('2026-01-07T23:30:00Z'));
    try {
      const was = NEXT['gp-faith'];
      NEXT['gp-faith'] = { sessionNumber: 2, availableFrom: new Date('2026-01-08T05:00:00Z') };
      const { svc, email } = theCheckIn();
      await svc.onRoundCompleted(CLOSED);
      NEXT['gp-faith'] = was;
      const faith = (email.sendRoundDigest.mock.calls as any[]).find((c) => c[0] === 'faith@tumaini.test')?.[1];
      console.log(`WHAT FAITH READS AT SEVEN\n${theWordsOf(faith)}`);
      expect(theWordsOf(faith)).toContain('Your answer is in. The next one opens today at 8:00 am.');
      expect(theWordsOf(faith)).not.toMatch(/opens on Thursday|opens on Friday/);
    } finally {
      jest.useRealTimers();
    }
  });
});
