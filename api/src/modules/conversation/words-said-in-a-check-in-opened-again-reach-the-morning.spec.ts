import { readFileSync } from 'fs';
import { join } from 'path';
import { ConversationService } from './conversation.service';
import { THE_ASSESSMENT_PROMPT } from './the-assessment';
import { oneReadAtATime } from './the-read-is-owed';
import { BoardListener } from '../board/board.listener';
import { theStagesKept } from '../board/a-deals-stages-are-kept';
import { whatTheRiskWriterReads } from '../board/the-risk-writer';
import { theDaySaid } from '../reports/an-item-and-its-history';
import { inTheOrganisationsDay } from '../../common/the-organisations-own-day';

/**
 * WORDS SAID IN A CHECK-IN OPENED AGAIN REACH BARAKA'S NEXT MORNING, READ ONCE THE PERSON HAS GONE QUIET (Msingi round 7, R7-14; U1, N6).
 *
 * Lerato's stock check-in closed on Wednesday 4 November after her plan, "Kisumu count is planned for Saturday 7th, all hands." On Monday
 * 9 November at 08:30 she wrote "Kisumu stock count done and loaded into Ledgerline on Saturday. Going live today.", which went into the same
 * check-in, opened again. The record was written only when a check-in closed, and hers closed again only on 10 November at 11:18, so Baraka's
 * 10 November morning (written 06:30 to 08:30 Lagos) still read "Kisumu count was due on 7 November, and no update has come in since it was
 * reported on 4 November ... still at Logged".
 *
 * Hafsah, 8 December: "do whats best for the client". The check-in is read once its person has gone quiet, by the half-hourly sweep, on the
 * product's clock: never after each message (the tester, 8 December: a whole close per message), never again for a read the model could not
 * give (the owed pass has it), and never in a way that holds a close up for ever. Played with the pack's messages, through the real door every
 * message takes (sendMessage), the real sweep's read, the real assessment, the real record writer, the real board listener and the real reading
 * the morning's risks are written from (whatTheRiskWriterReads). Only the model's answers are given. Every moment is product time.
 */
const PACK = JSON.parse(readFileSync(join(__dirname, '../../../../tests/second-org/pack/manifest.json'), 'utf8'));
const theEvent = (id: string) => (PACK.events ?? PACK).find((e: any) => e.id === id);
const PLAN = theEvent('w01-stock-03');
const DONE = theEvent('w02-stock-01');
const PLAN_WORDS = 'Kisumu count is planned for Saturday 7th, all hands.';
const DONE_WORDS = 'Kisumu stock count done and loaded into Ledgerline on Saturday.';
const FIRST_CLOSE = new Date('2026-11-04T07:45:00Z');
/* Her two answers to Groundwork's questions after the done, a few minutes apart, in the same sitting. */
const THEN_AT = ['2026-11-09T05:33:00Z', '2026-11-09T05:36:00Z'];
const THEN_SAID = ['Yes, Kisumu is taking orders on Ledgerline today.', 'Nothing else for now.'];
/* The half-hourly sweep (grounds.cron.ts, every half hour, UTC), on 9 November: 08:30, 08:40 is not a tick, 09:00 and 09:30 Nairobi. */
const SWEEP_0830 = new Date('2026-11-09T05:30:00Z');
const SWEEP_0900 = new Date('2026-11-09T06:00:00Z');
const SWEEP_0930 = new Date('2026-11-09T06:30:00Z');
const SWEEP_1000 = new Date('2026-11-09T07:00:00Z');
const SWEEP_1030 = new Date('2026-11-09T07:30:00Z');
const SWEEP_1100 = new Date('2026-11-09T08:00:00Z');
/* 06:30 in Lagos on Tuesday 10 November, when Baraka's morning is written. */
const BARAKAS_MORNING = new Date('2026-11-10T05:30:00Z');
const inNairobi = <T>(work: () => T): T => inTheOrganisationsDay('Africa/Nairobi', work);

