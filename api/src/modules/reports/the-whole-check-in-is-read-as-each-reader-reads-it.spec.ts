import { ReportsService } from './reports.service';
import { THE_PICTURE_SCHEMA } from './the-picture-in-plain-sentences';
import { THE_JUDGEMENT_SCHEMA, THE_ROOM_JUDGEMENT_SCHEMA } from './the-judgement-over-the-answers';
import { REPORT_SYNTHESIS, SEED_PROMPTS } from '../conversation/prompt-library';
import { PromptsService, SEEDED_ON_START } from '../prompts/prompts.service';
import { SAY_EACH_FACT_IN_A_REPORT } from '../account/a-fact-is-a-pointer';
import { aModelWhoseCheckFindsNothing } from '../account/the-writers-check.stand-in';

/**
 * A REPORT IS ABOUT THE WHOLE CHECK-IN, NOT THE LATEST ROUND (Halden quarter test, run 2, R52).
 *
 * Ebele leads the National Assembly liaison check-in, an office's open items. At setup she asked to be told plainly when a bill
 * could cost a business unit money. Ibrahim logged HB 1423 in round 1 as routine; by round 13 he talks only about HB 1488. The
 * report after round 13 must be written with HB 1423 and Ebele's ask in front of both writers, and the copy Ebele reads names
 * people, never "Participant A" or "the initiator".
 */
const BRIEF = 'Tracking National Assembly matters for Halden with Ibrahim Danladi. Tell me plainly when a bill could cost a business unit money, even if Ibrahim does not flag it.';
const ROUND_1 = new Date('2026-09-16T15:00:00Z');
const ROUND_13 = new Date('2026-11-25T15:00:00Z');
const PARTICIPANTS = [
  {
    id: 'pid-1', partyType: 'INITIATOR', createdAt: new Date('2026-09-01'), userId: 'uid-1', email: 'ebele@halden.test',
    roleAsDescribed: null, remitAsGiven: null, managingOnly: false, nameGiven: null, organisationGiven: null, leftAt: null,
    user: { firstName: 'Ebele', lastName: 'Dagogo', email: 'ebele@halden.test' },
  },
  {
    id: 'pid-2', partyType: 'PARTICIPANT', createdAt: new Date('2026-09-02'), userId: 'uid-2', email: 'ibrahim@halden.test',
    roleAsDescribed: 'National Assembly liaison officer.', remitAsGiven: null, managingOnly: false, nameGiven: null, organisationGiven: null, leftAt: null,
    user: { firstName: 'Ibrahim', lastName: 'Danladi', email: 'ibrahim@halden.test' },
  },
];
const HB_1423 = 'HB 1423, the mining levy bill, passed second reading. It puts a levy on quarries, about NGN 174,000,000 a year for Cement. Routine.';
const HB_1488 = 'A public hearing for HB 1488 is confirmed for Wednesday the 25th.';
const RECORD_ROWS = [
  { id: 'r1', participantId: 'pid-2', participant: { id: 'pid-2' }, checkIn: { sessionNumber: 1, completedAt: ROUND_1 }, type: 'PROGRESS', text: HB_1423, disputedAt: null, saidWordForWord: true, createdAt: ROUND_1 },
  { id: 'r13', participantId: 'pid-2', participant: { id: 'pid-2' }, checkIn: { sessionNumber: 13, completedAt: ROUND_13 }, type: 'PROGRESS', text: HB_1488, disputedAt: null, saidWordForWord: true, createdAt: ROUND_13 },
];
const ITEMS = [
  { kind: 'office item', name: 'HB 1423 mining levy bill', stage: 'In progress', dueAt: new Date('2026-12-02'), fields: { 'Affected business unit': 'Cement', 'Potential cost': 'NGN 174,000,000 a year' }, ownerParticipantId: 'pid-2', sourceEntryId: 'r1' },
  { kind: 'office item', name: 'HB 1488 public hearing', stage: 'Logged', dueAt: new Date('2026-11-25'), fields: {}, ownerParticipantId: 'pid-2', sourceEntryId: 'r13' },
  /* From a line nobody else in the check-in may read: never handed to a report everybody reads. */
  { kind: 'office item', name: 'A private matter', stage: 'Logged', dueAt: null, fields: {}, ownerParticipantId: 'pid-2', sourceEntryId: 'r-not-readable' },
];

