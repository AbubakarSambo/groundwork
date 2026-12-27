import { isTheCheck, NOTHING_FOUND } from '../account/the-writers-check.stand-in';
import { readFileSync } from 'fs';
import { join } from 'path';
import { AssistantService } from './assistant.service';
import { aCheckInWithItsRounds } from './__fixtures__/a-check-in-with-its-rounds';
import { route } from './the-router-is-deterministic';
import { safeToUse } from './the-model-words-it-and-nothing-more';
import { nameMatches, theNameAsked, whenTheyAsked, I_CANNOT_SHOW_YOU_THAT } from './what-they-said-that-you-may-read';
import { theOneToDoFirst, NOTHING_TO_PUT_FIRST } from './what-to-do-next';
import { whichQuestion, answerAGuest, fromTheServedReport } from '../ask/a-guest-asks-only-about-their-own-check-in';

/**
 * WEEK 17: "WHAT DID FEMI SAY LAST WEEK?" AND "WHAT SHOULD I DO NEXT?", AS EACH PERSON READS THEM.
 *
 * One organisation, Baridi. Wairimu leads "Sales team, Q3" (Miriam and Femi are in it) and leads "Performance plan,
 * Femi" (only Femi is in it). Yemi has answered "Kilimani launch" while it is still open. Grace is an admin who is in
 * none of them. Lola is an admin too, and she was not given access to the performance plan. Tom is a member who is in
 * no check-in. Kofi is a guest.
 *
 * The assistant is the real one. The database is pretend, and so is the report: the pretend report serves each
 * reader what the real one serves them (the lead everything, a colleague a finished round's lines and an open
 * round's wall, a stranger nothing), and records who it was called for. What is tested is what each person READS.
 */
const ORG = 'org-baridi';
const NOW = new Date('2026-10-01T09:00:00Z');
const LAST_WEEK = new Date('2026-09-24T10:00:00Z');
const SALES = 'Sales team, Q3';

const people = {
  wairimu: { id: 'pe-wairimu', externalId: 'x-wairimu', email: 'wairimu@baridi.test', linkedUserId: 'u-wairimu', role: 'LEAD' },
  miriam: { id: 'pe-miriam', externalId: 'x-miriam', email: 'miriam@baridi.test', linkedUserId: 'u-miriam', role: 'MEMBER' },
  femi: { id: 'pe-femi', externalId: 'x-femi', email: 'femi@baridi.test', linkedUserId: 'u-femi', role: 'MEMBER' },
  yemi: { id: 'pe-yemi', externalId: 'x-yemi', email: 'yemi@baridi.test', linkedUserId: 'u-yemi', role: 'MEMBER' },
  grace: { id: 'pe-grace', externalId: 'x-grace', email: 'grace@baridi.test', linkedUserId: 'u-grace', role: 'ADMIN' },
  lola: { id: 'pe-lola', externalId: 'x-lola', email: 'lola@baridi.test', linkedUserId: 'u-lola', role: 'ADMIN' },
  tom: { id: 'pe-tom', externalId: 'x-tom', email: 'tom@baridi.test', linkedUserId: 'u-tom', role: 'MEMBER' },
} as const;
type Who = keyof typeof people;

const GROUNDS = [
  { id: 'g-sales', organizationId: ORG, label: SALES, scenario: 'REALIGN_TEAM', initiatorId: 'u-wairimu', createdByUserId: 'u-wairimu', createdAt: new Date(3), participants: [{ userId: 'u-wairimu' }, { userId: 'u-miriam' }, { userId: 'u-femi' }], report: { releasedAt: new Date('2026-09-25T10:00:00Z'), releasedSessions: null } },
  { id: 'g-pip', organizationId: ORG, label: 'Performance plan, Femi', scenario: 'PIP', initiatorId: 'u-wairimu', createdByUserId: 'u-wairimu', createdAt: new Date(2), participants: [{ userId: 'u-femi' }], report: { releasedAt: new Date('2026-09-29T10:00:00Z'), releasedSessions: null } },
  { id: 'g-open', organizationId: ORG, label: 'Kilimani launch', scenario: 'REALIGN_TEAM', initiatorId: 'u-wairimu', createdByUserId: 'u-wairimu', createdAt: new Date(1), participants: [{ userId: 'u-wairimu' }, { userId: 'u-miriam' }, { userId: 'u-yemi' }], report: { releasedAt: new Date('2026-09-30T12:00:00Z'), releasedSessions: null } },
];

