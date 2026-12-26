import { theFactsOnRecord } from './the-facts-on-record';

/**
 * A SENTENCE OF A REPLACED LINE IS GONE WITH IT, UNLESS THE LINE THAT REPLACED IT STILL SAYS IT (fix round 31, D-02-R31-05). Wairimu put her
 * "Tuesday night" right to "Monday night" in Ask at 07:36; her line was replaced. The D2U2 weekly, built at 07:43, still quoted "This week
 * only bay 14 again, Tuesday night, about 40 minutes before the night shift reset it", because a fact was gone only when it was the whole
 * line. What the new line still says ("I told Achieng on the phone Wednesday morning") stands.
 */
const D2U2 = 'g-d2u2';
const PEOPLE = [{ id: 'p-wairimu', userId: 'u-wairimu', nameGiven: null, leftAt: null, managingOnly: false, partyType: 'PARTICIPANT', createdAt: new Date('2027-01-10'), user: { firstName: 'Wairimu' } }];
const OLD = 'This week only bay 14 again, Tuesday night, about 40 minutes before the night shift reset it. I told Achieng on the phone Wednesday morning. Nothing else lost power.';
const NEW = 'This week only bay 14 again, Monday night, about 40 minutes before the night shift reset it. I told Achieng on the phone Wednesday morning. Nothing else lost power.';
const claim = (n: number, words: string) => ({ id: `r1.claims.${n}`, from: [1], words, claim: words, proof: 'said', proofIs: 'their word', whoMaySee: 'the people in this check-in', saidWordForWord: true });
const herRead = {
  kind: 'assessment', version: 1,
  about: { checkInId: 'c-wairimu-2', groundId: D2U2, participantId: 'p-wairimu', who: 'Wairimu Kamau', isTheLead: false, sessionNumber: 2, endedAt: '2027-01-22T05:03:00.000Z', howItEnded: 'finished by the person' },
  messages: [{ n: 1, turnId: 't1', where: 'check-in', words: OLD }],
  claims: [claim(0, 'This week only bay 14 again, Tuesday night, about 40 minutes before the night shift reset it.'), claim(1, 'I told Achieng on the phone Wednesday morning.')],
};
const LINES = [
  { checkInId: 'c-wairimu-2', text: OLD, confirmedAt: null, anchoredDocumentId: null, replacedAt: new Date('2027-01-23T07:36:54Z'), disputedAt: null, aboutParticipantId: null },
  { checkInId: 'c-wairimu-2', text: NEW, confirmedAt: null, anchoredDocumentId: null, replacedAt: null, disputedAt: null, aboutParticipantId: null },
];
const matches = (l: any, where: any): boolean => {
  if (where?.checkInId?.in && !where.checkInId.in.includes(l.checkInId)) return false;
  if (where?.OR) return where.OR.some((w: any) => Object.entries(w).every(([k, v]: any) => (v?.not === null ? l[k] != null : l[k] === v)));
  return Object.entries(where ?? {}).filter(([k]) => k !== 'checkInId').every(([k, v]) => l[k] === v);
};
const bed: any = new Proxy({
  ground: { findUnique: async () => ({ id: D2U2, whoSeesTargets: 'EVERYBODY', participants: PEOPLE }) },
  checkIn: { findMany: async () => [{ id: 'c-wairimu-2', sessionReport: herRead }] },
  recordEntry: { findMany: async (q: any) => LINES.filter((l) => matches(l, q?.where)) },
}, { get: (t: any, m: string) => t[m] ?? new Proxy({}, { get: (_x, method: string) => async () => (/^findMany|groupBy/.test(method) ? [] : null) }) });

describe('a sentence of a replaced line is gone with it (fix round 31, D-02-R31-05)', () => {
  it('the week no longer quotes "Tuesday night", and still quotes what her new line still says', async () => {
    const facts = await theFactsOnRecord(bed, { groundId: D2U2, reader: { kind: 'everybody in the check-in' } as any });
    const words = facts.map((f) => f.words);
    console.log(`WHAT THE WEEK MAY QUOTE OF WAIRIMU\n${words.join('\n')}`);
    expect(words.join(' ')).not.toContain('Tuesday night');
    expect(words).toContain('I told Achieng on the phone Wednesday morning.');
  });
});