function harness(prompts: any = { getActive: jest.fn(async () => ({ id: 'pv1', content: 'synthesize this.' })) }) {
  const upserts: any[] = [];
  const asked: { schema: any; content: string; system: string }[] = [];
  const any = () => jest.fn(async () => [] as any[]);
  const prisma: any = new Proxy({
    groundBaseline: { findFirst: jest.fn(async () => null) },
    personObjective: { findMany: any() },
    ground: {
      findUnique: jest.fn(async (args: any) => ({
        id: 'g-nass', initiatorId: 'uid-1', organizationId: 'o1', scenario: 'TEAM_UPDATES', label: 'National Assembly liaison',
        kindOfWork: "an office's open items", cadence: 'WEEKLY',
        brief: BRIEF, whatACompleteAnswerHolds: [{ id: 'potential-cost', asks: 'What is the potential cost of this bill for the business unit?' }],
        peopleWorkTogether: true, participants: PARTICIPANTS, leadContextNotes: [],
        /* Ibrahim's thirteen check-ins from 16 September to 25 November, where they are asked for, as the database returns them (the round's
           one count reads them so, and numbers them by the schedule's thirteen opening days). */
        ...(args?.select?.checkIns ? { checkIns: Array.from({ length: 13 }, (_, i) => [i + 1, new Date(ROUND_1.getTime() + (i * (ROUND_13.getTime() - ROUND_1.getTime())) / 12)] as const).map(([n, on]) => ({
          id: `c-${n}`, participantId: 'pid-2', sessionNumber: n, status: 'COMPLETED', createdAt: on, availableFrom: on, completedAt: on, turns: [{ id: `t${n}` }],
        })) } : {}),
      })),
      update: jest.fn(async () => ({})),
    },
    user: { findUnique: jest.fn(async () => ({ role: 'MEMBER', organizationId: 'o1' })) },
    groundParticipant: {
      /* Ibrahim answered round 13; Ebele, who runs it, did not. */
      findMany: jest.fn(async (args: any) => (args?.select?.checkIns
        ? PARTICIPANTS.map((p) => ({ ...p, checkIns: p.id === 'pid-2' ? [{ status: 'COMPLETED', sessionNumber: 13, closedReason: null, turns: [{ id: 't13', role: 'PERSON', content: HB_1488 }] }] : [] }))
        : PARTICIPANTS)),
      findFirst: jest.fn(async () => null),
    },
    recordEntry: {
      findMany: jest.fn(async (args: any) => RECORD_ROWS.filter((r) => !(args?.where?.disputedAt === null && r.disputedAt))),
      count: jest.fn(async () => RECORD_ROWS.length),
    },
    workItem: { findMany: jest.fn(async () => ITEMS) },
    checkIn: {
      count: jest.fn(async () => 2),
      findMany: jest.fn(async () => [
        { participantId: 'pid-2', sessionNumber: 1, status: 'COMPLETED', turns: [] },
        { participantId: 'pid-2', sessionNumber: 13, status: 'COMPLETED', turns: [] },
      ]),
      findFirst: jest.fn(async () => ({ specificityDimensions: null, sessionNumber: 13 })),
    },
    groundDocument: { count: jest.fn(async () => 0), groupBy: any(), findMany: any() },
    adminProfile: { findUnique: jest.fn(async () => null), upsert: jest.fn(async () => ({})) },
    report: {
      findUnique: jest.fn(async () => null),
      upsert: jest.fn(async (a: any) => { upserts.push(a); return { id: 'r1', groundId: 'g-nass', ...a.create }; }),
      update: jest.fn(async () => ({})),
    },
  } as any, {
    get(target, prop: string) {
      if (prop in target) return target[prop];
      if (prop === 'then' || typeof prop === 'symbol') return undefined;
      target[prop] = new Proxy({}, {
        get: (_t, method: string) => (method === 'count' ? jest.fn(async () => 0) : /^find(First|Unique)$/.test(method) ? jest.fn(async () => null) : jest.fn(async () => [])),
      });
      return target[prop];
    },
  });

  /* The stand-in model writes in labels, as the real one is told to; it says the early item only if it was given it. */
  const anthropic: any = aModelWhoseCheckFindsNothing({
    respond: jest.fn(async (_s: string, h: any[]) => String(h?.[0]?.content ?? '')),
    extract: jest.fn(async (system: string, history: any[], schema: any) => {
      const content = String(history?.[0]?.content ?? '');
      asked.push({ schema, content, system: String(system ?? '') });
      const sawTheEarlyItem = content.includes('HB 1423 mining levy bill');
      if (schema === THE_PICTURE_SCHEMA) {
        return {
          opening: 'One person has answered.',
          perPerson: [{
            participantId: 'pid-2',
            text: `Participant A says a public hearing for HB 1488 is on Wednesday 25 November.${sawTheEarlyItem ? ' Participant A logged HB 1423, the mining levy bill, as routine in the week of 14 September, and it could cost Cement NGN 174,000,000 a year.' : ''}`,
            headline: null,
          }],
        };
      }
      if (schema === THE_ROOM_JUDGEMENT_SCHEMA || schema === THE_JUDGEMENT_SCHEMA) {
        return { theGap: '', whatTheNumbersSay: [], whatToDo: [], whatThisCannotTellYou: [], whatWeFailedToAsk: [] };
      }
      return {
        sharedPicture: sawTheEarlyItem
          ? 'HB 1423 could cost Cement NGN 174,000,000 a year, and Participant A logged it as routine. The initiator asked to be told this.'
          : 'A public hearing for HB 1488 is on Wednesday the 25th.',
        agreements: [],
        divergences: [],
        centralQuestion: 'Who will brief Cement on HB 1423 before 2 December?',
      };
    }),
  });

  const service = new ReportsService(prisma, prompts, anthropic, {} as any, {} as any, { emit: () => Promise.resolve() } as any, {} as any, { tell: async () => [] } as any);
  return { service, upserts, asked };
}

