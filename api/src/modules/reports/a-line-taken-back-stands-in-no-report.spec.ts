import { ReportsService } from './reports.service';
import { THE_PICTURE_SCHEMA } from './the-picture-in-plain-sentences';
import { THE_JUDGEMENT_SCHEMA, THE_ROOM_JUDGEMENT_SCHEMA } from './the-judgement-over-the-answers';
import { mayReadTheLine, EVERYBODY, THE_LEAD } from '../conversation/who-may-read-a-line';
import { aModelWhoseCheckFindsNothing } from '../account/the-writers-check.stand-in';

/**
 * A LINE ITS OWN PERSON TOOK BACK STANDS IN NO REPORT (retest 22, D-12-R20-01 and D-12-R21-02).
 *
 * S3-12 Chemka kiosk handover. Mercy took back her Kabarnet bank letters and Daniel took back "Chemka 2 pump controller is burnt" through
 * Ask. The report the data step wrote twenty minutes later still said "Mercy Jeptoo attached Kabarnet letters" as the account's proof and
 * "Daniel reported that the Chemka 2 pump controller is burnt": the writer was handed both lines with "the person this is about says it did
 * not happen this way" and told "neither overrules the other". A line its own person took back is now read by nobody as a line; the writer
 * is told only that it was taken back, and a document resting on nothing else is said to show nothing. A dispute about somebody else's
 * line is still two accounts.
 */
const PARTICIPANTS = [
  { id: 'pid-lilian', partyType: 'INITIATOR', createdAt: new Date('2027-01-04'), userId: 'uid-lilian', email: 'l@chemka.test', roleAsDescribed: null, remitAsGiven: null, managingOnly: false, nameGiven: null, organisationGiven: null, leftAt: null, user: { firstName: 'Lilian', lastName: 'Chebet', email: 'l@chemka.test' } },
  { id: 'pid-mercy', partyType: 'PARTICIPANT', createdAt: new Date('2027-01-04'), userId: 'uid-mercy', email: 'm@chemka.test', roleAsDescribed: null, remitAsGiven: null, managingOnly: false, nameGiven: null, organisationGiven: null, leftAt: null, user: { firstName: 'Mercy', lastName: 'Jeptoo', email: 'm@chemka.test' } },
  { id: 'pid-daniel', partyType: 'PARTICIPANT', createdAt: new Date('2027-01-04'), userId: 'uid-daniel', email: 'd@chemka.test', roleAsDescribed: null, remitAsGiven: null, managingOnly: false, nameGiven: null, organisationGiven: null, leftAt: null, user: { firstName: 'Daniel', lastName: 'Kipkorir', email: 'd@chemka.test' } },
];
const ON = new Date('2027-01-18T09:30:00Z');
const row = (id: string, pid: string, text: string, more: Record<string, unknown> = {}) => ({ id, participantId: pid, participant: { id: pid }, checkIn: { sessionNumber: 1, completedAt: ON }, type: 'PROGRESS', text, disputedAt: null, replacedAt: null, aboutParticipantId: null, saidWordForWord: true, createdAt: ON, ...more });
const RECORD_ROWS = [
  row('r-letters', 'pid-mercy', 'The committee opened the Cooperative Bank account at Kabarnet on 13 January, the stamped letters are attached.', { anchoredDocumentId: 'd-letter', standing: 'proved', disputedAt: new Date('2027-01-18T16:28:00Z') }),
  row('r-burnt', 'pid-daniel', 'Chemka 2 pump controller is burnt, the pump does not start.', { disputedAt: new Date('2027-01-19T02:01:04Z') }),
  row('r-pumps', 'pid-daniel', 'I serviced the solar pumps at Chemka 1 and Chemka 3 on Saturday, both are pumping well.'),
  /* The lead's line about Daniel, which he disputes: two accounts, read by the lead and Daniel only, never the room. */
  row('r-about', 'pid-lilian', 'Daniel has not been to Chemka 2 since Wednesday.', { aboutParticipantId: 'pid-daniel', disputedAt: new Date('2027-01-18T12:00:00Z') }),
];
const DOCS = [{ id: 'd-letter', fileName: 'account-letter-stamped.txt', participantId: 'pid-mercy', assessment: { suggests: ['The Cooperative Bank Kabarnet branch confirms an account in the committee’s name.'] }, uploaderNote: null, holds: { called: 'the stamped Cooperative Bank letter' }, createdAt: new Date('2027-01-16T08:00:00Z'), visibility: 'OPEN' }];

