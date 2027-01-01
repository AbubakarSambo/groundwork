import { theRecordTheyMayRead } from './a-question-is-answered-from-the-documents';
import { theChangePutOnRecord } from './a-correction-said-in-ask';
import { withTheReadingOf, theWordsTheyWrote } from './the-reading-of-this-message';
import { wordForWord, theCarrySaidBack } from './a-message-is-carried';

/**
 * MERCY'S COMMISSION, BY EMAIL (20-day run, day 01, D-243). Mercy, a sales rep at Kodi, wrote beside a spend "And Tomas still has not paid my
 * December commission, he is always slow." Three lines she read were wrong:
 *  - she was told it "counts as done once something shows it, such as the payment message or the signed order", decided by the word "paid";
 *  - "My December commission is not paid, that is the problem." was said back "as you wrote it", while she wrote "It is not paid, that is the problem.";
 *  - her session of Kodi weekly delivery check, begun with six answers, was said to have "not been answered yet".
 */
describe('a complaint about somebody else is not a claim to prove', () => {
  it('what she reads names her earlier line and where to add it, and asks for no proof', () => {
    const line = { sentence: 'My December commission still has not been paid, Tomas keeps saying next week.', at: new Date('2026-10-14T09:00:00+03:00'), label: 'Kodi weekly delivery check' };
    const said = theChangePutOnRecord(line);
    /* Changed (day 01 retest 14): what she already said stays on her record, and anybody she wants told is offered. */
    expect(said).toBe('Thank you. On Wednesday 14 October, in “Kodi weekly delivery check”, you wrote “My December commission still has not been paid, Tomas keeps saying next week”, and that stays as you said it. To add what you have just told me, press Add something on your check-in, or say it in your next check-in. If you want somebody told, tell me who, and I will pass it on.');
    expect(said).not.toMatch(/counts as done|payment message|signed order/);
  });
});

describe('"as you wrote it" is said only of her own words, read from her whole message', () => {
  const HER_MAIL = 'Yes send it to Wanjiru. And what proof? It is not paid, that is the problem. I want Wanjiru to know.';
  const SPLIT_OFF = 'My December commission is not paid, that is the problem. I want Wanjiru to know.';

  it('a part split off and reworded to be answered on its own is not what she wrote', async () => {
    const written = await withTheReadingOf(HER_MAIL, null, () => withTheReadingOf(SPLIT_OFF, null, async () => theWordsTheyWrote(SPLIT_OFF)));
    expect(written).toBe(HER_MAIL);
    const exact = wordForWord('My December commission is not paid, that is the problem.', written);
    expect(exact).toBe(false);
    expect(theCarrySaidBack({ first: 'Mercy', to: 'Wanjiru', words: 'My December commission is not paid, that is the problem.', lines: [], share: false, exact }))
      .toBe('Mercy, I will send Wanjiru this summary of your message. My December commission is not paid, that is the problem. Shall I send it?');
  });

  it('her own words, word for word, are still sent as she wrote them', async () => {
    const written = await withTheReadingOf(HER_MAIL, null, () => withTheReadingOf(SPLIT_OFF, null, async () => theWordsTheyWrote(SPLIT_OFF)));
    const exact = wordForWord('It is not paid, that is the problem.', written);
    expect(theCarrySaidBack({ first: 'Mercy', to: 'Wanjiru', words: 'It is not paid, that is the problem.', lines: [], share: false, exact }))
      .toBe('Mercy, I will send Wanjiru your message, as you wrote it. “It is not paid, that is the problem.” Shall I send it?');
  });

  it('outside an answer, the message itself is what they wrote', () => {
    expect(theWordsTheyWrote('Tell Wanjiru the courier is booked.')).toBe('Tell Wanjiru the courier is booked.');
  });
});

describe('a session she has begun is never said to be unanswered', () => {
  const MERCY = 'u-mercy';
  const at = (s: string) => new Date(s);
  const tables: Record<string, any> = {
    organization: { findUnique: async () => ({ personJudgementsOn: true }) },
    organizationMembership: { findMany: async () => [] },
    ground: { findMany: async () => [{ id: 'g-kodi', label: 'Kodi weekly delivery check', initiatorId: 'u-wanjiru', cadence: null, participants: [] }] },
    groundParticipant: { findMany: async () => [{ id: 'p-mercy', groundId: 'g-kodi', userId: MERCY, email: 'mercy@kodilabs.test', nameGiven: null }] },
    user: { findMany: async () => [{ id: MERCY, firstName: 'Mercy', lastName: 'Achieng' }] },
    checkIn: { findMany: async () => [{ participantId: 'p-mercy', sessionNumber: 1, status: 'IN_PROGRESS', availableFrom: at('2026-10-12T05:00:00Z'), createdAt: at('2026-10-12T05:00:00Z'), startedAt: at('2026-10-14T06:00:00Z'), completedAt: null }] },
    groundObjective: { findMany: async () => [] },
    person: { findFirst: async () => null, findMany: async () => [] },
  };
  const prisma = new Proxy(tables, { get: (t, k: string) => t[k] ?? { findMany: async () => [], findFirst: async () => null, findUnique: async () => null, count: async () => 0 } });

  it('the record Ask answers Mercy from says she began it and has not finished it', async () => {
    const records = await theRecordTheyMayRead(prisma, { organizationId: 'o-kodi', userId: MERCY }, at('2026-10-14T09:00:00Z'));
    const all = records.map((r: any) => r.content).join('\n');
    expect(all).toContain('- Their check-ins: session 1 begun on Wednesday 14 October and answered in part, not finished yet.');
    expect(all).not.toMatch(/session 1 (?:still open[^.]*)?not answered/);
  });

  /* Fix plan 14, T3 (D-12-R14-03): Peter Langat finished his check-in and his emailed checklists opened it again for more. The round and
     the board counted him as checked in; Ask said "Peter Langat has not finished the Chemka kiosk handover check-in yet". */
  it('a session she finished, opened again for more, is answered, never "not finished yet"', async () => {
    const finished = { ...tables, checkIn: { findMany: async () => [{ participantId: 'p-mercy', sessionNumber: 1, status: 'IN_PROGRESS', availableFrom: at('2026-10-12T05:00:00Z'), createdAt: at('2026-10-12T05:00:00Z'), startedAt: at('2026-10-14T06:00:00Z'), completedAt: at('2026-10-14T06:30:00Z'), turns: [{ id: 't' }] }] } };
    const again = new Proxy(finished, { get: (t, k: string) => (t as any)[k] ?? { findMany: async () => [], findFirst: async () => null, findUnique: async () => null, count: async () => 0 } });
    const records = await theRecordTheyMayRead(again, { organizationId: 'o-kodi', userId: MERCY }, at('2026-10-16T09:00:00Z'));
    const all = records.map((r: any) => r.content).join('\n');
    expect(all).toContain('- Their check-ins: session 1 answered on Wednesday 14 October.');
    expect(all).not.toMatch(/not finished yet/);
  });
});
