import { AnthropicService } from './anthropic.service';
import { THE_ASSESSMENT_SCHEMA, thePartsFrom, withTheMarksOnTheItems } from './the-assessment';
import { theReadIsStillToCome, howManyReadsAreStillToCome, theAnswersStillBeingRead, theyHaveAnsweredAndItIsBeingRead, theAnswersBeingReadForTheModel } from './the-read-is-owed';
import { whereASessionsReportStands } from './where-a-sessions-report-stands';
import { assessTheConversation } from './assess-the-conversation';
import { atAGlanceTiles } from '../reports/what-this-session-holds';
import { theTargetLines } from '../engagement/the-direct-morning';

/**
 * FIX PLAN 16 NOVEMBER, GROUP 1: a read the model could not give is "not read yet", never "nothing here".
 * These read what a person is told, for each page that used to say "nothing" over a read that had only failed.
 */
const sizeOf = (schema: any): number => {
  const svc = Object.create(AnthropicService.prototype) as any;
  let n = 0;
  (function walk(x: any) {
    if (!x || typeof x !== 'object') return;
    for (const v of Object.values(x.properties ?? {})) { n += 1; walk(v); }
    if (x.items) walk(x.items);
  })(svc.convertSchema(schema));
  return n;
};

describe('the request the assessment sends the model', () => {
  it('does not repeat the three marks on every section (the 400 INVALID_ARGUMENT on every read of the 15 November run)', () => {
    const json = JSON.stringify(THE_ASSESSMENT_SCHEMA);
    expect(json.match(/"aboutWhom"/g)).toHaveLength(1);
    expect(json.match(/"wellbeing"/g)).toHaveLength(1);
    expect(json.match(/"cannotBeTrue"/g)).toHaveLength(1);
    /* It was 306 fields with the three marks on every item; it is 215 with them said once. 222 since 22 November: a goal the lead changes
       carries the goals it replaces, why, and whether that stops the work (90da721ea), proven with the real model on the bed. */
    /* 226 since staging's release of 6 December 2026 (b60842062), merged into this batch: the blocker follow-up line it shares with the rules. */
    /* 228 since round 4, group G part 2: a set-up rule or note names the key fact it says again (keyFacts), proven with the real model on
       copies of the bed (a set-up and twelve check-ins read again, no refusal). */
    /* 229 since fix round 28, BA: what happened to an open promise carries the day it happened (`on`), so a promise kept on Tuesday and told
       on Friday is kept on Tuesday. One string field; not yet run against the real model on a bed copy. */
    expect(sizeOf(THE_ASSESSMENT_SCHEMA.input_schema)).toBeLessThanOrEqual(229);
  });

  it('reads the marks back onto their items, so who may see a line and what cannot be true are read as before', () => {
    const said = new Map<number, string>([[1, 'Remy has sold 5 units this month'], [2, 'My mum is in hospital'], [3, 'I sold 10,000 freezers today']]);
    const answer = {
      summary: 'x', nothingToRecord: [],
      numbers: [{ words: 'Remy has sold 5 units this month', from: [1], figure: '5' }],
      everythingElse: [{ words: 'My mum is in hospital', from: [2] }],
      claims: [{ words: 'I sold 10,000 freezers today', from: [3], claim: 'sold 10,000 freezers' }],
      marks: [
        { words: 'remy has sold 5 units this month', aboutWhom: 'Remy' },
        { words: 'My mum is in hospital', wellbeing: true },
        { words: 'I sold 10,000 freezers today', cannotBeTrue: 'No one person sells that many in a day.' },
      ],
    };
    expect(withTheMarksOnTheItems(answer).numbers[0].aboutWhom).toBe('Remy');
    const parts: any = thePartsFrom(answer, said, { hasSetup: false, previous: null, givenRole: null, read: 1, isTheLead: true });
    expect(parts.numbers[0].aboutWhom).toBe('Remy');
    expect(parts.everythingElse[0].whoMaySee).toBe('the person only');
    expect(parts.claims[0].cannotBeTrue).toBe('No one person sells that many in a day.');
  });
});