/* What the model reads in her check-in: at the first close, her plan; read again, her plan and the done. */
const READ_AT_THE_FIRST_CLOSE = { summary: 'Lerato planned the Kisumu count for Saturday.', nothingToRecord: [], workUpdates: [{ words: PLAN_WORDS, from: [1] }] };
const READ_WITH_THE_DONE = {
  summary: 'Lerato planned the Kisumu count for Saturday and then said it was done and loaded.', nothingToRecord: [],
  workUpdates: [{ words: PLAN_WORDS, from: [1] }, { words: DONE_WORDS, from: [2] }, { words: 'Going live today.', from: [2] }],
};
const THE_MODEL_FAILS = 'fails';
const THE_MODEL_NEVER_ANSWERS = 'never answers';
const THE_CEILING_MS = 10 * 60 * 1000;

/** Lerato's check-in, the record, the board's items, and the one service every message, sweep and close goes through. */
/* Each test's check-in is its own: a read the model never answers keeps its check-in's place in the one read at a time (oneReadAtATime,
   D-12-R12-04) past the test that started it, and the next test's first close goes through the same gate. */
let beds = 0;
function theStockCheckIn() {
  const ID = `c-lerato-${++beds}`;
  const turns: any[] = [
    { id: 't0', role: 'AI', content: 'How is the stock system going at your depots this week?', createdAt: new Date('2026-11-04T07:30:00Z') },
    { id: 't1', role: 'PERSON', content: PLAN.text, createdAt: new Date(PLAN.at) },
    { id: 't2', role: 'AI', content: 'Thank you, Lerato. That is everything for this week.', createdAt: new Date('2026-11-04T07:41:00Z') },
  ];
  const lines: any[] = [];
  const items: any[] = [{
    id: 'w-kisumu', groundId: 'g-stock', kind: 'office item', name: 'Kisumu stock count', stage: 'Logged', dueAt: new Date('2026-11-07T09:00:00Z'),
    ownerParticipantId: 'p-lerato', sourceEntryId: null, createdAt: new Date(PLAN.at), fields: { _stages: [{ stage: 'Logged', on: new Date(PLAN.at).toISOString(), by: 'check-in' }] },
  }];
  const state = { completedAt: null as Date | null, column: null as any, reads: 0, owed: [] as any[], keepingTheReadFails: false };
  const modelCalls: any[] = [];

  const people = [
    { id: 'p-baraka', userId: 'u-baraka', nameGiven: null, leftAt: null, managingOnly: false, partyType: 'INITIATOR', user: { firstName: 'Baraka', lastName: 'Mwangi' } },
    { id: 'p-lerato', userId: 'u-lerato', nameGiven: null, leftAt: null, managingOnly: false, partyType: 'PARTICIPANT', email: 'l@x.test', user: { firstName: 'Lerato', lastName: 'Nkosi' } },
  ];
  const row = () => ({
    id: ID, groundId: 'g-stock', participantId: 'p-lerato', sessionNumber: 1, status: 'IN_PROGRESS',
    startedAt: turns[0].createdAt, createdAt: turns[0].createdAt, completedAt: state.completedAt, whatWeHave: null, sessionReport: state.column,
    turns: [...turns].sort((a, b) => a.createdAt - b.createdAt),
    participant: { partyType: 'PARTICIPANT', nameGiven: null, roleAsDescribed: null, user: { firstName: 'Lerato', lastName: 'Nkosi', jobTitle: 'Depot supervisor' } },
    ground: { label: 'The new stock system, four depots', organizationId: 'org-msingi', initiator: { firstName: 'Baraka', lastName: 'Mwangi' } },
  });
  const anyModel = () => ({
    findMany: jest.fn(async () => []), findFirst: jest.fn(async () => null), findUnique: jest.fn(async () => null), count: jest.fn(async () => 0),
    create: jest.fn(async (x: any) => x?.data ?? {}), update: jest.fn(async (x: any) => x?.data ?? {}), updateMany: jest.fn(async () => ({ count: 0 })),
    createMany: jest.fn(async () => ({ count: 0 })), upsert: jest.fn(async () => ({})), deleteMany: jest.fn(async () => ({ count: 0 })),
  });
  const theirTurns = () => turns.filter((t) => t.role === 'PERSON').sort((a, b) => a.createdAt - b.createdAt);
  const prisma: any = new Proxy({
    checkIn: {
      ...anyModel(),
      findUnique: jest.fn(async ({ select }: any = {}) => (select?.writesOwed ? { writesOwed: state.owed } : select?.sessionReport && Object.keys(select).length === 1 ? { sessionReport: state.column } : row())),
      /* The sweep's question: check-ins under way again after a first close. Hers is one once it has closed, never in its first sitting. */
      findMany: jest.fn(async ({ where }: any = {}) => (where?.completedAt?.not === null && where?.status === 'IN_PROGRESS' && state.completedAt ? [row()] : [])),
      update: jest.fn(async ({ data }: any) => {
        if (data?.writesOwed !== undefined) state.owed = data.writesOwed;
        if (data?.sessionReport !== undefined && state.keepingTheReadFails) throw new Error('the database could not keep the read');
        if (data?.sessionReport !== undefined) {
          /* A read is a change to what was read; the moment it was said ready (measure) moves on its own (11 December 2026). */
          const what = (c: any) => { const a = c?.assessment ?? c ?? null; if (!a || typeof a !== 'object') return JSON.stringify(a); const { measure, ...rest } = a; return JSON.stringify(rest); };
          const before = what(state.column);
          state.column = data.sessionReport;
          if (what(state.column) !== before) state.reads += 1;
        }
        return row();
      }),
      /* The close's claim: it wins only while completedAt is not stamped, which is once. */
      updateMany: jest.fn(async ({ where }: any) => (where?.completedAt === null && state.completedAt ? { count: 0 } : { count: 1 })),
    },
    conversationTurn: {
      ...anyModel(),
      findMany: jest.fn(async () => theirTurns()),
      findFirst: jest.fn(async () => theirTurns()[0] ?? null),
    },
    ground: {
      ...anyModel(),
      findUnique: jest.fn(async () => ({
        id: 'g-stock', label: 'The new stock system, four depots', organizationId: 'org-msingi', initiatorId: 'u-baraka', brief: null, whatACompleteAnswerHolds: null,
        whoSeesTargets: null, mode: 'SHARED', scenario: 'PULSE_CHECK', kindOfWork: "an office's open items", workStages: null, participants: people,
      })),
    },
    groundParticipant: { ...anyModel(), findMany: jest.fn(async () => people) },
    organization: { ...anyModel(), findUnique: jest.fn(async () => ({ billWord: null, timeZone: 'Africa/Nairobi' })) },
    recordEntry: {
      ...anyModel(),
      findMany: jest.fn(async () => lines.map((l) => ({ ...l, checkIn: { completedAt: state.completedAt } }))),
      createMany: jest.fn(async (x: any) => { for (const d of x.data) lines.push({ id: `line-${lines.length + 1}`, aboutParticipantId: null, standing: null, disputedAt: null, ...d }); return { count: x.data.length }; }),
    },
    workItem: {
      ...anyModel(),
      findMany: jest.fn(async () => items.map((i) => ({ ...i }))),
      update: jest.fn(async ({ where, data }: any) => Object.assign(items.find((i) => i.id === where.id), data)),
    },
  }, {
    get(target: any, prop: string) {
      if (!(prop in target) && typeof prop === 'string' && !prop.startsWith('$') && prop !== 'then') target[prop] = anyModel();
      return target[prop];
    },
  });

  /* The model: the conversation's read, in turn. A read it fails gives nothing; one it never answers hangs. Nothing else is asked of it here. */
  const answers: any[] = [];
  const anthropic: any = {
    extract: jest.fn(async (system: string, asked: any[], tool?: any) => {
      if (tool?.name === 'record_what_is_said_against_the_lead') return { aboutTheLead: [] };
      if (system !== THE_ASSESSMENT_PROMPT) return null;
      /* The completeness check asks again only for words a read left out (theUnmatchedAsText): part of the same read, and here it finds nothing. */
      if (String(asked?.[0]?.content ?? '').includes('THESE WORDS WERE NOT YET RECORDED')) return null;
      const a = answers.shift() ?? null;
      modelCalls.push(a);
      /* A call the model does not answer ends at its ceiling (anthropic.service.ts, theLongestCall), as every model call does. */
      if (a === THE_MODEL_NEVER_ANSWERS) return new Promise((_, no) => setTimeout(() => no(new Error('the model call passed its ceiling')), THE_CEILING_MS));
      return a === THE_MODEL_FAILS ? null : a;
    }),
  };
  const events: any = { emit: jest.fn() };
  const svc: any = new ConversationService(prisma, { getActive: async () => null } as any, anthropic, {} as any, events, {} as any, {} as any, {} as any, { emit: jest.fn(async () => undefined) } as any, { get: () => undefined } as any);
  /* The readers of a written record that are not about the record's lines (waits, promises, aims, mentions) run as they always have, and are
     covered by their own tests: here they are quiet, so what is read is only the record and the board. */
  for (const m of ['readTheLinesJustWritten', 'extractDependencies', 'extractWorkMentions', 'keepTheAimsTheySaid', 'settleWhatTheySaidTheyWouldDo', 'writeWhatTheyPromised']) svc[m] = jest.fn(async () => null);

  /* The board's reading of the newest lines onto her items (board.listener.ts), as it runs when an assessment is ready. */
  const theBoardReads = async () => {
    const extract = jest.fn(async () => {
      const done = lines.find((l) => l.text.startsWith('Kisumu stock count done'));
      return { records: done ? [{ lineId: done.id, kind: 'office item', name: 'Kisumu stock count', stage: 'Done', sameAs: 'w-kisumu' }] : [] };
    });
    await inNairobi(() => (new BoardListener(prisma, { extract } as any) as any).readTheRecordsFrom({ groundId: 'g-stock', checkInId: ID }));
  };

  /* A message of hers, through the one door every message takes. The reply is the conversation's; it does not close. */
  let n = 3;
  const sheWrites = async (text: string, at: Date | string) => {
    svc.aSessionUnderway = jest.fn(async () => row());
    svc.sendMessage = jest.fn(async () => {
      turns.push({ id: `t${n++}`, role: 'PERSON', content: text, createdAt: new Date(at) });
      turns.push({ id: `t${n++}`, role: 'AI', content: 'Thank you, Lerato. Is Kisumu taking orders on Ledgerline today?', createdAt: new Date(new Date(at).getTime() + 60_000) });
      return { reply: 'Thank you, Lerato. Is Kisumu taking orders on Ledgerline today?', sessionComplete: false };
    });
    const answer = await ConversationService.prototype.sendMessage.call(svc, ID, 'u-lerato', text, { door: 'whatsapp' });
    /* Anything it set going is given its chance to run. */
    for (let i = 0; i < 20; i++) await new Promise((r) => setImmediate(r));
    return answer;
  };
  /* Monday 9 November: the done at 08:30, then her two answers to Groundwork's questions, at 08:33 and 08:36. */
  const herMondayMorning = async () => {
    await sheWrites(DONE.text, DONE.at);
    for (const [i, at] of THEN_AT.entries()) await sheWrites(THEN_SAID[i], at);
  };

  /* The sweep's read, at a moment on the product's clock, as grounds.cron.ts runs it every half hour. */
  const theSweepAt = (now: Date) => svc.readTheCheckInsOpenedAgainThatWentQuiet(now);

  /* The clock closes it after twelve quiet hours (grounds.cron.ts), through the one finish every close uses. */
  const theClockClosesIt = async () => {
    for (const m of ['itIsFinished', 'waitForTheCardBeingBuilt', 'theEndCardAtTheEnd', 'scoreSessionSpecificity', 'fitTheirAnswer', 'extractStatedFigures', 'extractExpectations',
      'extractWhatTheySayHappened', 'extractOperatingDifferences', 'extractObjection', 'extractRoleConfirmation', 'observeForCoaching', 'rememberStyle', 'ensureNextSession',
      'whatChangedOnTheirDealsToday']) svc[m] = jest.fn(async () => null);
    return svc.finishTheSession(row(), 'the clock', { waitForTheCard: false });
  };
  /* What the close set going, finished: the next read of this check-in in line runs only once it is done. */
  const theCloseIsWritten = () => oneReadAtATime(ID, async () => undefined);

  /* The first close, on 4 November: the record and the board as they stood after it. */
  const theFirstClose = async () => {
    answers.push(READ_AT_THE_FIRST_CLOSE);
    await svc.assessAndThenRead(row(), { howItEnded: 'finished by the person', closedAt: FIRST_CLOSE });
    state.completedAt = FIRST_CLOSE;
  };

  /* What the morning's risks are written from, on Baraka's 10 November morning: what people said, and the live items. */
  const barakasMorningReads = async () => (await whatTheRiskWriterReads({ prisma, anthropic: null, history: async () => null }, 'g-stock', BARAKAS_MORNING))!.content;

  return { svc, lines, items, state, modelCalls, answers, theFirstClose, sheWrites, herMondayMorning, theSweepAt, theBoardReads, theClockClosesIt, theCloseIsWritten, barakasMorningReads };
}

