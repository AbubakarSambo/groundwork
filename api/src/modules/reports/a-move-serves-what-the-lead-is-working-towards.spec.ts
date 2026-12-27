import { Logger } from '@nestjs/common';
import { ReportsService } from './reports.service';
import { theRoomJudgementTemplate, THE_ROOM_JUDGEMENT_SCHEMA, whatTheyAreWorkingTowards } from './the-judgement-over-the-answers';
import { SEED_PROMPTS } from '../conversation/prompt-library';
import { whereEachThingStandsNow, whereEachTargetStandsSaid } from '../board/where-each-thing-stands-now';
import { THE_JUDGEMENT_ROOM_KEY } from './the-judgement-over-the-answers';

/**
 * A MOVE SERVES WHAT THE LEAD IS WORKING TOWARDS (Msingi round 3, A8).
 *
 * Baraka's "What to do" said: "Give Kito Dube an answer on Samuel's money before the next check-in so Kito can reply to Samuel's family, and
 * review with Kito the slow morning Ledgerline receiving screen and the twice-daily Nakuru cold room logs required under NCG-INS-5521."
 * Kito had written "Small issue, the receiving screen is slow in the morning rush." Nothing waited on it and none of Baraka's rules asked to
 * hear about it; the answer key says it needs no alert. The judgement was handed every open thing and nothing to weigh it against.
 *
 * Now it is handed what Baraka is working towards, read the one way the risk writer reads it (theLeadsOwnRules), and the risks on record as
 * Baraka reads them (theRisksAsThisReaderReadsThem), and told to read each move against those. No list of words decides what is minor.
 */
const BRIEF = 'Moving four depots (Nairobi, Nakuru, Kisumu, Mombasa) from the old stock system onto Ledgerline. When asked what this is aiming at, the answer was taken to mean these 2 things. Know where each depot really stands. Know what is in the way.';
const KISUMU_RISK = {
  key: 'k1', says: 'Kisumu is live on Ledgerline while its chiller and juice lines have no count loaded, so the depot\'s stock figures are wrong until the recount is loaded.',
  actBy: '2026-12-04', cost: null, restsOn: null, restsOnShared: false, actsParticipantId: null, writtenOn: '2026-11-25', writtenWith: 'the-risk-writer.ts, group 11',
};

function judgeBaraka(more: Record<string, any> = {}) {
  const handed: { instruction: string; material: string }[] = [];
  const answers: Record<string, any> = {
    ...more,
    'ground.findUnique': { id: 'g-ops', organizationId: 'org-msingi', initiatorId: 'u-baraka', brief: BRIEF, whatACompleteAnswerHolds: [], participants: [{ id: 'p-lerato', userId: 'u-lerato', user: { firstName: 'Lerato' } }] },
    'user.findUnique': { firstName: 'Baraka' },
    'groundContextItem.findMany': [
      { id: 'c1', kind: 'WAY_OF_WORKING', text: 'Each team member reports where their depot or part of the Ledgerline move stands, what work has actually been completed and how that completion is verified, and anything in the way.', audience: 'EVERYONE' },
    ],
    'workItem.findMany': [{ id: 'w-kisumu', name: 'Kisumu depot on Ledgerline', stage: 'live', ownerParticipantId: 'p-lerato', fields: { _risk: KISUMU_RISK } }],
  };
  const prisma: any = new Proxy({}, {
    get: (_t, model: string) => new Proxy({}, {
      get: (_t2, method: string) => async () => {
        const hit = answers[`${model}.${String(method)}`];
        if (hit !== undefined) return hit;
        return String(method).endsWith('Many') ? [] : null;
      },
    }),
  });
  const svc = Object.create(ReportsService.prototype) as any;
  svc.prisma = prisma;
  svc.logger = new Logger('test');
  svc.prompts = { getActive: jest.fn(async () => { throw new Error('none stored'); }) };
  svc.anthropic = {
    extract: jest.fn(async (instruction: string, messages: any[]) => {
      handed.push({ instruction, material: String(messages?.[0]?.content ?? '') });
      return { theGap: 'Kito Dube says the logger is in.', whatToDo: [], whatTheNumbersSay: [], whatThisCannotTellYou: [] };
    }),
  };
  const room = {
    people: [
      { who: 'Baraka Mutua', isLead: true, role: null, finding: null, participantId: 'p-baraka' },
      { who: 'Kito Dube', isLead: false, role: 'depot supervisor at Nakuru', finding: 'Kito Dube says Nakuru depot is fine on Ledgerline and pickers are using the scanners, though the receiving screen is slow in the morning rush.', participantId: 'p-kito' },
      { who: 'Lerato Nkosi', isLead: false, role: 'logistics officer for Kisumu and Mombasa', finding: 'Lerato Nkosi says she recounted the Kisumu chiller and juice lines on 21 November and Imani has the file.', participantId: 'p-lerato' },
    ],
    leadName: 'Baraka Mutua',
    differences: [],
  };
  return { run: () => svc.judgeTheAnswers('g-ops', room), handed };
}

