import { ConversationService } from './conversation.service';
import { assessTheConversation } from './assess-the-conversation';
import { theRecordLinesIn } from './the-record-from-the-assessment';
import { whatTheyAreWaitingOn } from './the-assessment';
import { theBlockers, ALineForTheBlockers } from '../board/the-blockers';
import { WhoIsReading } from '../board/the-switchboards-own-sections';
import { theDaySaid } from '../reports/an-item-and-its-history';
import { inTheOrganisationsDay } from '../../common/the-organisations-own-day';

/**
 * THE SAME WAIT, SAID ON TWO DAYS OF A CHECK-IN THAT WAS OPENED AGAIN, READS THE FIRST DAY (Halden quarter, R7-15).
 *
 * Mercy's check-in closed on Wednesday 4 November after she said she was waiting for Joseph's samples. On Monday 9 November she wrote
 * about the same wait again, and her message went into the same check-in, opened again. Since R7-1 a line keeps the moment of the words
 * it holds, and a reading of the same words from her 9 November message, listed first, dated the line 9 November. And where she said
 * it in other words the second time, the wait was dated by the words of 9 November alone, so Grace read it as first raised that day.
 * A wait is raised when it was first said, so both read 4 November. Read in Nairobi, as Grace reads them.
 */
const FOUR_NOVEMBER = '2026-11-04T07:40:00.000Z';
const NINE_NOVEMBER = '2026-11-09T05:30:00.000Z';
const CLOSED_AGAIN = new Date('2026-11-10T08:18:00Z');
const inNairobi = <T>(work: () => T): T => inTheOrganisationsDay('Africa/Nairobi', work);
const SAMPLES = 'waiting on Joseph for the samples';

const theTurns = (first: string, second: string) => [
  { id: 't0', role: 'AI', content: 'How is the work going this week?', createdAt: new Date('2026-11-04T07:30:00Z') },
  { id: 't1', role: 'PERSON', content: first, createdAt: new Date(FOUR_NOVEMBER) },
  { id: 't2', role: 'AI', content: 'Thank you, Mercy. That is everything for this week.', createdAt: new Date('2026-11-04T07:41:00Z') },
  { id: 't3', role: 'PERSON', content: second, createdAt: new Date(NINE_NOVEMBER) },
  { id: 't4', role: 'AI', content: 'Thank you. What happens next?', createdAt: new Date('2026-11-09T05:31:00Z') },
];

/* Mercy's check-in read again at its second close, with what the model answered. */
async function theAssessmentAtTheSecondClose(turns: any[], read: object) {
  const prisma: any = {
    checkIn: {
      findUnique: jest.fn(async () => ({
        id: 'c-mercy', groundId: 'g-sales', participantId: 'p-mercy', sessionNumber: 1,
        startedAt: turns[0].createdAt, completedAt: new Date('2026-11-04T07:45:00Z'), whatWeHave: null, sessionReport: null, turns,
        participant: { partyType: 'PARTICIPANT', nameGiven: null, roleAsDescribed: null, user: { firstName: 'Mercy', lastName: 'Wambui', jobTitle: 'Sales' } },
        ground: { label: 'Sales team, Q4', initiator: { firstName: 'Grace', lastName: 'Otieno' } },
      })),
      findMany: jest.fn(async () => []),
      update: jest.fn(async () => ({})),
    },
    groundObjective: { findMany: jest.fn(async () => []) },
    groundParticipant: { findMany: jest.fn(async () => []) },
    groundCommitment: { findMany: jest.fn(async () => []) },
  };
  const answers = [{ summary: 'Mercy is waiting on Joseph for the samples.', nothingToRecord: [], ...read }];
  const deps: any = {
    prisma,
    anthropic: { extract: jest.fn(async (_s: string, _h: any[], tool?: any) => (tool?.name === 'record_what_is_said_against_the_lead' ? { aboutTheLead: [] } : answers.shift() ?? null)) },
    prompts: { getActive: async () => null },
    events: { emit: () => undefined },
    logger: { log: () => undefined, warn: () => undefined },
  };
  return (await assessTheConversation(deps, 'c-mercy', { howItEnded: 'closed by the clock', closedAt: CLOSED_AGAIN } as any))!;
}