describe('a conversation whose read failed', () => {
  const failed = async () => {
    const row: any = {
      id: 'c1', groundId: 'g1', participantId: 'p1', sessionNumber: 1, startedAt: new Date(), completedAt: new Date(), whatWeHave: null, sessionReport: null,
      turns: [{ id: 't1', role: 'PERSON', content: 'We sold 30 units this week and Joel says leads are the blocker.', createdAt: new Date() }],
      participant: { partyType: 'MEMBER', nameGiven: 'Mary', roleAsDescribed: null, user: { firstName: 'Mary', lastName: 'W', jobTitle: null } },
      ground: { label: 'Sales', initiator: { firstName: 'Lucy', lastName: 'L' } },
    };
    let saved: any = null;
    const prisma: any = {
      checkIn: { findUnique: async () => ({ ...row, sessionReport: saved }), findMany: async () => [], update: async ({ data }: any) => { saved = data.sessionReport; return row; } },
      groundObjective: { findMany: async () => [] }, groundCommitment: { findMany: async () => [] }, groundDocument: { findMany: async () => [] },
      groundParticipant: { findMany: async () => [], findFirst: async () => null },
    };
    const anthropic: any = { extract: async () => { throw new Error('{"error":{"code":400,"status":"INVALID_ARGUMENT"}}'); } };
    await assessTheConversation({ prisma, anthropic }, 'c1', { howItEnded: 'finished by the person', closedAt: new Date() });
    return saved;
  };

  /* Changed 18 December 2026 (it said: and keeps what the person said whole). A message kept whole could be a complaint about the lead with
     nothing left to mark it, so a read that cannot be made stores nothing in the sections; the words stay in the conversation, and the read
     is owed and run again. */
  it('is marked not read yet on the check-in, and stores nothing in the sections that it could not check', async () => {
    const column = await failed();
    expect(theReadIsStillToCome({ sessionReport: column })).toBe(true);
    expect(column.everythingElse).toEqual([]);
    expect(column.messages).toHaveLength(1);
  });

  it('is also still to come while the check-in owes the read, and is not once it has landed', () => {
    expect(theReadIsStillToCome({ writesOwed: [{ step: 'the assessment', tries: 1 }] })).toBe(true);
    /* The record owed is still to come too (fix round 2, C1): pages and Ask read the record, so while it is owed they have nothing true to say. */
    expect(theReadIsStillToCome({ writesOwed: [{ step: 'the record', tries: 1 }] })).toBe(true);
    expect(theReadIsStillToCome({ writesOwed: null, sessionReport: null })).toBe(false);
  });

  it('is counted for a check-in or for one person', async () => {
    const asked: any[] = [];
    const prisma: any = { checkIn: { findMany: async (a: any) => { asked.push(a.where); return [{ writesOwed: [{ step: 'the assessment' }] }, { writesOwed: null, sessionReport: null }]; } } };
    expect(await howManyReadsAreStillToCome(prisma, 'g1')).toBe(1);
    expect(await howManyReadsAreStillToCome(prisma, 'g1', 'p9')).toBe(1);
    expect(asked[1].participantId).toBe('p9');
  });
});

describe('what each page says while the read is still to come', () => {
  const quiet = { agreed: 0, stillOpen: 0, movedOnTargets: null, blocked: 0, waiting: 0, proof: null, numberWasSaid: false } as const;

  it('the report tiles say the read is not in, and never "None", "Nothing to compare yet" or "Nothing on record yet"', () => {
    const tiles = atAGlanceTiles({ ...quiet, readsStillToCome: 2 });
    const said = tiles.map((t) => `${t.value}. ${t.sub}`).join(' ');
    expect(said).not.toMatch(/None|Nothing to compare|Nothing on record|No target set|Nobody named/);
    expect(tiles.every((t) => t.value === 'Not read yet' && t.sub === 'Groundwork is still working out what people said. This page will fill in when it has.')).toBe(true);
  });

  it('a tile that found something is left as it was', () => {
    const tiles = atAGlanceTiles({ ...quiet, stillOpen: 1, blocked: 2, readsStillToCome: 1 });
    expect(tiles.find((t) => t.label === 'Differences')!.value).toBe('1');
    expect(tiles.find((t) => t.label === 'Blockers')!.value).toBe('2');
  });

  it('with every read in, the tiles say what they always said', () => {
    expect(atAGlanceTiles({ ...quiet, agreed: 1 }).find((t) => t.label === 'Differences')!.value).toBe('None');
  });

  it('the check-in report says it is being worked out, not that none was kept', () => {
    const now = whereASessionsReportStands({ report: null, finishedAt: new Date(), readIsStillToCome: true });
    expect(now.state).toBe('being-read');
    expect(now.says).toBe('Groundwork is still working out the report for this check-in. What you said is below, and the report will appear here when it is ready.');
    expect(whereASessionsReportStands({ report: null, finishedAt: new Date() }).says).toBe('There is no report for this check-in yet. What you said is below.');
  });

  it('the lead\'s morning says the team target is being worked out, and only says there is none when it is true', () => {
    const board = { objectives: [] };
    expect(theTargetLines(board, new Date(), 'Africa/Lagos', true).lines[0].text).toBe('Groundwork is still working out the team target from what was said, so it is not shown yet.');
    expect(theTargetLines(board, new Date(), 'Africa/Lagos', false).lines[0].text).toBe('There is no team target yet, so set one in your check-in.');
  });
});

/*
 * A READ THAT HAS NOT RUN YET IS STILL TO COME (fix round 2, C1: D-12-05, D-320A, D-360W, D-01-R1-02). Hamisi and Wairimu answered R12 and
 * no read had run, because the model was queued for ten minutes; every reader said nothing had come in.
 */