describe("words said in a check-in opened again reach Baraka's next morning, read once she has gone quiet", () => {
  afterEach(() => jest.useRealTimers());

  it('the pack holds her plan on Wednesday 4 November and the done on Monday 9 November, in Nairobi', () => {
    expect(PLAN).toMatchObject({ from: 'lerato', at: '2026-11-04T10:40:00+03:00', text: expect.stringContaining(PLAN_WORDS) });
    expect(DONE).toMatchObject({ from: 'lerato', at: '2026-11-09T08:30:00+03:00', text: expect.stringContaining(DONE_WORDS) });
  });

  it('three messages a few minutes apart are read once, after she has been quiet, on 9 November, and Baraka\'s 10 November morning reads the done', async () => {
    const bed = theStockCheckIn();
    await bed.theFirstClose();
    expect(bed.lines.map((l) => l.text)).toEqual([PLAN_WORDS]);
    expect(bed.state.reads).toBe(1);

    bed.answers.push(READ_WITH_THE_DONE);
    await bed.herMondayMorning();
    /* No read for any of the three messages: she may still be talking. */
    expect(bed.state.reads).toBe(1);
    expect(bed.modelCalls).toHaveLength(1);

    /* 08:30: the sweep runs as her first message lands; she is not quiet yet. */
    expect(await bed.theSweepAt(SWEEP_0830)).toBe(0);
    /* 09:00: quiet since 08:36, so it is read, once, on 9 November. */
    expect(await bed.theSweepAt(SWEEP_0900)).toBe(1);
    expect(bed.state.reads).toBe(2);
    /* 09:30: nothing new since that read. */
    expect(await bed.theSweepAt(SWEEP_0930)).toBe(0);
    expect(bed.state.reads).toBe(2);

    const done = bed.lines.find((l) => l.text === DONE_WORDS);
    expect(done).toBeDefined();
    expect(inNairobi(() => theDaySaid(done.createdAt))).toBe('9 November');
    expect(inNairobi(() => theDaySaid(bed.lines.find((l) => l.text === PLAN_WORDS).createdAt))).toBe('4 November');

    await bed.theBoardReads();
    const kisumu = bed.items.find((i) => i.id === 'w-kisumu');
    expect(kisumu.stage).toBe('Done');
    expect(inNairobi(() => theDaySaid(theStagesKept(kisumu.fields).find((s) => s.stage === 'Done')!.on))).toBe('9 November');

    /* What Baraka's 10 November morning is written from. Before R7-14 it held only her plan, and Kisumu live at Logged, due 7 November. */
    const morning = await bed.barakasMorningReads();
    /* Changed 25 December: since 24 December the risks are written from the check-in's account, as JSON (one-source plan, step 4). */
    const record = JSON.parse(morning.split('\n').find((l: string) => l.startsWith('{"items":'))!);
    const saidOn = (words: string) => record.said.filter((x: any) => x.said === words).map((x: any) => [x.by, x.on]);
    expect(saidOn(DONE_WORDS)).toEqual([['[p-lerato] Lerato', 'Monday 9 November']]);
    expect(saidOn(PLAN_WORDS)).toEqual([['[p-lerato] Lerato', 'Wednesday 4 November']]);
    /* The count is read with its stage, Done, which is her word that it is done (R9-4): it is never dropped from what the risks are read from. */
    /* Changed 26 December: since 5fa4abc7a a writer is handed where an item stands as its one sentence, with no `known` label beside it, and
       since 06e589c61 a stage somebody gave is said as theirs. Her word that it is done is still what the risks are read from. */
    expect(record.items.find((x: any) => x.id === 'w-kisumu')).toMatchObject({ name: 'Kisumu stock count', stands: 'done, as Lerato said, with nothing filed that shows it yet' });
  });

  it('when the clock closes it on 10 November nothing is read or written twice, and the dates hold', async () => {
    const bed = theStockCheckIn();
    await bed.theFirstClose();
    bed.answers.push(READ_WITH_THE_DONE);
    await bed.herMondayMorning();
    await bed.theSweepAt(SWEEP_0900);
    const before = bed.lines.map((l) => `${l.text} | ${l.createdAt.toISOString()}`);
    const calls = bed.modelCalls.length;

    await bed.theClockClosesIt();
    await bed.theCloseIsWritten();
    expect(bed.modelCalls).toHaveLength(calls);
    expect(bed.state.reads).toBe(2);
    const after = bed.lines.map((l) => `${l.text} | ${l.createdAt.toISOString()}`);
    expect(after).toEqual(before);
    expect(new Set(bed.lines.map((l) => l.text)).size).toBe(bed.lines.length);
    expect(after).toContain(`${PLAN_WORDS} | ${new Date(PLAN.at).toISOString()}`);
    expect(after).toContain(`${DONE_WORDS} | 2026-11-09T05:30:00.000Z`);
  });

  it('a read the model could not give is not tried again on each message or each sweep: the owed pass has it', async () => {
    const bed = theStockCheckIn();
    await bed.theFirstClose();
    bed.answers.push(THE_MODEL_FAILS, THE_MODEL_FAILS, THE_MODEL_FAILS, THE_MODEL_FAILS, THE_MODEL_FAILS);
    await bed.herMondayMorning();
    expect(bed.modelCalls).toHaveLength(1);

    await bed.theSweepAt(SWEEP_0900);
    expect(bed.modelCalls).toHaveLength(2);
    await bed.theSweepAt(SWEEP_0930);
    await bed.theSweepAt(SWEEP_1000);
    expect(bed.modelCalls).toHaveLength(2);
    /* And it is owed, for the owed pass to write again. */
    expect(bed.state.owed.map((w: any) => w.step)).toEqual(['the assessment']);
  });

  /* Changed 28 December (retest 55, D-03-R54-01): the close no longer goes ahead beside a read still running, which let two reads write at once.
     The model call that does not answer ends at its ceiling, and the close's read then runs and writes her words. */
  it('a read the model does not answer ends at the call\'s ceiling, and then the close reads and writes her words', async () => {
    jest.useFakeTimers({ doNotFake: ['Date', 'nextTick', 'setImmediate', 'queueMicrotask'] });
    const bed = theStockCheckIn();
    await bed.theFirstClose();
    bed.answers.push(THE_MODEL_NEVER_ANSWERS, READ_WITH_THE_DONE);
    await bed.herMondayMorning();
    /* The sweep's read starts and the model never answers. */
    void bed.theSweepAt(SWEEP_0900);
    for (let i = 0; i < 20; i++) await new Promise((r) => setImmediate(r));
    expect(bed.modelCalls).toHaveLength(2);

    const closed = await bed.theClockClosesIt();
    expect(closed).toMatchObject({ status: 'completed' });
    await jest.advanceTimersByTimeAsync(THE_CEILING_MS);
    for (let i = 0; i < 50 && !bed.lines.some((l) => l.text === DONE_WORDS); i++) await new Promise((r) => setImmediate(r));
    /* The close read it itself (its second read, for her two short answers, is the assessment's own completeness check). */
    expect(bed.modelCalls[2]).toBe(READ_WITH_THE_DONE);
    expect(bed.lines.find((l) => l.text === DONE_WORDS)?.createdAt.toISOString()).toBe('2026-11-09T05:30:00.000Z');
  });

  it('a read that throws and keeps nothing is tried by at most two sweeps, inside the window after the quiet, never until the twelve-hour close', async () => {
    const bed = theStockCheckIn();
    await bed.theFirstClose();
    bed.state.keepingTheReadFails = true;
    for (let i = 0; i < 10; i++) bed.answers.push(READ_WITH_THE_DONE);
    await bed.herMondayMorning();
    const before = bed.modelCalls.length;
    /* Quiet since 08:36: the window is 08:46 to 09:46. */
    for (const at of [SWEEP_0900, SWEEP_0930, SWEEP_1000, SWEEP_1030, SWEEP_1100]) await bed.theSweepAt(at);
    const reads = bed.modelCalls.slice(before).filter((a) => a === READ_WITH_THE_DONE);
    expect(reads.length).toBeGreaterThan(0);
    /* Each try is one read (the assessment's own second read for the short answers comes from the same try): two sweeps, at most. */
    expect(bed.modelCalls.length - before).toBeLessThanOrEqual(4);
    expect(bed.lines.map((l) => l.text)).toEqual([PLAN_WORDS]);
  });

  it('a first sitting is never read by the sweep: its record is written when it ends', async () => {
    const bed = theStockCheckIn();
    bed.answers.push(READ_WITH_THE_DONE);
    /* Her check-in was never finished: an answer in it is a conversation still going on. */
    await bed.herMondayMorning();
    expect(await bed.theSweepAt(SWEEP_1000)).toBe(0);
    expect(bed.modelCalls).toHaveLength(0);
    expect(bed.lines).toHaveLength(0);
  });
});

