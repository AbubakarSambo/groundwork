import { Logger } from '@nestjs/common';
import { ReportsService } from './reports.service';
import { PromptsService, SEEDED_ON_START } from '../prompts/prompts.service';
import { theRoomJudgementTemplate, THE_JUDGEMENT_ROOM_KEY, NEVER_A_PRONOUN_FOR_A_PERSON } from './the-judgement-over-the-answers';

/**
 * THE ROOM JUDGEMENT RUNS THE NEW PRONOUN RULE, FROM ITS STORED VERSION (Msingi round 8 review). The rule said "say the person's label
 * again every time, even twice in one sentence", and readers got "Imani Hassan says Imani Hassan is waiting". It now says what the report
 * writer's rule says: never he or she, each person named once in a sentence, what was done in the past tense, and the next step as "The
 * next step is for <label> to ...". The room judgement runs its stored version (`the_judgement_room`), so this starts the prompt store from
 * a row holding the old words, active and seeded, as the API does on every start; then writes a judgement; and reads which version wrote it.
 */
type Row = { id: string; key: string; version: number; content: string; summary: string | null; isActive: boolean; activatedAt: Date | null; activatedBy: string | null };
function aTable(rows: Row[]) {
  const t = rows.map((r) => ({ ...r }));
  const matches = (r: Row, where: any) => Object.entries(where ?? {}).every(([k, v]) => (r as any)[k] === v);
  const newestFirst = (xs: Row[]) => [...xs].sort((a, b) => b.version - a.version);
  const promptVersion = {
    findFirst: jest.fn(async (a: any) => newestFirst(t.filter((r) => matches(r, a?.where)))[0] ?? null),
    findUnique: jest.fn(async (a: any) => t.find((r) => r.id === a.where.id) ?? null),
    create: jest.fn(async (a: any) => { const row: Row = { id: `v-${t.length + 1}`, summary: null, isActive: false, activatedAt: null, activatedBy: null, ...a.data }; t.push(row); return row; }),
    updateMany: jest.fn(async (a: any) => { for (const r of t.filter((x) => matches(x, a.where))) Object.assign(r, a.data); return {}; }),
    update: jest.fn(async (a: any) => { const r = t.find((x) => x.id === a.where.id)!; Object.assign(r, a.data); return r; }),
  };
  return { prisma: { promptVersion, $transaction: async (ops: Promise<unknown>[]) => Promise.all(ops) } as any, rows: t };
}

const THE_OLD_RULE = 'NEVER A PRONOUN FOR A PERSON. Do not write he, she, him, her, his, hers, they, them, their, theirs or themselves about a person. Say the person\'s label again every time, even twice in one sentence: "Participant A said Participant A would send the sheets", never "Participant A said they would send the sheets".';

describe('the room judgement, after a start, from a row with the old rule', () => {
  it('runs the new rule, as a new version the start activated, and the judgement says which version wrote it', async () => {
    const old: Row = {
      id: 'room-v1', key: THE_JUDGEMENT_ROOM_KEY, version: 1, content: theRoomJudgementTemplate().replace(NEVER_A_PRONOUN_FOR_A_PERSON, THE_OLD_RULE),
      summary: null, isActive: true, activatedAt: new Date('2026-11-04T06:00:00Z'), activatedBy: SEEDED_ON_START,
    };
    const t = aTable([old]);
    const prompts = new PromptsService(t.prisma, {} as any);
    await prompts.onModuleInit();
    const runs = await prompts.getActive(THE_JUDGEMENT_ROOM_KEY);
    expect(runs).toMatchObject({ version: 2, activatedBy: SEEDED_ON_START });
    expect(runs.content).toContain('each person named once in a sentence'.toUpperCase());
    expect(runs.content).toContain('The next step is for Participant B to send the signed order');
    expect(runs.content).not.toContain('even twice in one sentence');

    /* A judgement written now: the instruction that ran holds the new rule, and its promptVersionId is the new version. */
    const seen: string[] = [];
    const model = { findMany: jest.fn(async () => []), findUnique: jest.fn(async () => null), findFirst: jest.fn(async () => null) };
    const svc = Object.create(ReportsService.prototype) as any;
    svc.prisma = new Proxy({}, { get: (o: any, p: string) => (o[p] ??= model) });
    svc.logger = new Logger('test');
    svc.prompts = prompts;
    svc.anthropic = { extract: jest.fn(async (instruction: string) => { seen.push(instruction); return { theGap: 'One site has no owner.', whatToDo: [], whatTheNumbersSay: [], whatWeFailedToAsk: [], whatThisCannotTellYou: [] }; }) };
    const room = {
      people: [
        { who: 'the initiator', isLead: true, role: null, finding: null, participantId: 'p1' },
        { who: 'participant A', isLead: false, role: null, finding: 'One site has no owner.', participantId: 'p2' },
      ],
      leadName: 'Wairimu Kamau',
      differences: [],
    };
    const out = await svc.judgeTheAnswers('g1', room);
    console.log(`THE ROOM JUDGEMENT RAN VERSION ${runs.version} (${out.judgement.promptVersionId}), WITH THIS RULE\n${NEVER_A_PRONOUN_FOR_A_PERSON}`);
    expect(seen[0]).toContain(NEVER_A_PRONOUN_FOR_A_PERSON);
    expect(seen[0]).not.toContain('even twice in one sentence');
    expect(out.judgement.promptVersionId).toBe(runs.id);
    expect(out.judgement.promptVersionId).not.toBe('room-v1');
  });
});