function harness(fails?: string) {
  const asked: { schema: any; content: string }[] = [];
  const any = () => jest.fn(async () => [] as any[]);
  const prisma: any = new Proxy({
    groundBaseline: { findFirst: jest.fn(async () => null) },
    personObjective: { findMany: any() },
    groundObjective: { findMany: any() },
    ground: {
      findUnique: jest.fn(async () => ({ id: 'g-kiosk', initiatorId: 'uid-lilian', organizationId: 'o1', scenario: 'TEAM_UPDATES', label: 'S3-12 Chemka kiosk handover', cadence: 'WEEKLY', brief: 'The handover of the Chemka water kiosks to the committee.', whoSeesTargets: 'THEIR_OWN', participants: PARTICIPANTS, leadContextNotes: [] })),
      update: jest.fn(async () => ({})),
    },
    user: { findUnique: jest.fn(async () => ({ role: 'MEMBER', organizationId: 'o1' })) },
    groundParticipant: {
      findMany: jest.fn(async (args: any) => (args?.select?.checkIns
        ? PARTICIPANTS.map((p) => ({ ...p, checkIns: p.id === 'pid-lilian' ? [] : [{ status: 'COMPLETED', sessionNumber: 1, closedReason: null, turns: [{ id: `t-${p.id}`, role: 'PERSON', content: 'done' }] }] }))
        : PARTICIPANTS)),
      findFirst: jest.fn(async () => null),
    },
    recordEntry: { findMany: jest.fn(async () => RECORD_ROWS), count: jest.fn(async () => RECORD_ROWS.length) },
    checkIn: {
      count: jest.fn(async () => 2),
      findMany: jest.fn(async () => []),
      findFirst: jest.fn(async () => ({ specificityDimensions: null, sessionNumber: 1 })),
      aggregate: jest.fn(async () => ({ _max: { sessionNumber: 1 } })),
    },
    groundDocument: { count: jest.fn(async () => DOCS.length), groupBy: any(), findMany: jest.fn(async () => DOCS) },
    adminProfile: { findUnique: jest.fn(async () => null), upsert: jest.fn(async () => ({})) },
    report: { findUnique: jest.fn(async () => null), upsert: jest.fn(async (a: any) => ({ id: 'r1', groundId: 'g-kiosk', ...a.create })), update: jest.fn(async () => ({})) },
  } as any, {
    get(target, prop: string) {
      if (prop in target) return target[prop];
      if (prop === 'then' || typeof prop === 'symbol') return undefined;
      target[prop] = new Proxy({}, { get: (_t, method: string) => (method === 'count' ? jest.fn(async () => 0) : /^find(First|Unique)$/.test(method) ? jest.fn(async () => null) : jest.fn(async () => [])) });
      return target[prop];
    },
  });
  const anthropic: any = aModelWhoseCheckFindsNothing({
    respond: jest.fn(async (_s: string, h: any[]) => String(h?.[0]?.content ?? '')),
    extract: jest.fn(async (_system: string, history: any[], schema: any) => {
      asked.push({ schema, content: String(history?.[0]?.content ?? '') });
      if (fails && String(history?.[0]?.content ?? '').includes('PARTY ROSTER')) throw new Error(fails);
      if (schema === THE_PICTURE_SCHEMA) return { opening: 'Chemka 1 and Chemka 3 are pumping.', perPerson: [] };
      if (schema === THE_ROOM_JUDGEMENT_SCHEMA || schema === THE_JUDGEMENT_SCHEMA) return { theGap: '', whatTheNumbersSay: [], whatToDo: [], whatThisCannotTellYou: [], whatWeFailedToAsk: [] };
      return { sharedPicture: 'Chemka 1 and Chemka 3 are pumping.', agreements: [], divergences: [], centralQuestion: null };
    }),
  });
  const service = new ReportsService(prisma, { getActive: jest.fn(async () => ({ id: 'pv1', content: 'synthesize this.' })) } as any, anthropic, {} as any, {} as any, { emit: () => Promise.resolve() } as any, {} as any, { tell: async () => [] } as any);
  return { service, asked };
}

describe('a line its own person took back stands in no report (D-12-R20-01, D-12-R21-02)', () => {
  it('nobody reads a line its own person took back as a line; a dispute about somebody else stays two accounts, for the lead', () => {
    expect(mayReadTheLine(RECORD_ROWS[0], THE_LEAD)).toBe(false);
    expect(mayReadTheLine(RECORD_ROWS[1], EVERYBODY)).toBe(false);
    expect(mayReadTheLine(RECORD_ROWS[2], EVERYBODY)).toBe(true);
    expect(mayReadTheLine(RECORD_ROWS[3], THE_LEAD)).toBe(true);
    expect(mayReadTheLine(RECORD_ROWS[3], EVERYBODY)).toBe(false);
  });

  it('the report’s writer is handed the burnt controller and the letters only as taken back, and the letter as showing nothing', async () => {
    const h = harness();
    await h.service.synthesize('g-kiosk');
    const synthesis = h.asked.find((a) => a.content.includes('PARTY ROSTER'))!.content;
    const [before, after] = synthesis.split('WHAT PEOPLE TOOK BACK OF THEIR OWN WORDS.');
    expect(after).toBeDefined();
    /* Not a line of the record any more, anywhere outside what was taken back. */
    expect(before).not.toContain('Chemka 2 pump controller is burnt');
    expect(before).not.toContain('opened the Cooperative Bank account at Kabarnet');
    const takenBack = after.split('\n\n')[0];
    expect(takenBack).toContain('Each of these is no longer what they say: it is not true now, not a position, not a difference, and evidence of nothing.');
    expect(takenBack).toMatch(/took this back on Monday 18 January 2027: The committee opened the Cooperative Bank account at Kabarnet/);
    expect(takenBack).toMatch(/took this back on Tuesday 19 January 2027: Chemka 2 pump controller is burnt, the pump does not start\./);
    expect(synthesis).toContain('"the stamped Cooperative Bank letter", attached by');
    expect(synthesis).toContain('Whoever sent it has taken back what they said with it, so it shows nothing and backs nothing: never read it as showing anything happened.');
    /* What stands is still read. */
    expect(synthesis).toContain('I serviced the solar pumps at Chemka 1 and Chemka 3 on Saturday');
  });

  /* Retest 22, D-08-R22-03: R9-08's synthesis timed out three times and each was said to be an answer that "could not be parsed". */
  it('a synthesis the model did not answer says what failed, never that an answer could not be parsed', async () => {
    const h = harness('Gemini did not answer within 300 seconds');
    await expect(h.service.synthesize('g-kiosk')).rejects.toThrow('The report could not be written because the model did not answer (Gemini did not answer within 300 seconds). Please try again.');
  });
});