describe('answers given that no read holds yet are being read, and said so', () => {
  /* A read that has landed is stamped ready once what is written from it is written (measure.readyAt, the 21 December demo run, F2.3). */
  const read = (...turnIds: string[]) => ({ kind: 'assessment', version: 1, messages: turnIds.map((turnId, i) => ({ n: i + 1, turnId, where: 'check-in', at: null })), measure: { readyAt: '2026-12-21T08:16:30.000Z' } });
  const notReadyYet = (...turnIds: string[]) => ({ ...read(...turnIds), measure: {} });

  it('counts a check-in whose person answered and has no read yet, open or closed', () => {
    expect(theReadIsStillToCome({ sessionReport: null, turns: [{ id: 't1', content: 'Paid on Monday.' }] })).toBe(true);
    expect(theReadIsStillToCome({ sessionReport: read('t1'), turns: [{ id: 't1', content: 'Paid on Monday.' }, { id: 't2', content: 'No invoice yet.' }] })).toBe(true);
    /* The assessment holds the words, but the items it moves have not moved yet: still to come. */
    expect(theReadIsStillToCome({ sessionReport: notReadyYet('t1'), turns: [{ id: 't1', content: 'Paid on Monday.' }] })).toBe(true);
  });

  it('does not count one whose read holds everything, one with no words, or an old read that kept no turn ids', () => {
    expect(theReadIsStillToCome({ sessionReport: read('t1'), turns: [{ id: 't1', content: 'Paid on Monday.' }] })).toBe(false);
    expect(theReadIsStillToCome({ sessionReport: null, turns: [{ id: 't1', content: '  ' }] })).toBe(false);
    expect(theReadIsStillToCome({ sessionReport: read('') , turns: [{ id: 't9', content: 'Old words.' }] })).toBe(false);
  });

  it('names who answered on the check-in, and asks only for answered check-ins that are not set-ups or corrections', async () => {
    const asked: any[] = [];
    const prisma: any = { checkIn: { findMany: async (a: any) => { asked.push(a); return [
      { id: 'c1', participantId: 'p1', sessionReport: null, writesOwed: null, turns: [{ id: 't1', content: 'Paid.' }], participant: { user: { firstName: 'Hamisi' } } },
      { id: 'c2', participantId: 'p2', sessionReport: null, writesOwed: null, turns: [{ id: 't2', content: 'Nothing paid.' }], participant: { nameGiven: 'Wairimu Kamau', user: null } },
      { id: 'c3', participantId: 'p3', sessionReport: read('t3'), writesOwed: null, turns: [{ id: 't3', content: 'Done.' }], participant: { user: { firstName: 'Lilian' } } },
    ]; } } };
    const got = await theAnswersStillBeingRead(prisma, 'g1');
    expect(got.map((r) => r.firstName)).toEqual(['Hamisi', 'Wairimu']);
    expect(asked[0].where).toMatchObject({ groundId: 'g1', isSetup: false, isSelfCorrection: false });
    expect(asked[0].select.turns.where.role).toBe('PERSON');
  });

  /* D-01-R3-01: Grace answered all four questions by email; her check-in was marked finished with its closing reply and stamped minutes later. */
  it('counts a check-in by the turns of its person, whatever its status, so a finished one waiting for its stamp is still being read', async () => {
    const asked: any[] = [];
    const prisma: any = { checkIn: { findMany: async (a: any) => { asked.push(a); return []; } } };
    await theAnswersStillBeingRead(prisma, 'g1');
    expect(asked[0].where.OR).toEqual([{ completedAt: { not: null } }, { turns: { some: { role: 'PERSON' } } }]);
    expect(JSON.stringify(asked[0].where)).not.toContain('status');
  });

  it('says it in one plain sentence, for others and for you, and never with their words', () => {
    expect(theyHaveAnsweredAndItIsBeingRead(['Rehema'])).toBe('Rehema has answered, and Groundwork is reading the answers now. They will show here when it has.');
    expect(theyHaveAnsweredAndItIsBeingRead(['Hamisi', 'Wairimu'])).toBe('Hamisi and Wairimu have answered, and Groundwork is reading their answers now. They will show here when it has.');
    expect(theyHaveAnsweredAndItIsBeingRead(['you'])).toBe('You have answered, and Groundwork is reading your answers now. They will show here when it has.');
    expect(theyHaveAnsweredAndItIsBeingRead([])).toBeNull();
    const forAsk = theAnswersBeingReadForTheModel([{ firstName: 'Hamisi', label: 'R12 Kiboko tank repair' }, { firstName: 'Wairimu', label: 'R12 Kiboko tank repair' }]);
    expect(forAsk).toContain('- Hamisi, in R12 Kiboko tank repair');
    expect(forAsk).toContain('Never say that nothing has come in from them');
    expect(forAsk).not.toMatch(/paid|invoice/i);
  });
});