/* The waits writer, as it runs at the second close (conversation.service.ts, extractDependencies), with no wait row before it. */
async function theWaitsWritten(a: any, turns: any[]) {
  const waits: any[] = [];
  const prisma: any = new Proxy({
    ground: { findMany: jest.fn(async () => []), findUnique: jest.fn(async () => ({ mode: 'SHARED', scenario: 'PULSE_CHECK', organizationId: 'org-1', participants: [{ id: 'p-mercy', email: 'm@x.test', user: { firstName: 'Mercy', lastName: 'Wambui' } }, { id: 'p-joseph', email: 'j@x.test', user: { firstName: 'Joseph', lastName: 'Kariuki' } }] })) },
    conversationTurn: { findMany: jest.fn(async () => turns), findFirst: jest.fn(async () => ({ createdAt: turns[1].createdAt })) },
    checkIn: {
      findUnique: jest.fn(async ({ select }: any) => (select?.sessionReport ? { sessionReport: a } : { sessionNumber: 1, completedAt: CLOSED_AGAIN, startedAt: turns[0].createdAt, createdAt: turns[0].createdAt })),
      findMany: jest.fn(async () => []),
    },
    groundDependency: {
      findMany: jest.fn(async () => []),
      create: jest.fn(async (x: any) => { waits.push(x.data); return { id: `wait-${waits.length}`, ...x.data }; }),
      update: jest.fn(async (x: any) => x),
    },
  }, {
    get(target: any, prop: string) {
      if (!(prop in target) && typeof prop === 'string' && !prop.startsWith('$') && prop !== 'then') {
        target[prop] = { findMany: jest.fn(async () => []), findFirst: jest.fn(async () => null), findUnique: jest.fn(async () => null), count: jest.fn(async () => 0), update: jest.fn(async (x: any) => x), updateMany: jest.fn(async () => ({ count: 0 })), createMany: jest.fn(async () => ({ count: 0 })) };
      }
      return target[prop];
    },
  });
  const svc: any = new ConversationService(prisma, {} as any, {} as any, {} as any, { emit: jest.fn() } as any, {} as any, {} as any, {} as any, { emit: jest.fn(() => Promise.resolve()) } as any, {} as any);
  await svc.extractDependencies('c-mercy', 'p-mercy', 'g-sales');
  return waits;
}

const NAMES: Record<string, string> = { 'p-grace': 'Grace', 'p-mercy': 'Mercy', 'p-joseph': 'Joseph' };
function asReader(meId: string): WhoIsReading {
  const lead = meId === 'p-grace';
  return {
    meId,
    mayReadEveryone: lead,
    theLeadsId: 'p-grace',
    personMayBeRead: (p) => lead || p === meId,
    handoffMayBeRead: (d) => lead || d.fromParticipantId === meId || d.onParticipantId === meId,
    commitmentMayBeRead: (c) => lead || c.participantId === meId,
    nameOf: (p) => (p === meId ? 'You' : NAMES[p] ?? null),
    aColleague: () => 'A colleague',
  };
}

/* What each reader of the board is told about how often it was raised. */
function theRaisedTextFor(meId: string, wait: any, a: any) {
  const lines: ALineForTheBlockers[] = theRecordLinesIn(a, () => true).map((l, i) => ({
    id: `l-${i}`, participantId: 'p-mercy', text: l.text, mark: 'stated', wordsMayBeRead: true, createdAt: l.saidAt, checkInId: 'c-mercy',
  }));
  const row = { id: 'wait-1', triedSaid: null, escalatedAt: null, dueSaid: null, dueOn: null, clearedAt: null, ...wait, createdAt: wait.createdAt.toISOString() };
  return inNairobi(() => theBlockers([row], [], lines, (id) => (id === 'c-mercy' ? 1 : null), asReader(meId), new Date('2026-11-12T06:00:00Z'), {})[0]?.raised?.says);
}