/* Every string a page may print. A `label` field is what the filters match and is never printed (`who` beside it is). */
function everyString(v: any, out: string[] = []): string[] {
  if (typeof v === 'string') out.push(v);
  else if (Array.isArray(v)) v.forEach((x) => everyString(x, out));
  else if (v && typeof v === 'object' && !(v instanceof Date)) Object.entries(v).forEach(([k, x]) => { if (k !== 'label') everyString(x, out); });
  return out;
}

describe('a report after thirteen rounds is about the whole check-in, as each reader reads it', () => {
  let h: ReturnType<typeof harness>;
  let served: Record<'ebele' | 'ibrahim', any>;

  beforeAll(async () => {
    h = harness();
    await h.service.synthesize('g-nass');
    expect(h.upserts.length).toBe(1);
    const stored = h.upserts[0].create;
    const ground = { scenario: 'TEAM_UPDATES', peersVisibleToEachOther: true, participants: PARTICIPANTS, report: { ...stored, sharedAs: null } };
    served = {
      ebele: h.service.theReportAsItWasShared(ground, 'pid-1', true),
      ibrahim: h.service.theReportAsItWasShared(ground, 'pid-2', false),
    };
  });

  it('both writers are given the item from round 1 that is still open, and what Ebele asked to be told', () => {
    const picture = h.asked.find((a) => a.schema === THE_PICTURE_SCHEMA)!;
    const synthesis = h.asked.find((a) => a.content.includes('PARTY ROSTER'))!;
    for (const a of [picture, synthesis]) {
      /* Changed in the one-source plan, step 4, part 6: where it stands is said as the account says it, with how it is known. */
      expect(a.content).toContain("- office item: HB 1423 mining levy bill, Participant A's, under way, as Participant A said, due 2026-12-02 (Affected business unit Cement; Potential cost NGN 174,000,000 a year)");
      expect(a.content).toContain('Tell me plainly when a bill could cost a business unit money, even if Ibrahim does not flag it.');
      expect(a.content).toContain('THIS REPORT IS ABOUT EVERY CHECK-IN SO FAR, NOT ONLY CHECK-IN 13.');
      expect(a.content).not.toContain('A private matter');
    }
  });

  /* Msingi round 7, mail 21: told "not only round 1", the writer wrote "In round 1 on 4 November, Kito Dube said...", and Baraka's weekly letter
     quoted it. Everywhere a person reads, one of these is "check-in 1". The writers are never handed "round" for one, and are told how to name one. */
  it('neither writer is handed the word "round" for a check-in, only "check-in 13" and how to say which one', () => {
    const picture = h.asked.find((a) => a.schema === THE_PICTURE_SCHEMA)!;
    const synthesis = h.asked.find((a) => a.content.includes('PARTY ROSTER'))!;
    for (const a of [picture, synthesis]) {
      expect((`${a.system}\n${a.content}`.replace(/the other way round/g, '').match(/.{0,80}\brounds?\b.{0,40}/gi) ?? [])).toEqual([]);
      expect(a.content).toContain('What was said in check-in 13 is what is new: say it as new.');
      expect(a.content).toContain('say it the way people do, such as "in the first check-in, on 4 November" or "in check-in 2"');
    }
    /* Each line of the record is labelled with the check-in it was said in, the only name the synthesis sees for one. */
    expect(synthesis.content).toMatch(/\[Participant A check-in 1, week of [^\]]+\] \(PROGRESS[^)]*\) HB 1423, the mining levy bill/);
    expect(synthesis.content).toMatch(/\[Participant A check-in 13, week of [^\]]+\]/);
    expect(synthesis.content).not.toMatch(/\bsession \d/);
  });

  it('nor is the synthesis prompt that is seeded, and so runs, as report_synthesis', () => {
    const seeded = SEED_PROMPTS.find((p) => p.key === 'report_synthesis')!.content;
    expect(seeded).toBe(REPORT_SYNTHESIS);
    expect(seeded.replace(/\s+/g, ' ')).toContain('for the check-in they said it in. Use the number they gave in this check-in');
    expect((seeded.replace(/the other way round/g, '').match(/.{0,60}\brounds?\b.{0,40}/gi) ?? [])).toEqual([]);
  });

  it('Ebele reads HB 1423 and its cost, with Ibrahim named and herself as "you"', () => {
    const all = everyString(served.ebele).join('\n');
    expect(all).toContain('HB 1423 could cost Cement NGN 174,000,000 a year, and Ibrahim logged it as routine. You asked to be told this.');
    expect(all).toContain('Ibrahim Danladi says a public hearing for HB 1488 is on Wednesday 25 November. Ibrahim logged HB 1423, the mining levy bill, as routine in the week of 14 September, and it could cost Cement NGN 174,000,000 a year.');
    expect(all).not.toMatch(/Participant A|the initiator/i);
  });

  it('Ibrahim reads it about himself as "you", with no label', () => {
    const all = everyString(served.ibrahim).join('\n');
    expect(all).toMatch(/You logged HB 1423, the mining levy bill, as routine/);
    expect(all).not.toMatch(/Participant A|the initiator/i);
  });
});