/*
 * RETEST 9, D-02-R4-01. Achieng's D2U2 report said "No container count came from Hamid Qureshi or you" beside the board's "60 containers of
 * 60", which the board counts from her own lines about him. The judgement is handed the target as stored, the one count the board reads.
 */
describe('the judgement reads each target as the board counts it', () => {
  it('Lerato\'s 60 of 60, held by her, is in what the judgement is handed', async () => {
    const { run, handed } = judgeBaraka({ 'groundObjective.findMany': [{ name: 'Containers stuffed and sealed at Kitengela', target: 60, count: 60, ownerParticipantId: 'p-lerato' }, { name: 'Yard insurance certificate renewed', target: null, count: null, ownerParticipantId: null }] });
    await run();
    const material = handed[0].material;
    /* Changed in fix plan 10 (M2, D-02-R4-01): the block now also says the count is where the target stands, whatever an earlier line said. */
    expect(material).toContain('WHERE EACH TARGET STANDS NOW, AS THE BOARD COUNTS IT FROM EVERYTHING SAID ABOUT IT, BY WHOEVER SAID IT. Each count here came in, and it is where the target stands now, whatever an earlier line said.');
    expect(material).toContain('- Containers stuffed and sealed at Kitengela: 60 of 60, held by Lerato Nkosi.');
    expect(material).not.toContain('Yard insurance certificate renewed');
  });
});

describe('what the judgement over Baraka\'s Operations check-in is handed', () => {
  it('Baraka\'s own aims and rules, and the risk on record as he reads it, under one heading', async () => {
    const { run, handed } = judgeBaraka();
    await run();
    const material = handed[0].material;
    expect(material).toContain('WHAT THE PERSON RUNNING THIS IS WORKING TOWARDS');
    expect(material).toContain(`    ${BRIEF}`);
    expect(material).toContain('    Each team member reports where their depot or part of the Ledgerline move stands');
    expect(material).toContain('  The risks on record, each with its latest useful day:');
    expect(material).toContain('Kisumu is live on Ledgerline while its chiller and juice lines have no count loaded');
    expect(material).toMatch(/The latest useful day to act (?:is|was) Friday 4 December/);
  });

  it('and is told to read each move against it, not to list every open thing', async () => {
    const { run, handed } = judgeBaraka();
    await run();
    expect(handed[0].instruction).toContain('A MOVE SERVES WHAT THE PERSON RUNNING THIS IS WORKING TOWARDS');
    expect(handed[0].instruction).toContain('Read each open thing for how much it matters to those, from what the person who raised it said about it and what it holds up, not for whether it is open.');
    expect(handed[0].instruction).toContain('A small trouble the person who raised it called small, that holds nothing up and that no rule asks to hear about, is not a move and is never joined to one');
    expect(handed[0].instruction).toContain('3. WHAT TO DO, ranked, most valuable first, up to five.');
  });
});