/**
 * A where clause on check-ins, read the way the database would for the reads these answers make: by id, by who runs it, made it or is in
 * it, by its kind (an admin's list leaves out an evaluation she was not given, groundsAViewerMayList), and NOT. Taught the kind and who
 * made it on 25 December 2026: the fake read the admin's clause as matching nothing, so an admin was listed no check-in at all.
 */
function theGroundsWhere(where: any): typeof GROUNDS {
  const byOr = (or: any[], g: (typeof GROUNDS)[number]) => or.some((o: any) => (o.initiatorId && o.initiatorId === g.initiatorId)
    || (o.createdByUserId && o.createdByUserId === g.createdByUserId)
    || (o.scenario?.notIn && !o.scenario.notIn.includes(g.scenario))
    || (o.participants?.some?.userId && g.participants.some((p) => p.userId === o.participants.some.userId)));
  return GROUNDS.filter((g) => (!where?.id || (typeof where.id === 'string' ? g.id === where.id : !where.id.in || where.id.in.includes(g.id)))
    && (!where?.OR || byOr(where.OR, g))
    && (!where?.NOT?.OR || !byOr(where.NOT.OR, g)));
}

/** The rounds finished on each check-in, and the day. */
const ROUNDS: Record<string, { sessionNumber: number; completedAt: Date }[]> = {
  'g-sales': [{ sessionNumber: 1, completedAt: new Date('2026-09-10T10:00:00Z') }, { sessionNumber: 2, completedAt: LAST_WEEK }],
  'g-pip': [{ sessionNumber: 1, completedAt: new Date('2026-09-28T10:00:00Z') }],
  'g-open': [{ sessionNumber: 1, completedAt: new Date('2026-09-30T10:00:00Z') }],
};

const FEMI_LINES = ['Shipped the price list to Harbor Foods.', 'Still waiting on finance for the Green Mart terms.'];
const MIRIAM_LINES = ['Called Westgate Deli and they want January.'];
const PIP_LINES = ['PIP-FEMI-LINE: I missed the July target.'];
const YEMI_LINES = ['YEMI-OPEN-LINE: the Kilimani shop is not ready.'];
/* Groundwork's own sentence for Miriam's round, as fillWhatEachPersonSaid writes it: a paraphrase, never a quote. */
const FEMI_IN_OUR_WORDS = 'Femi sent the price list to Harbor Foods and is waiting for finance on the Green Mart terms.';
const MIRIAM_IN_OUR_WORDS = 'Miriam spoke to Westgate Deli, and they would like to start in January.';
const WALL = 'This person has answered, and what they said opens to you when the team\'s report is shared.';

/** Who each reader is called for, so a test can say the report was only ever read AS the asker. */
const readsMadeFor: { groundId: string; sessionNumber: number; userId: string }[] = [];

/** What the real served report gives each reader of a round: the lead every line, the others only what is released. */
const report = {
  sessionReport: jest.fn(async (groundId: string, sessionNumber: number, userId: string) => {
    readsMadeFor.push({ groundId, sessionNumber, userId });
    const ground = GROUNDS.find((g) => g.id === groundId)!;
    const inIt = ground.participants.some((p) => p.userId === userId);
    const runsIt = ground.initiatorId === userId;
    const isAdmin = userId === 'u-grace' || userId === 'u-lola';
    if (!inIt && !runsIt && !isAdmin) throw new Error('That check-in could not be found, so go back to your check-ins and open it from the list.');
    const released = groundId !== 'g-open';
    const rows: Record<string, { name: string; lines: string[]; saying?: string }[]> = {
      'g-sales': [{ name: 'Femi', lines: FEMI_LINES, saying: FEMI_IN_OUR_WORDS }, { name: 'Miriam', lines: MIRIAM_LINES, saying: MIRIAM_IN_OUR_WORDS }],
      'g-pip': [{ name: 'Femi', lines: PIP_LINES }],
      'g-open': [{ name: 'Yemi', lines: YEMI_LINES }],
    };
    const theirs: Record<string, string> = { 'u-femi': 'Femi', 'u-miriam': 'Miriam', 'u-yemi': 'Yemi' };
    return {
      whatEachPersonSaid: rows[groundId].map((r) => {
        const isYou = theirs[userId] === r.name;
        const reads = runsIt || isAdmin || isYou || released;
        /* Exact words go only to the people in the check-in (Hafsah, 22 November 2026): an admin who is not in it reads the report's own sentence. */
        if (reads && !inIt && !runsIt) return { who: r.name, isYou, lines: [], ...(r.saying ? { saying: r.saying } : {}) };
        return reads
          ? { who: r.name, isYou, lines: r.lines, ...(r.saying ? { saying: r.saying } : {}) }
          : { who: r.name, isYou, lines: [], saying: WALL };
      }),
    };
  }),
};

