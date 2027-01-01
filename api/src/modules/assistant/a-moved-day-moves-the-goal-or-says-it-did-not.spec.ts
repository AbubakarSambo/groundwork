import { AssistantService } from './assistant.service';
import { theChangeSaidBack, theGoalChangeSheSaid, type ACheckInSheRuns } from './a-goal-changed-in-ask';

/*
 * A DAY THEY ASK TO MOVE IS MOVED ON THE GOAL, OR THEY ARE TOLD IT WAS NOT (31 December 2026). Adam runs the study. The one reading knew he was
 * moving a day, but the goal reader was not told so and found no change, and his order was then checked as a claim: a note was written, he read "I
 * have put down that you moved the start of fieldwork", and the goal, the board and Ask still said Monday 11 January.
 */
const ORDER = 'Move the start of fieldwork to Wednesday 13 January.';
const study: ACheckInSheRuns = {
  id: 'g1', label: 'Farmer Savings Study',
  goals: [
    { id: 'o-field', name: 'Start fieldwork in Kaduna', target: null, ownerParticipantId: 'p-zainab', dueOn: new Date('2027-01-11T00:00:00Z') },
    { id: 'o-farmers', name: 'Interview farmers', target: 400, ownerParticipantId: 'p-zainab', dueOn: new Date('2027-01-29T00:00:00Z') },
  ] as any,
  people: [{ id: 'p-adam', firstName: 'Adam Yusuf' }, { id: 'p-zainab', firstName: 'Zainab Musa' }],
};
const reads = (raw: any) => { const asked: string[] = []; return { asked, extract: async (_p: string, h: any[]) => { asked.push(h[0].content); return raw; } }; };
const heard = (engine: any) => theGoalChangeSheSaid(engine, null, ORDER, [study], new Date('2027-01-08T08:00:00Z'), true) as Promise<any>;

describe('the goal reader, told that they are moving a day', () => {
  it('says back only the day, from the day on record to the new one, even where the reading words the goal again', async () => {
    const engine = reads({ changes: true, each: [{ replaces: ['o-field'], aim: 'Zainab Musa will start fieldwork in Kaduna', whose: 'Zainab Musa', dueOn: '2027-01-13' }] });
    const found = await heard(engine);
    expect(engine.asked[0]).toContain('They are moving the day something is due.');
    expect(theChangeSaidBack(found)).toBe('I will move Zainab Musa’s “Start fieldwork in Kaduna” from Monday 11 January to Wednesday 13 January on “Farmer Savings Study”. Nothing else moves. Shall I?');
    expect(found.said.each[0].onlyTheDay).toBe(true);
  });
  it('adds no new target for a day that moves', async () => {
    expect(await heard(reads({ changes: true, adds: [{ checkIn: 'Farmer Savings Study', aim: 'Start fieldwork', whose: 'Zainab Musa', dueOn: '2027-01-13' }] }))).toBeNull();
  });
  it('a number on record stays with it, and a new number said with the day is a change of its own', async () => {
    const farmers = (target: number) => ({ changes: true, each: [{ replaces: ['o-farmers'], aim: 'Interview farmers', whose: 'Zainab Musa', target, dueOn: '2027-02-05' }] });
    expect((await heard(reads(farmers(400)))).changes[0].onlyTheDay).toBe(true);
    expect((await heard(reads(farmers(300)))).changes[0].onlyTheDay).toBeFalsy();
  });
});