describe('one sweep reads a bounded number of check-ins opened again, the longest quiet first', () => {
  /* Twelve check-ins opened again, each quiet since a different minute of the 08:00 hour, all inside the window at 09:00. */
  function twelveCheckIns() {
    const lastAt = new Map<string, Date>();
    for (let i = 0; i < 12; i++) lastAt.set(`c-${i}`, new Date(Date.parse('2026-11-09T05:00:00Z') + (11 - i) * 60_000));
    const prisma: any = {
      checkIn: { findMany: jest.fn(async () => [...lastAt.keys()].map((id) => ({ id, groundId: 'g-stock', participantId: `p-${id}`, sessionNumber: 1, completedAt: FIRST_CLOSE }))) },
      conversationTurn: { findMany: jest.fn(async ({ where }: any) => [{ id: `${where.checkInId}-t`, content: 'Something new.', createdAt: lastAt.get(where.checkInId) }]) },
    };
    const svc: any = Object.create(ConversationService.prototype);
    Object.assign(svc, { prisma, logger: { log: jest.fn(), warn: jest.fn(), error: jest.fn() } });
    const readInTurn: string[] = [];
    svc.readAgainAfterTheQuiet = jest.fn(async (c: any) => { readInTurn.push(c.id); return true; });
    return { svc, readInTurn };
  }

  it('at most ten in one sweep, the longest quiet first; the other two are the next sweep\'s, still in the window', async () => {
    const { svc, readInTurn } = twelveCheckIns();
    expect(await svc.readTheCheckInsOpenedAgainThatWentQuiet(SWEEP_0900)).toBe(10);
    expect(readInTurn).toEqual(['c-11', 'c-10', 'c-9', 'c-8', 'c-7', 'c-6', 'c-5', 'c-4', 'c-3', 'c-2']);
  });

  it('no new read is started once the sweep has spent its few minutes', async () => {
    const { svc, readInTurn } = twelveCheckIns();
    let clock = Date.parse('2026-11-09T06:00:00Z');
    const now = jest.spyOn(Date, 'now').mockImplementation(() => clock);
    svc.readAgainAfterTheQuiet = jest.fn(async (c: any) => { readInTurn.push(c.id); clock += 2 * 60_000; return true; });
    try {
      await svc.readTheCheckInsOpenedAgainThatWentQuiet(SWEEP_0900);
    } finally { now.mockRestore(); }
    /* Two minutes each: after three, six minutes have gone, past the five-minute budget. */
    expect(readInTurn).toEqual(['c-11', 'c-10', 'c-9']);
  });
});