function harness(as: Who, opts: { commitments?: any[]; toDos?: any[]; waiting?: any[]; model?: string; reading?: 'unclear'; answer?: any } = {}) {
  const tables: string[] = [];
  const turns: any[] = [];
  const me = people[as];
  const allowed = new Set(['person', 'organizationMembership', 'ground', 'checkIn', 'assistantProposal', 'assistantTurn', 'commitment', 'todo']);
  const prisma: any = new Proxy({
    person: {
      findFirst: jest.fn(async ({ where }: any) => {
        const p = Object.values(people).find((x) => (where.id ? x.id === where.id : x.externalId === where.externalId));
        return p ? { ...p, active: true } : null;
      }),
      findMany: jest.fn(async () => Object.values(people).map((p) => ({ linkedUserId: p.linkedUserId, department: null }))),
    },
    organizationMembership: { findUnique: jest.fn(async ({ where }: any) => {
      const p = Object.values(people).find((x) => x.linkedUserId === where.userId_organizationId.userId);
      return p ? { role: p.role } : null;
    }) },
    ground: { findMany: jest.fn(async (a: any) => theGroundsWhere(a?.where)), findUnique: jest.fn(async ({ where }: any) => { const g = GROUNDS.find((x) => x.id === where.id); return g ? aCheckInWithItsRounds(g, ROUNDS[g.id] ?? []) : null; }) },
    checkIn: { findMany: jest.fn(async ({ where }: any) => ROUNDS[where.groundId] ?? []) },
    assistantProposal: { findFirst: jest.fn(async () => null) },
    /* Added 22 November 2026: Ask now looks for a goal draft still asking before any lane (continueTheDraft); none is open here. */
    objectiveDraft: { findFirst: jest.fn(async () => null) },
    assistantTurn: { createMany: jest.fn(async ({ data }: any) => { turns.push(...data); return { count: data.length }; }) },
    commitment: { findMany: jest.fn(async ({ where }: any) => (where.personExternalId === me.externalId ? opts.commitments ?? [] : [{ text: 'SOMEBODY-ELSES-COMMITMENT', state: 'OPEN', dueAt: null, dueSaid: null, statedAt: new Date(0), lastFollowedUpAt: null }])) },
    /* Added (request 180 item 2): "what did I say I would do" also reads the asker's own promises written down in a check-in, found only through the asker's own sign-in. */
    groundCommitment: { findMany: jest.fn(async ({ where }: any) => (where.participant?.userId === me.linkedUserId ? [] : [{ text: 'SOMEBODY-ELSES-PROMISE', whenSaid: null, ground: { label: 'x' } }])) },
    /* Added (F-5 of the user journeys): the asker's own to-dos written down while setting up or answering, the same rows the You page lists. Found only through the asker's own place in a check-in; anybody else's are in the fake so a leak would show. */
    groundParticipant: { findMany: jest.fn(async ({ where }: any) => (where.userId === me.linkedUserId ? [] : [{ id: 'SOMEBODY-ELSES-PLACE', ground: { label: 'x' } }])) },
    personObjective: { findMany: jest.fn(async () => [{ text: 'SOMEBODY-ELSES-OBJECTIVE', dueSaid: null, participantId: 'SOMEBODY-ELSES-PLACE' }]) },
    todo: { findMany: jest.fn(async ({ where }: any) => (where.personExternalId === me.externalId ? opts.toDos ?? [] : [{ text: 'SOMEBODY-ELSES-TODO', dueAt: null, dueSaid: null, createdAt: new Date(0) }])) },
    /* CHANGED 1 December 2026 (Halden round 3, group 5): what they said they would do now reaches the one road as "what is due" says it, which first asks whether the asker is still waiting to be let in (row 5, decision 93). Only that field is answered. */
    /* CHANGED 15 December 2026 (round 4, group C's one owner): whether the asker waits for an admin's yes is read from their membership and their
       request to join (held-for-a-seat.ts, waitingForAnAdminsYesIn), not from the old flag on the user. Nobody here is waiting. */
    membershipRequest: { findFirst: jest.fn(async () => null) },
    /* Added 1 December 2026 (Halden round 3, group 5): Ask's one road also reads the files the reader may open, through the one rule every
       document read uses. None are on these check-ins. No table of questions, private reports or notes is added. */
    groundDocument: { findMany: jest.fn(async () => []) },
  }, {
    get(target: any, name: string) {
      if (typeof name === 'string' && !(name in target) && !name.startsWith('$') && name !== 'then') {
        tables.push(name);
        throw new Error(`a table this answer must never read: ${name}`);
      }
      if (typeof name === 'string' && target[name]) tables.push(name);
      return target[name];
    },
  });
  void allowed;
  /*
   * CHANGED 1 December 2026 (Halden round 3, group 5): the what_did_they_say and what_next lanes are gone. The stand-in model reads each message as a
   * question (or, with `reading: 'unclear'`, gives no reading, so the rules place it as before) and answers on Ask's one road. What it is given for
   * each reader is kept in `given`, and that is what the privacy checks read, with what the reader reads.
   */
  const given: string[] = [];
  const engine: any = {
    respond: jest.fn(async () => { if (opts.model) return opts.model; throw new Error('model off for these tests'); }),
    extract: jest.fn(async (_system: string, messages: any[], tool: any) => {
      if (isTheCheck(tool)) return NOTHING_FOUND;
      if (tool?.name === 'what_the_message_is') return opts.reading === 'unclear' ? null : { is: 'question' };
      if (tool?.name === 'which_to_open') return { open: [] };
      if (tool?.name !== 'answer_from_the_documents') return null;
      given.push(String(messages[0].content));
      return opts.answer ?? { found: true, lead: 'Here is what the record shows.' };
    }),
  };
  const board: any = { whoNeedsYouThisWeek: jest.fn(async () => ({ buckets: opts.waiting?.length ? [{ kind: 'WAITING_ON_YOU', asks: 'x', needs: opts.waiting }] : [] })) };
  const service = new AssistantService(
    prisma, engine, { retrieve: jest.fn() } as any, board, {} as any, { pendingFor: async () => [] } as any,
    {} as any, {} as any, {} as any, {} as any, {} as any, report as any,
  );
  const ask = async (message: string) => service.respond(ORG, me.id, message);
  /** Everything the model was given for the last question, as one text. */
  const read = () => given[given.length - 1] ?? '';
  return { ask, prisma, turns, tables, board, given, read };
}