describe('where no goal was found to move', () => {
  const nobodysPromise = { verdict: 'backed', found: '', promises: [], linesOff: [], items: [], lines: [], news: [{ about: 'x', says: 'The start of fieldwork is moved.', kind: 'plan' }], settled: [], received: [] };
  function ask(runs: boolean, checked: any = nobodysPromise) {
    const s: any = Object.create(AssistantService.prototype);
    s.engine = { extract: async (_p: string, _h: any[], tool: any) => (tool?.name === 'the_correction_checked' ? checked : null) };
    s.prisma = { workItem: { findMany: async () => [] }, groundParticipant: { findMany: async () => [{ groundId: 'g1', ground: { label: 'Farmer Savings Study', initiator: { firstName: 'Adam', lastName: 'Yusuf' } } }] } };
    s.whatTheRecordHoldsFor = async () => ({ firstName: 'Zainab', facts: [], promises: [], items: [], lines: [], numbers: [], documents: [] });
    s.theWaitsACorrectionChanges = jest.fn(async () => []);
    s.putTheCorrectionOnRecord = jest.fn(async () => []);
    s.commitmentsIMayMove = async () => [];
    s.aColleagueNamedIn = async () => null;
    s.theCheckInsReadHere = async () => ({});
    s.theCheckInsSheRuns = async () => (runs ? [study] : []);
    return s;
  }
  const said = (r: any) => r.blocks[0];

  it('the lead is told nothing moved and asked which goal, and nothing is written', async () => {
    const s = ask(true);
    const b = said(await s.moveADeadline('org', 'x-adam', 'u-adam', ORDER));
    expect(b.whyNot).toBe(true);
    expect(b.body).toContain('No day has been moved');
    expect(b.body).toContain('which goal you mean');
    expect(s.putTheCorrectionOnRecord).not.toHaveBeenCalled();
    expect(s.theWaitsACorrectionChanges).not.toHaveBeenCalled();
  });
  it('somebody in the team is told who can move it, and nothing is written', async () => {
    const s = ask(false);
    const b = said(await s.moveADeadline('org', 'x-zainab', 'u-zainab', ORDER));
    expect(b.whyNot).toBe(true);
    expect(b.body).toBe('No day has been moved, and the day on record stands. Only the person who runs a check-in can move the day of a goal in it. Adam Yusuf runs "Farmer Savings Study".');
    expect(s.putTheCorrectionOnRecord).not.toHaveBeenCalled();
  });
});

/* Adam runs six check-ins, and the reader was given the five newest, so the study, the oldest, and its goals were never put to it (31 December 2026). */
describe('the check-ins given to the goal reader', () => {
  it('are all the ones still running that they run, however many', async () => {
    const s: any = Object.create(AssistantService.prototype);
    const rows = Array.from({ length: 12 }, (_, i) => ({ id: `g${i}`, label: `Check-in ${i}`, objectives: [], participants: [] }));
    s.prisma = { ground: { findMany: async ({ take }: any) => rows.slice(0, take ?? rows.length) } };
    expect((await s.theCheckInsSheRuns('org', 'u-adam', null)).map((g: any) => g.id)).toEqual(rows.map((r) => r.id));
  });
});

describe('a yes to what Ask itself offered to change', () => {
  const OFFERED = 'Start fieldwork in Kaduna is still due on Monday 11 January. Would you like me to move it to Wednesday 13 January?';
  const ASKS = 'Move Start fieldwork in Kaduna to Wednesday 13 January.';
  function yes(reading: any) {
    const s: any = Object.create(AssistantService.prototype);
    s.prisma = { assistantTurn: { findMany: async () => [{ content: OFFERED }] } };
    s.engine = { extract: async () => ({ asks: ASKS, to_be_done: true }) };
    s.whatSheRuns = async () => ({ live: [] });
    s.theDirectionWaitingFor = async () => [];
    s.executive = { whatItChanges: async () => ({ said: '', left: [ASKS] }) };
    s.readTheMessage = async () => reading;
    s.respondInner = jest.fn(async () => ({ lane: 'set_an_objective', composedBy: 'rules', blocks: [] }));
    s.aQuestionAnsweredFromTheDocuments = jest.fn(async () => ({ lane: 'answer_from_documents', composedBy: 'model', blocks: [] }));
    return { s, hear: () => s.anAgreementAnswered('org', 'pid', 'x-adam', 'u-adam', 'Yes') };
  }
  it('is that request, on the road that does it, never an answer from the record', async () => {
    const y = yes({ is: 'request', means: { kind: 'wants', guide: 'move_a_deadline' } });
    expect((await y.hear()).lane).toBe('set_an_objective');
    expect(y.s.respondInner.mock.calls[0][2]).toBe(ASKS);
    expect(y.s.aQuestionAnsweredFromTheDocuments).not.toHaveBeenCalled();
  });
  it('is answered once where it reads as a question or as another yes, and never goes round again', async () => {
    for (const r of [{ is: 'question', means: { kind: 'question' } }, { is: 'request', means: { kind: 'agreement' } }]) {
      const y = yes(r);
      expect((await y.hear()).lane).toBe('answer_from_documents');
      expect(y.s.respondInner).not.toHaveBeenCalled();
    }
  });
});