describe('the same words said on two days of a check-in that was opened again', () => {
  it('a line whose words she said on 4 and on 9 November reads 4 November, even when the 9 November reading is listed first', async () => {
    const a = await theAssessmentAtTheSecondClose(theTurns(`I am ${SAMPLES}.`, `Still ${SAMPLES}.`), {
      blockers: [{ words: SAMPLES, what: 'the samples', onName: 'Joseph', status: 'WAITING', from: [2] }],
      everythingElse: [{ words: SAMPLES, from: [1] }],
    });
    const lines = theRecordLinesIn(a, () => true);
    expect(lines).toHaveLength(1);
    expect(lines[0].saidAt).toBe(FOUR_NOVEMBER);
    expect(inNairobi(() => theDaySaid(lines[0].saidAt))).toBe('4 November');
  });

  it('where the 9 November words are longer, the line keeps its own words and their own day, as before', async () => {
    const a = await theAssessmentAtTheSecondClose(theTurns(`I am ${SAMPLES}.`, `Still ${SAMPLES}, and Peter is asking.`), {
      blockers: [{ words: `Still ${SAMPLES}, and Peter is asking.`, what: 'the samples', onName: 'Joseph', status: 'WAITING', from: [2] }],
      everythingElse: [{ words: SAMPLES, from: [1] }],
    });
    const lines = theRecordLinesIn(a, () => true);
    expect(lines).toHaveLength(1);
    expect(lines[0].saidAt).toBe(NINE_NOVEMBER);
  });
});

describe('a wait said in other words on its second day is still raised on the first', () => {
  const TURNS = theTurns("Joseph hasn't sent the samples yet.", `Still ${SAMPLES}.`);
  const READ = { blockers: [{ words: `Still ${SAMPLES}.`, what: 'the samples', onName: 'Joseph', status: 'WAITING', from: [1, 2] }] };

  it('the wait is first raised on 4 November, and the line of her 9 November words keeps 9 November', async () => {
    const a = await theAssessmentAtTheSecondClose(TURNS, READ);
    const [wait] = whatTheyAreWaitingOn(a);
    expect(wait.raisedAt).toBe(FOUR_NOVEMBER);
    /* Her 9 November words are dated by the message they are in, as R7-1 made them. */
    expect(wait.saidAt).toBe(NINE_NOVEMBER);
    expect(theRecordLinesIn(a, () => true)[0].saidAt).toBe(NINE_NOVEMBER);
  });

  it('the wait row is dated 4 November, and Grace, Mercy and Joseph each read that it was first raised on 4 November', async () => {
    const a = await theAssessmentAtTheSecondClose(TURNS, READ);
    const waits = await theWaitsWritten(a, TURNS);
    expect(waits).toHaveLength(1);
    expect(waits[0]).toMatchObject({ fromParticipantId: 'p-mercy', onParticipantId: 'p-joseph', createdAt: new Date(FOUR_NOVEMBER) });
    for (const who of ['p-grace', 'p-mercy', 'p-joseph']) expect(theRaisedTextFor(who, waits[0], a)).toBe(who === 'p-mercy' ? 'You told us on 4 November.' : 'Mercy told us on 4 November.');
  });

  /* Changed 25 December: since retest 14 (D-02-R14-05, U2) this read never ends a wait. It is written open on its first day, and ends only on the
     line that shows it is over, by the one reader of that (a-wait-is-over-from-what-it-means.ts), which has its own specs. */
  it('a wait read as over in her 9 November words is dated by the day it was raised, and is not ended by this read', async () => {
    const a = await theAssessmentAtTheSecondClose(theTurns("Joseph hasn't sent the samples yet.", 'Joseph brought the samples this morning.'), {
      blockers: [{ words: 'Joseph brought the samples this morning.', what: 'the samples', onName: 'Joseph', status: 'CLEARED', from: [1, 2] }],
    });
    const waits = await theWaitsWritten(a, TURNS);
    expect(waits[0]).toMatchObject({ createdAt: new Date(FOUR_NOVEMBER), status: 'WAITING' });
    expect(waits[0].clearedAt ?? null).toBeNull();
  });
});