describe('the instruction that runs is the new one', () => {
  it('the room judgement is seeded, so a start stores these words and makes them the version that runs', () => {
    expect(SEED_PROMPTS.find((p) => p.key === THE_JUDGEMENT_ROOM_KEY)?.content).toBe(theRoomJudgementTemplate());
  });

  it('the schema asks for moves that serve an aim, a rule or a risk', () => {
    expect(THE_ROOM_JUDGEMENT_SCHEMA.input_schema.properties.whatToDo.description).toBe('Up to five moves, most valuable first, each one serving what the person running this is working towards: an aim, one of their own rules, or a risk on record. One per person where the record calls for a different conversation with each.');
  });
});

describe('whatTheyAreWorkingTowards', () => {
  it('says so plainly where nothing was written down and nothing is at risk', () => {
    expect(whatTheyAreWorkingTowards([], [])).toBe('');
    expect(whatTheyAreWorkingTowards([{ says: 'Know what is in the way.' }], [])).toBe('WHAT THE PERSON RUNNING THIS IS WORKING TOWARDS\n  Their aims and their own rules, in their words:\n    Know what is in the way.\n  No risk is on record.');
  });
});

/*
 * FIX PLAN 10, M2, D-02-R4-01. The D2U2 report's opening, which the picture writes and everybody in the check-in reads, still said "no update
 * beyond the starting 14 of 60" under the board's 60 of 60. The picture is handed the same block as the judgement (whereEachTargetStandsNow),
 * with the team's targets always, and a person's own target only where everybody may read the targets.
 */
describe('the picture that writes the opening reads the targets as the board counts them', () => {
  /* The block is now said by the one builder every writer reads (where-each-thing-stands-now.ts, fix plan 13 Q1), so the targets are read
     from it, and a limit is said as a limit: D2U2's overtime is "730 dollars, against a limit of 900 dollars, so it is within the limit", so
     no writer reads 730 under 900 as short of a goal or over a limit (D-02-R13-01). The figures and the privacy rule are as before. */
  const TARGETS = [
    { name: 'Containers stuffed and sealed at Kitengela', target: 60, count: 60, unit: 'containers', direction: null, ownerParticipantId: 'p-hamid', isADecisionAboutAPerson: false },
    { name: 'Yard overtime a week', target: 900, count: 730, unit: 'dollars', direction: 'LIMIT', ownerParticipantId: null, isADecisionAboutAPerson: false },
  ];
  const builtFrom = async () => (await whereEachThingStandsNow({ groundObjective: { findMany: jest.fn(async () => TARGETS) } }, 'g-d2u2')).targets;
  it('where each person sees only their own target, the opening is given the team\'s target and not Hamid\'s', async () => {
    const block = whereEachTargetStandsSaid(await builtFrom(), (t: string) => t, (pid: string | null) => (pid ? 'Participant B' : null), (t) => !t.ownerParticipantId);
    console.log(`WHAT THE PICTURE IS GIVEN (their own targets):\n${block}`);
    expect(block).toContain('- Yard overtime a week: 730 dollars, against a limit of 900 dollars, so it is within the limit.');
    expect(block).not.toContain('Containers');
  });
  it('where everybody sees the targets, the opening is given 60 of 60 with whose it is', async () => {
    const block = whereEachTargetStandsSaid(await builtFrom(), (t: string) => t, (pid: string | null) => (pid === 'p-hamid' ? 'Participant B' : null));
    console.log(`WHAT THE PICTURE IS GIVEN (everybody's targets):\n${block}`);
    expect(block).toContain('Each count here came in, and it is where the target stands now, whatever an earlier line said.');
    expect(block).toContain('- Containers stuffed and sealed at Kitengela: 60 of 60 containers, held by Participant B.');
  });
});