const bodyOf = (r: any) => (r.blocks[0] as { body: string }).body;
const sourceOf = (r: any) => r.blocks.find((b: any) => b.type === 'source');

beforeEach(() => {
  readsMadeFor.length = 0;
  report.sessionReport.mockClear();
  jest.useFakeTimers({ now: NOW, doNotFake: ['nextTick', 'setImmediate', 'clearImmediate', 'setTimeout', 'clearTimeout', 'setInterval', 'clearInterval', 'queueMicrotask', 'performance', 'hrtime'] });
});
afterEach(() => jest.useRealTimers());

describe('the router', () => {
  /* CHANGED 1 December 2026 (Halden round 3, group 5): no rule on the words places these questions any more; the one reading does, and Ask's one
     road answers them from the record. */
  it('no longer places the questions the deleted lanes answered: the one reading does', () => {
    for (const q of ['What should I do next?', 'What did Femi say last week?', 'what did I say about pricing', 'what did we agree', 'what should I do this week', 'what did the team say']) {
      expect(route(q).lane).toBe('unplaced');
    }
  });
  it('reads the name and the time out of the sentence', () => {
    expect(theNameAsked('Femi Adeyemi last week')).toBe('Femi Adeyemi');
    expect(whenTheyAsked('What did Femi say last week?')).toBe('last_week');
    expect(nameMatches('Femi Adeyemi', 'femi')).toBe(true);
    expect(nameMatches('Miriam', 'femi')).toBe(false);
  });
});

