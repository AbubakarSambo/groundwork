import { isTheCheck, NOTHING_FOUND } from '../account/the-writers-check.stand-in';
import { AssistantService } from './assistant.service';
import { UNDERSTAND_PROMPT } from './ask-understands-with-the-model';
import { READ_THEIR_WORDS_PROMPT } from '../reports-on-request/the-report-on-request';
import { WHAT_IT_ASKS } from '../detectors/who-needs-you-this-week';
import { theOneReadingAsTheOldFakeMeantIt } from './the-one-reading-in-specs';

/**
 * HALDEN QUARTER TEST, RUN 2 (R53 to R56). Ebele leads four check-ins of an office's open items and asks her assistant, in the app and on
 * WhatsApp, for a time ("Give me last week."), a check-in's report for a month ("Give me the IDEC report for September.") and what needs her.
 * She read "I cannot show you that. Tell me whose words you mean.", a request to forward documents, and a list with a disclaimer under it.
 * Everything she asked about is in the record of her check-ins, so each is answered from it, the way "When did I first hear about the Senate
 * visit?" was. The model is a stand-in that answers each schema; the database is pretend; everything between is the real service.
 */
const ORG = 'o-halden';
const EBELE = { id: 'pe-ebele', externalId: 'x-ebele', linkedUserId: 'u-ebele', email: 'ebele@halden.test', role: 'LEAD', active: true };
const FROM_THE_RECORD = {
  found: true,
  lead: 'Last week the IDEC file moved, because Chidi sent the Senate reply.',
  points: ['On the record of "Open items, IDEC", Chidi said the reply was sent, and nothing shows it yet.'],
  judgesAPerson: false, aboutPeople: [],
};

let READ_AS: any = null;

/* CHANGED 1 December 2026 (Halden round 3, group 5): what they mean is part of the one reading of the message now, so the stand-in's old reading is
   handed to it through the spec adapter, and what the answer is made from is kept, so "what needs me" is checked where it now comes from. */
function anAsk(opts: { waiting?: any[] } = {}) {
  const reached: string[] = [];
  const given: string[] = [];
  const known: Record<string, any> = {
    person: { findFirst: async ({ where }: any) => ((where?.id === EBELE.id || where?.externalId === EBELE.externalId || where?.linkedUserId === EBELE.linkedUserId) ? EBELE : null), findMany: async () => [] },
    organizationMembership: { findUnique: async () => ({ role: 'LEAD' }), findMany: async () => [] },
    organization: { findUnique: async () => ({ id: ORG, name: 'Halden', personJudgementsOn: true }) },
    ground: { findMany: async () => [{ id: 'g-idec', label: 'Open items, IDEC', initiatorId: 'u-ebele', organizationId: ORG, cadence: null, participants: [] }] },
    /* Ebele runs the IDEC check-in and Chidi is on it, so her record holds it. */
    groundParticipant: { findMany: async ({ where }: any) => where?.OR ? [{ groundId: 'g-idec', partyType: 'INITIATOR' }] : [{ id: 'p-chidi', userId: 'u-chidi', email: 'chidi@halden.test', nameGiven: null }] },
    user: { findMany: async () => [{ id: 'u-chidi', firstName: 'Chidi', lastName: 'Okeke' }], findUnique: async () => null },
  };
  const prisma: any = new Proxy(known, { get: (t, k: string) => (k in t ? t[k] : k.startsWith('$') || k === 'then' ? undefined : { findMany: async () => [], findFirst: async () => null, findUnique: async () => null, count: async () => 0, create: async ({ data }: any) => data, createMany: async () => ({ count: 0 }), update: async () => ({}), updateMany: async () => ({ count: 0 }), upsert: async () => ({}), aggregate: async () => ({}), groupBy: async () => [] }) });
  const engine: any = theOneReadingAsTheOldFakeMeantIt({
    extract: jest.fn(async (_s: string, h: any[], schema: any) => {
      if (isTheCheck(schema)) return NOTHING_FOUND;
      reached.push(schema?.name);
      if (schema?.name === 'what_they_mean') return READ_AS ?? { kind: 'question', about: null, parts: 1 };
      if (schema?.name === 'answer_from_the_documents') { given.push(String(h?.[0]?.content ?? '')); return FROM_THE_RECORD; }
      return null;
    }),
    respond: jest.fn(async () => { throw new Error('the stand-in writes nothing else'); }),
  });
  const board: any = { whoNeedsYouThisWeek: jest.fn(async () => ({ buckets: opts.waiting?.length ? [{ kind: 'WAITING_ON_YOU', asks: WHAT_IT_ASKS.WAITING_ON_YOU, needs: opts.waiting }] : [] })) };
  const service = new AssistantService(prisma, engine, { retrieve: jest.fn(async () => ({ cards: [] })) } as any, board, {} as any, { pendingFor: async () => [] } as any, {} as any, {} as any, {} as any, {} as any, {} as any, { sessionReport: jest.fn(async () => ({ whatEachPersonSaid: [] })) } as any);
  return { ask: (m: string) => service.respond(ORG, EBELE.id, m), reached, given };
}
const bodyOf = (r: any) => r.blocks.map((b: any) => b.body ?? '').join('\n');