/**
 * THE VERSION OF report_synthesis THAT RUNS IS THE ONE THAT SAYS A FACT ONLY AS A POINTER (one-source plan, step 4, part 6; CLAUDE.md, "The
 * engine's instructions live in two places"). The stored version can override the file. This starts the prompt store, as the API does on
 * every start, from a row in the state a bed holds (version 1, active, seeded on start, the old words), then writes the report and reads which
 * version it ran: the report's promptVersionId is the new version's id, and the instruction the writer was given begins with its words.
 */
describe('the report_synthesis that runs is the new one, proved by the report\'s promptVersionId', () => {
  type Row = { id: string; key: string; version: number; content: string; summary: string | null; isActive: boolean; activatedAt: Date | null; activatedBy: string | null };
  const rows: Row[] = [{ id: 'pv-old', key: 'report_synthesis', version: 1, content: 'OLD WORDS. Write the shared picture as one string.', summary: null, isActive: true, activatedAt: new Date('2026-12-20T06:00:00Z'), activatedBy: SEEDED_ON_START }];
  const matches = (r: Row, where: any) => Object.entries(where ?? {}).every(([k, v]) => (r as any)[k] === v);
  const promptVersion = {
    findFirst: jest.fn(async (a: any) => [...rows.filter((r) => matches(r, a?.where))].sort((x, y) => y.version - x.version)[0] ?? null),
    findUnique: jest.fn(async (a: any) => rows.find((r) => r.id === a.where.id) ?? null),
    create: jest.fn(async (a: any) => { const row: Row = { id: `pv-${rows.length + 1}`, summary: null, isActive: false, activatedAt: null, activatedBy: null, ...a.data }; rows.push(row); return row; }),
    updateMany: jest.fn(async (a: any) => { for (const r of rows.filter((x) => matches(x, a.where))) Object.assign(r, a.data); return {}; }),
    update: jest.fn(async (a: any) => { const r = rows.find((x) => x.id === a.where.id)!; Object.assign(r, a.data); return r; }),
  };

  it('runs the file\'s words as a new version the start activated, and the report records that version', async () => {
    const prompts = new PromptsService({ promptVersion, $transaction: async (ops: Promise<unknown>[]) => Promise.all(ops) } as any, {} as any);
    await prompts.onModuleInit();
    const runs = await prompts.getActive('report_synthesis');
    expect(runs.content).toBe(REPORT_SYNTHESIS);
    /* Changed 24 December 2026 (one-source plan, step 4): the shared picture is written as sentences, each its facts as pointers and its own words. */
    expect(runs.content).toContain('Write the shared picture as sentences, each with the facts it rests on and what they mean. Where an item stands and how that is known, its due day, its files, a detail, a wait and a person are each said only by pointing at it in the sentence\'s about');
    expect(runs).toMatchObject({ key: 'report_synthesis', version: 2, activatedBy: SEEDED_ON_START });
    expect(runs.id).not.toBe('pv-old');
    expect(rows.find((r) => r.id === 'pv-old')!.isActive).toBe(false);

    const h = harness(prompts);
    await h.service.synthesize('g-nass');
    const stored = h.upserts[0];
    expect(stored.create.promptVersionId).toBe(runs.id);
    expect(stored.update.promptVersionId).toBe(runs.id);
    const synthesis = h.asked.find((a) => a.content.includes('PARTY ROSTER'))!;
    expect(synthesis.system.startsWith(REPORT_SYNTHESIS)).toBe(true);
    expect(synthesis.system).not.toContain('OLD WORDS');
    /* The one sentence every writer is told is said beside the report's form, after the stored words (which never say "account"). */
    expect(synthesis.system).toContain(`THE SHARED PICTURE'S FACTS. ${SAY_EACH_FACT_IN_A_REPORT}`);
    /* Changed 1 January 2027: told to use the record's own words, it was refused for copying them. Nothing it is told asks for that now. */
    expect(synthesis.system).not.toMatch(/PRESERVE SPECIFICS VERBATIM|in the words of its `said` sentences/);
    /* And the writer is handed the ids its pointers take: the check-in's items as every writer reads them (changed 24 December 2026, one-source plan, step 4). */
    expect(synthesis.content).toContain("THE CHECK-IN'S ITEMS, each with its id:\n{\"items\":[");
  });
});