/* CHANGED 1 December 2026 (Halden round 3, group 5): every test below asks on Ask's one road. The words each reader may read reach the model as the
   latest report of each check-in, served as that reader (THE LATEST REPORT OF ...), and the checks read what the model is given and what the reader
   reads. The deleted lane's own sentences ("Here is what Femi said ...", "This is from ...") are gone; who may read whose words is unchanged. */
describe('as the lead who runs the check-in (Wairimu)', () => {
  it('is given Femi\'s words word for word from every check-in of hers he spoke in, each under its own check-in', async () => {
    const { ask, read } = harness('wairimu');
    await ask('What did Femi say last week?');
    expect(read()).toContain('DOCUMENT "THE LATEST REPORT OF Performance plan, Femi, session 1"');
    expect(read()).toContain(`DOCUMENT "THE LATEST REPORT OF ${SALES}, session 2"`);
    for (const l of [...FEMI_LINES, ...PIP_LINES]) expect(read()).toContain(l);
  });

  it('is given the question as she asked it, with the time she named', async () => {
    const { ask, read } = harness('wairimu');
    await ask('What did Femi say today?');
    expect(read()).toContain('QUESTION: What did Femi say today?');
  });
});

describe('as a participant asking about a colleague (Miriam)', () => {
  it('is given what the round serves her of Femi, in the check-in they are both in, and nothing of his performance plan', async () => {
    const { ask, read } = harness('miriam');
    const r = await ask('What did Femi say last week?');
    expect(read()).toContain('Shipped the price list to Harbor Foods.');
    /* Femi's performance plan is one she is not in: nothing from it, not even that it exists. */
    for (const text of [read(), bodyOf(r)]) {
      expect(text).not.toContain('PIP');
      expect(text).not.toContain('Performance plan');
    }
    expect(readsMadeFor.filter((x) => x.groundId === 'g-pip')).toHaveLength(0);
  });

  it('is given the wall, not the words, while the colleague\'s round is still open', async () => {
    const { ask, read } = harness('miriam');
    const r = await ask('What did Yemi say?');
    for (const text of [read(), bodyOf(r)]) expect(text).not.toContain('YEMI-OPEN-LINE');
    expect(read()).toContain(`Yemi said: ${WALL}`);
  });

  it('is given nothing of somebody she shares no check-in with', async () => {
    const { ask, read } = harness('miriam');
    await ask('What did Kofi say last week?');
    expect(read().split('Kofi').length - 1).toBe(1);
    expect(read()).toContain('QUESTION: What did Kofi say last week?');
  });

  it('reads her own words as "you"', async () => {
    const { ask, read } = harness('miriam');
    await ask('What did Miriam say last week?');
    expect(read()).toContain(`You said: ${MIRIAM_LINES[0]}`);
  });
});

describe('as a colleague who is in no check-in with Femi (Tom)', () => {
  it('is given nothing of Femi, and no report is read at all', async () => {
    const { ask, given } = harness('tom');
    const r = await ask('What did Femi say last week?');
    for (const text of [...given, bodyOf(r)]) expect(text).not.toContain('Shipped');
    expect(report.sessionReport).not.toHaveBeenCalled();
  });
});