/*
 * A DAY SAID ABOUT THE ASKING IS COUNTED FROM THE DAY THEY ASKED (fix plan 19, Y5: D-02-R19-05). Zawadi told her check-in on 18 January that
 * she asked Wairimu for two plug heads "on Wednesday the 13th, she said by Thursday"; the wait was stored as due 21 January, counted from the
 * 18th, while Ask and her row said Thursday 14 January.
 */
describe('a wait due by a day said at the asking', () => {
  it('is due on the day after the asking, not a week after she said it', async () => {
    const turns = theTurns('The week went well.', 'I asked Joseph for the samples on Monday the 2nd, he said by Thursday.');
    const a = await theAssessmentAtTheSecondClose(turns, {
      blockers: [{ words: 'I asked Joseph for the samples on Monday the 2nd, he said by Thursday.', what: 'the samples', onName: 'Joseph', status: 'WAITING', dueSaid: 'by Thursday', sinceDay: '2026-11-02', from: [2] }],
    });
    const [wait] = await theWaitsWritten(a, turns);
    expect(wait.dueSaid).toBe('by Thursday');
    expect(inNairobi(() => theDaySaid(new Date(wait.dueOn).toISOString()))).toBe('5 November');
  });
});

/*
 * WHAT WAS TRIED IS SAID WITH THE DAY ITS WORDS WERE SAID (fix round 28, BE: D-02-R28-06). Kevin said on Friday 22 January "I asked her again on
 * Wednesday" about a wait he first raised on Monday 18 January; Still open read "Kevin said on Monday 18 January, \"I asked her again on
 * Wednesday.\"". The words were kept, their day was not, and the reader fell back to the day the wait was raised. Here Mercy raises the wait on
 * 4 November and says what she tried on 9 November.
 */
describe('what she tried, said on the second day of a wait raised on the first', () => {
  const TRIED = 'I asked Joseph again on Friday and he still has not sent them.';
  const TURNS = theTurns("Joseph hasn't sent the samples yet.", TRIED);
  const READ = { blockers: [{ words: TRIED, what: 'the samples', onName: 'Joseph', status: 'WAITING', triedSaid: 'I asked Joseph again on Friday', from: [1, 2] }] };

  it('is written with the moment of her 9 November message, beside the wait raised on 4 November', async () => {
    const a = await theAssessmentAtTheSecondClose(TURNS, READ);
    const [wait] = await theWaitsWritten(a, TURNS);
    expect(wait).toMatchObject({ createdAt: new Date(FOUR_NOVEMBER), triedSaid: 'I asked Joseph again on Friday', triedSaidAt: new Date(NINE_NOVEMBER) });
  });

  it('and Still open, read from the wait table, says she said it on Monday 9 November', async () => {
    const a = await theAssessmentAtTheSecondClose(TURNS, READ);
    const [wait] = await theWaitsWritten(a, TURNS);
    // eslint-disable-next-line @typescript-eslint/no-var-requires
    const { theWaitsOverTime } = require('../reports/the-waits-in-what-the-record-shows');
    /* The table gives back only what is asked for, as the database does. */
    const only = (row: any, select: any) => Object.fromEntries(Object.keys(select).filter((k) => select[k] === true).map((k) => [k, row[k] ?? null]));
    const prisma: any = {
      groundDependency: { findMany: jest.fn(async ({ select }: any) => [only({ ...wait, status: 'WAITING', escalatedAt: null }, select)]) },
      checkIn: { findMany: jest.fn(async () => [{ participantId: 'p-mercy', sessionNumber: 1 }]) },
    };
    const [said] = await inNairobi(() => theWaitsOverTime(prisma, 'g-sales', (id: string | null) => NAMES[id ?? ''] ?? 'somebody', 1));
    console.log(`WHAT STILL OPEN SAYS\n${said.say}`);
    expect(said.say).toContain('Mercy said on Monday 9 November, “I asked Joseph again on Friday.”');
    expect(said.say).not.toContain('4 November');
  });
});