afterEach(() => { READ_AS = null; });

describe('"Give me last week." from a lead who names nobody is answered from the record', () => {
  it.each([
    ['as the run read it, a question placed on what a colleague said', { kind: 'question', about: 'last week', parts: 1, guide: 'what_did_they_say' }],
    ['wanted, placed on what a colleague said', { kind: 'wants', about: 'last week', parts: 1, guide: 'what_did_they_say' }],
    ['a question with no guide', { kind: 'question', about: 'last week', parts: 1 }],
  ])('read %s', async (_how, reading) => {
    READ_AS = reading;
    const { ask, reached } = anAsk();
    const r: any = await ask('Give me last week.');
    console.log(`EBELE ASKS "Give me last week." AND READS\n${bodyOf(r)}`);
    expect(reached).toContain('answer_from_the_documents');
    expect(bodyOf(r)).not.toContain('I cannot show you that');
    expect(bodyOf(r)).not.toContain('Tell me whose words you mean');
    expect(bodyOf(r)).toContain('Last week the IDEC file moved, because Chidi sent the Senate reply.');
  });
});

describe('"Give me the IDEC report for September." is answered from the record, not a request for documents', () => {
  it('read as a question, it reaches the record answer and never asks her to forward or upload anything', async () => {
    READ_AS = { kind: 'question', about: 'IDEC report for September', parts: 1 };
    const { ask, reached } = anAsk();
    const r: any = await ask('Give me the IDEC report for September.');
    console.log(`EBELE ASKS "Give me the IDEC report for September." AND READS\n${bodyOf(r)}`);
    expect(reached).toContain('answer_from_the_documents');
    expect(bodyOf(r)).not.toMatch(/Forward me|upload|outline/i);
    expect(bodyOf(r)).toContain('IDEC file moved');
  });

  it('the model is told that asking to be given a time, a check-in\'s report, patterns or costs is a question, and a report is a document to keep or send', () => {
    expect(UNDERSTAND_PROMPT).toContain('Only when they want a document written, to keep, send or share, or they give or name material from outside Groundwork to put in it.');
    expect(UNDERSTAND_PROMPT).toContain('"Give me the IDEC report for September"');
    expect(UNDERSTAND_PROMPT).toContain('"Give me last week"');
    expect(UNDERSTAND_PROMPT).toContain('What one colleague said is a guide only when they name that colleague.');
  });

  it('while an outline waits, "what patterns do you see" is read as a question, not a change to the outline', () => {
    expect(READ_THEIR_WORDS_PROMPT).toContain('a question they want answered now, even about what the report covers ("what patterns do you see, and what do they cost the Group?"');
    /* CHANGED 11 December 2026 (run 6, R6-31): a fact given for the report, or whether something should go in it, is a change too ("the Kwale
       boreholes reached 1,300 households in January, should that go in?" was read as other, and her outline was closed). A question to answer now stays other. */
    expect(READ_THEIR_WORDS_PROMPT).toContain('It is a change when they ask for the outline or the report to be changed, give a fact for it, or ask whether something should go in it.');
  });
});

describe('"what needs me" is the list, with no disclaimer under it', () => {
  /* CHANGED 1 December 2026 (Halden round 3, group 5): the where_am_i_needed lane is gone; who is waiting on her this week is a block the answer is
     made from, with the whole record, so it is checked there, and her reply still carries no disclaimer. */
  it('says who is waiting and where it came from, and nothing about what the list is not', async () => {
    READ_AS = { kind: 'question', about: null, parts: 1, guide: 'where_am_i_needed' };
    const { ask, given } = anAsk({ waiting: [{ kind: 'WAITING_ON_YOU', who: 'Chidi Okeke', says: 'waiting on you for the signed Senate reply', waitingDays: 4, sentence: 'Chidi Okeke has been waiting on you for the signed Senate reply since 23 November.' }] });
    const r: any = await ask('where am I needed');
    const body = bodyOf(r);
    console.log(`EBELE ASKS "where am I needed" AND READS\n${body}`);
    expect(given.join('\n')).toContain('WHERE YOU ARE NEEDED THIS WEEK');
    expect(given.join('\n')).toContain('Chidi Okeke has been waiting on you for the signed Senate reply since 23 November.');
    expect(body).toContain('Last week the IDEC file moved');
    expect(body).not.toMatch(/Nobody is scored|not being compared|not a mark against|does not mean somebody is fine/);
  });
});