describe('as an admin', () => {
  /*
   * Changed on 22 November 2026, by Hafsah's decision ("great do you recommendation"): exact words go only to the people in that
   * check-in. This test used to expect Grace, an admin in none of these check-ins, to read Miriam's exact line, which is the leak
   * the release test of 21 November found (case #45, Grace given three of Amani's exact quotes). She now reads Groundwork's words.
   */
  /*
   * Changed on 25 December 2026, to Hafsah's rule of 22 December (D-12-R25-02): an admin who is not in a check-in gets its questions and who
   * answered, never what anybody said, in their words or in Groundwork's. This case expected Grace to read the report's sentence about
   * Miriam. Stricter than before, never weaker: she still never reads Miriam's exact words.
   */
  it('is given nothing Miriam said in a check-in she is not in, in Miriam\'s words or in Groundwork\'s', async () => {
    const { ask, read } = harness('grace');
    const r = await ask('What did Miriam say?');
    for (const text of [read(), bodyOf(r)]) {
      expect(text).not.toContain('Called Westgate Deli and they want January.');
      expect(text).not.toContain(MIRIAM_IN_OUR_WORDS);
    }
    expect(readsMadeFor.filter((x) => x.userId === 'u-grace')).toHaveLength(0);
  });

  it('is never given Femi\'s exact words either, from any check-in she is not in', async () => {
    const { ask, given } = harness('grace');
    const r = await ask('What did Femi say last week?');
    for (const l of [...FEMI_LINES, ...PIP_LINES]) {
      expect(JSON.stringify(r)).not.toContain(l);
      for (const text of given) expect(text).not.toContain(l);
    }
  });

  it('gets nothing at all from an evaluation check-in she was not given access to, and the report is never even asked', async () => {
    const { ask, read } = harness('lola');
    const r = await ask('What did Femi say this week?');
    for (const text of [read(), bodyOf(r)]) {
      expect(text).not.toContain('PIP-FEMI-LINE');
      expect(text).not.toContain('Performance plan');
    }
    expect(readsMadeFor.filter((x) => x.groundId === 'g-pip')).toHaveLength(0);
    /* What she does read of Femi is the ordinary check-in, which an admin may read. */
    expect(read()).toContain(SALES);
  });
});

describe('what is never opened, and whose questions these are', () => {
  /* Changed on 25 December 2026 (22 December rule, D-12-R25-02): Grace, an admin in none of these check-ins, is read no report at all, so
     she is no longer one of the askers here; the case above holds that nothing is read for her. */
  it('reads the report only as the person asking', async () => {
    for (const who of ['wairimu', 'miriam'] as Who[]) {
      readsMadeFor.length = 0;
      const { ask } = harness(who);
      await ask('What did Femi say last week?');
      expect(readsMadeFor.length).toBeGreaterThan(0);
      expect(new Set(readsMadeFor.map((x) => x.userId))).toEqual(new Set([people[who].linkedUserId]));
    }
  });

  it('touches no table that holds anybody\'s questions, private report or notes', async () => {
    /* The pretend database throws on any table it was not built with. The ones it has are the check-ins, rounds, people and roles. */
    const { ask, tables } = harness('wairimu');
    await ask('What did Femi say last week?');
    expect(tables).not.toContain('assistantTurn-for-femi');
    const SRC = readFileSync(join(__dirname, 'what-they-said-that-you-may-read.ts'), 'utf8').replace(/\/\*[\s\S]*?\*\//g, '').replace(/^\s*\/\/.*$/gm, '');
    for (const forbidden of ['assistantTurn', 'assistantProposal', 'leadNote', 'LeadNote', 'theJudgement', 'transcript', 'report.findFirst', 'prisma.report']) {
      expect(SRC).not.toContain(forbidden);
    }
  });

  it('keeps the question under the asker\'s own name and nobody else\'s', async () => {
    const { ask, turns } = harness('miriam');
    await ask('What did Femi say last week?');
    expect(turns.length).toBe(2);
    expect(new Set(turns.map((t) => t.personExternalId))).toEqual(new Set(['x-miriam']));
  });

  it('without the served report nobody\'s words are read, and nothing is guessed', async () => {
    const { prisma } = harness('wairimu');
    const bare = new AssistantService(prisma, { respond: jest.fn() } as any, {} as any, {} as any, {} as any, {} as any, {} as any, {} as any, {} as any, {} as any, {} as any);
    const r = await bare.respond(ORG, people.wairimu.id, 'What did Femi say last week?');
    for (const l of [...FEMI_LINES, ...PIP_LINES]) expect(JSON.stringify(r)).not.toContain(l);
  });
});
describe('as a guest from another organisation (Kofi)', () => {
  it('is answered only about his own check-in: a question about a colleague says so, and nothing is read', () => {
    expect(whichQuestion('What did Femi say last week?')).toBe('help');
    const served = fromTheServedReport({ theOpening: 'Three people have checked in.', agreements: ['Deposits come before delivery'] }, 'p-kofi');
    const said = answerAGuest('help', SALES, { report: served });
    expect(JSON.stringify(said)).not.toContain('Shipped the price list');
    expect(JSON.stringify(said)).toContain('I can answer questions about Sales team, Q3');
  });

  it('is answered what to do next from his own commitments only', () => {
    /* Week 24: "what should I do next" is its own question for a guest now, one thing put first from his own commitments. This pinned the older answer, which listed them all. */
    expect(whichQuestion('What should I do next?')).toBe('next_step');
    expect(whichQuestion('What did I commit to?')).toBe('mine');
    const served = fromTheServedReport({
      overTime: { commitments: [
        { participantId: 'p-kofi', say: 'You said in session 1 that you would send the Harbor Foods price list by Friday.' },
        { participantId: 'p-miriam', say: 'MIRIAM-COMMITMENT: Miriam said she would call Westgate Deli.' },
      ], dependencies: [] },
    }, 'p-kofi');
    const said = answerAGuest('mine', SALES, { report: served });
    expect(JSON.stringify(said)).toContain('send the Harbor Foods price list');
    expect(JSON.stringify(said)).not.toContain('MIRIAM-COMMITMENT');
  });
});

/* CHANGED 1 December 2026 (Halden round 3, group 5): the what_next lane and its fixed sentences ("Start with ...") are gone. "What should I do next?"
   is answered on Ask's one road from what the model is given for this reader: their own commitments, their to-dos and who waits on them. */
describe('"What should I do next?", as each person reads it', () => {
  const day = (n: number) => new Date(NOW.getTime() + n * 86_400_000);

  it('is given their own commitment whose date has passed, and their own to-do', async () => {
    const { ask, read } = harness('miriam', {
      commitments: [{ id: 'c1', text: 'Send the Westgate price list', dueSaid: 'Friday', dueAt: day(-3), state: 'OPEN', statedAt: day(-20), lastFollowedUpAt: null }],
      toDos: [{ id: 't1', text: 'Book the room', dueSaid: null, dueAt: null, createdAt: day(-5) }],
    });
    await ask('What should I do next?');
    expect(read()).toContain('You said you would send the Westgate price list by Friday.');
    expect(read()).toContain('Book the room');
  });

  it('is given somebody waiting on them', async () => {
    const { ask, read } = harness('wairimu', { waiting: [{ kind: 'WAITING_ON_YOU', who: 'Femi', says: 'waiting on you for the discount approval', waitingDays: 6, sinceSays: 'since 27 September' }] });
    await ask('what do I do next');
    expect(read()).toContain('DOCUMENT "WHERE YOU ARE NEEDED THIS WEEK"');
    expect(read()).toContain('Femi is waiting on you for the discount approval.');
  });

  it('is given their own to-do list', async () => {
    const { ask, read } = harness('tom', { toDos: [{ id: 't1', text: 'Renew the domain', dueSaid: null, dueAt: null, createdAt: day(-5) }] });
    await ask('What should I do next?');
    expect(read()).toContain('Renew the domain');
  });

  it('is given nothing to put first when nothing supports an answer', async () => {
    const { ask, read } = harness('tom');
    await ask('What should I do next?');
    expect(read()).not.toContain('WHERE YOU ARE NEEDED THIS WEEK');
    expect(read()).not.toContain('WHO IS WAITING ON WHOM');
  });

  it('reads nobody else\'s commitments, to-dos or queue', async () => {
    const { ask, prisma, given } = harness('miriam', { toDos: [{ id: 't1', text: 'Book the room', dueSaid: null, dueAt: null, createdAt: day(-5) }] });
    const r = await ask('What should I do next?');
    for (const text of [...given, bodyOf(r)]) expect(text).not.toContain('SOMEBODY-ELSES');
    for (const call of [...prisma.commitment.findMany.mock.calls, ...prisma.todo.findMany.mock.calls]) {
      expect(call[0].where.personExternalId).toBe('x-miriam');
    }
  });

  it('never ranks anybody\'s load: the pure read takes only the reader\'s own three lists', () => {
    const r = theOneToDoFirst({ commitments: [], toDos: [], waitingOnYou: [], now: NOW });
    expect(JSON.stringify(r)).toContain('nothing to put first');
  });
});

describe('the wording may change, but the record may not', () => {
  const draft = 'Here is what Femi said in their check-in of 24 September on Sales team, Q3.\n- "Shipped the price list to Harbor Foods."\nThis is from Femi\'s check-in of 24 September on Sales team, Q3.';
  it('refuses a rewording that changes a quoted line', () => {
    const changed = 'Femi said "Shipped the pricing sheet to Harbor Foods." in their check-in of 24 September on Sales team, Q3. This is from Femi\'s check-in.';
    expect(safeToUse(draft, changed)).toBe(false);
  });
  it('refuses a name, a number or a date the record did not give', () => {
    expect(safeToUse(draft, draft.replace('Femi said', 'Femi and Kemi said'))).toBe(false);
    expect(safeToUse(draft, draft.replace('24 September', '25 September'))).toBe(false);
  });
  it('allows a rewording that keeps every quote, name, number and date', () => {
    const fine = 'In their check-in of 24 September on Sales team, Q3, Femi said:\n- "Shipped the price list to Harbor Foods."\nThis is from Femi\'s check-in of 24 September on Sales team, Q3.';
    expect(safeToUse(draft, fine, ['"Shipped the price list to Harbor Foods."'.slice(1, -1)])).toBe(true);
  });
  /* CHANGED 1 December 2026 (Halden round 3, group 5): the what_did_they_say composer is gone. On Ask's one road the model writes the answer, and
     only words found word for word in what the reader may read stay in quotation marks (everyQuoteFromTheRecord). */
  it('keeps a quoted line that is word for word in what the reader may read', async () => {
    const r = await harness('miriam', { answer: { found: true, lead: 'Femi said "Shipped the price list to Harbor Foods." in his check-in.' } }).ask('What did Femi say last week?');
    expect(bodyOf(r)).toContain('"Shipped the price list to Harbor Foods."');
  });
  it('never says an answer the model could not find as a claim (B-125)', async () => {
    const claim = 'You did not mention holiday cover from Femi in your check-ins.';
    const r = await harness('miriam', { answer: { found: false, lead: claim, whyNot: 'I have nothing from Femi about holiday cover in what you can read.' } }).ask('What did Femi say about holiday cover?');
    expect(bodyOf(r)).not.toContain(claim);
    expect(bodyOf(r)).toContain('I have nothing from Femi about holiday cover in what you can read.');
  });
  it('takes the quotation marks off a quote the model changed', async () => {
    const r = await harness('miriam', { answer: { found: true, lead: 'Femi said "Shipped the pricing sheet to Harbor Foods." in his check-in.' } }).ask('What did Femi say last week?');
    expect(bodyOf(r)).not.toContain('"Shipped the pricing sheet to Harbor Foods."');
  });
});

describe('the older lanes that read a record now say where it came from too', () => {
  /* CHANGED 1 December 2026 (Halden round 3, group 5): with no reading from the model, the to-do and commitment lanes still answer as before.
     "Where am I needed" has no lane now: it is answered on Ask's one road, with the week in what the model is given. */
  it('your to-do list, your commitments and what needs you', async () => {
    const day = new Date(NOW.getTime() - 86_400_000);
    const opts = {
      toDos: [{ id: 't1', text: 'Renew the domain', dueSaid: null, dueAt: null, createdAt: day }],
      commitments: [{ id: 'c1', text: 'Send the rota', dueSaid: null, dueAt: null, state: 'OPEN', statedAt: day, lastFollowedUpAt: null }],
      waiting: [{ kind: 'WAITING_ON_YOU', who: 'Femi', says: 'waiting on you for the discount approval', waitingDays: 6 }],
    };
    const h = harness('wairimu', { ...opts, reading: 'unclear' });
    const todos = await h.ask('what is on my list?');
    /* CHANGED (channels month, run 14, R14-6): no "This is from ..." line under the answer; where it came from is the link block alone. */
    expect(bodyOf(todos)).not.toMatch(/This is from/);
    expect(sourceOf(todos)).toMatchObject({ kind: 'to_dos', href: '/suite/todos' });

    const commitments = await h.ask('what did I commit to');
    /* CHANGED (channels month, run 14, R14-6): one promise reads as one plain sentence, with no heading over a list of one and no source line. */
    expect(bodyOf(commitments)).toBe('On Wednesday 30 September, you said you would send the rota. It is still waiting.');
    expect(sourceOf(commitments)).toMatchObject({ kind: 'commitments', href: '/you' });

    const q = harness('wairimu', opts);
    await q.ask('where am I needed');
    expect(q.read()).toContain('Femi is waiting on you for the discount approval.');
  });
});
