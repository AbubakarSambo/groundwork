/**
 * THE RECORD IS WRITTEN FROM THE CONVERSATION'S ASSESSMENT, BY ONE WRITER (one source, part 2).
 *
 * What is proved here, against what a person reads on the record:
 *   - each part of the assessment becomes the kind of line it always was (a promise of their own a COMMITMENT, work and claims
 *     PROGRESS, a wait a WORRY, an aim SUCCESS_DEFINITION, a date TIMEFRAME, a decision INTENT), one line per thing said;
 *   - the lead's private notes, the team, the risks, setup's words and anything only the lead may see never become a line;
 *   - whatever the assessment holds as said is a line, however short ("12 cleared.", D-070): the assessment is the one judge of what was
 *     said, so the record cannot disagree with it; a remark about Groundwork and words they never said are still not lines;
 *   - a line already on the check-in's record is never written twice, so a retry or a second press adds nothing;
 *   - the close itself writes nothing to the record, and every path that ended a conversation writes it from the assessment.
 */
import { readFileSync } from 'fs';
import { join } from 'path';
import { ConversationService } from './conversation.service';
import { theRecordLinesIn } from './the-record-from-the-assessment';
import { anAssessmentHolding } from './an-assessment-for-a-spec';
import { withTheConfirmationsKept } from './confirmed-by-who-received-it';

const AMANI_SAID = [
  'I delivered 40 cartons to Westgate on Monday, the signed note is attached.',
  'I will call Westgate on Friday to confirm the next order.',
  'Waiting on Grace for the price list since last week.',
  'We decided to stop selling to Kilele until they pay.',
  'you are repeating yourself',
];

const item = (section: string, i: number, x: object) => ({ id: `r1.${section}.${i}`, from: [i + 1], whoMaySee: 'the people in this check-in', saidWordForWord: true, ...x });

function amanisAssessment() {
  const a: any = anAssessmentHolding();
  a.messages = [
    { n: 1, turnId: 't1', where: 'check-in', at: null }, { n: 2, turnId: 't2', where: 'check-in', at: null },
    { n: 3, turnId: 't3', where: 'check-in', at: null }, { n: 4, turnId: 't4', where: 'check-in', at: null },
    { n: 5, turnId: 't5', where: 'check-in', at: null }, { n: 6, turnId: null, where: 'setup', at: null },
  ];
  a.claims = [item('claims', 0, { words: 'I delivered 40 cartons to Westgate on Monday', proof: 'proved', claim: 'Delivered 40 cartons' })];
  /* The same words as the claim: one line, not two. */
  a.workUpdates = [item('workUpdates', 0, { words: 'I delivered 40 cartons to Westgate on Monday', area: 'Westgate' })];
  a.numbers = [item('numbers', 0, { words: '40 cartons', figure: '40' })];
  a.promises = [item('promises', 1, { words: 'I will call Westgate on Friday to confirm the next order', byThePerson: true })];
  a.dates = [item('dates', 1, { words: 'on Friday', when: 'Friday' })];
  a.blockers = [item('blockers', 2, { words: 'Waiting on Grace for the price list since last week.', what: 'the price list' })];
  a.decisions = [item('decisions', 3, { words: 'We decided to stop selling to Kilele until they pay.', decision: 'Stop selling to Kilele' })];
  a.everythingElse = [item('everythingElse', 4, { words: 'you are repeating yourself' })];
  /* What only the lead may read, and setup's own words, never reach the record. */
  a.observations = [{ ...item('observations', 0, { words: 'I delivered 40 cartons to Westgate on Monday, the signed note is attached', observed: 'other' }), whoMaySee: 'the lead only' }];
  a.setup = {
    objective: [], success: [{ ...item('setup.success', 5, { words: 'Every shop restocked weekly by Friday.' }) }], team: [], timing: [], rules: [],
    risks: [{ ...item('setup.risks', 5, { words: 'Amani may leave in March for a better offer.' }), whoMaySee: 'the lead only' }],
    privateNotes: [{ ...item('setup.privateNotes', 5, { words: 'Amani is slow to send proof, watch him.' }), whoMaySee: 'the lead only' }],
  };
  return a;
}

function aWorld(onRecord: { text: string }[] = []) {
  const written: any[] = [];
  const prisma: any = new Proxy({
    conversationTurn: { findMany: jest.fn(async () => AMANI_SAID.map((content) => ({ content }))) },
    groundParticipant: { findMany: jest.fn(async () => [{ nameGiven: null, user: { firstName: 'Amani', lastName: 'Wekesa' } }, { nameGiven: null, user: { firstName: 'Grace', lastName: 'Achieng' } }]) },
    recordEntry: {
      findMany: jest.fn(async () => onRecord),
      createMany: jest.fn(async (a: any) => { written.push(...a.data); return { count: a.data.length }; }),
      update: jest.fn(async (a: any) => a),
      updateMany: jest.fn(async () => ({ count: 1 })),
      deleteMany: jest.fn(async () => ({ count: 0 })),
    },
    checkIn: { findUnique: jest.fn(async () => ({ completedAt: new Date('2026-11-02T09:00:00Z'), startedAt: new Date('2026-11-02T08:40:00Z') })) },
  }, {
    get(target: any, prop: string) {
      if (!(prop in target) && typeof prop === 'string' && !prop.startsWith('$')) {
        target[prop] = { findMany: jest.fn(async () => []), findFirst: jest.fn(async () => null), findUnique: jest.fn(async () => null), count: jest.fn(async () => 0), update: jest.fn(async (a: any) => a), updateMany: jest.fn(async () => ({ count: 0 })), createMany: jest.fn(async () => ({ count: 0 })) };
      }
      return target[prop];
    },
  });
  const svc = new ConversationService(prisma, {} as any, {} as any, {} as any, {} as any, {} as any, {} as any, {} as any, {} as any, {} as any) as any;
  return { svc, written };
}

describe('the record, written from the conversation\'s assessment', () => {
  it('writes one line per thing said, each the kind it always was, in their own words', async () => {
    const w = aWorld();
    const n = await w.svc.writeTheRecordFromTheAssessment({ id: 'ci', participantId: 'p-amani', groundId: 'g' }, amanisAssessment());
    expect(w.written.map((r) => [r.type, r.text])).toEqual([
      ['COMMITMENT', 'I will call Westgate on Friday to confirm the next order'],
      ['WORRY', 'Waiting on Grace for the price list since last week.'],
      ['INTENT', 'We decided to stop selling to Kilele until they pay.'],
      ['PROGRESS', 'I delivered 40 cartons to Westgate on Monday'],
    ]);
    expect(n).toBe(4);
    expect(w.written.every((r) => r.checkInId === 'ci' && r.participantId === 'p-amani' && r.saidWordForWord === true)).toBe(true);
    expect(w.written.find((r) => r.type === 'PROGRESS')).toMatchObject({ verifiability: 'HIGH' });
  });

  it('never writes what only the lead may read, setup\'s words, her notes on a person, or a remark about Groundwork', async () => {
    const w = aWorld();
    await w.svc.writeTheRecordFromTheAssessment({ id: 'ci', participantId: 'p-amani', groundId: 'g' }, amanisAssessment());
    const all = w.written.map((r) => r.text).join('\n');
    expect(all).not.toMatch(/signed note is attached/);
    expect(all).not.toMatch(/better offer|slow to send proof|restocked weekly/);
    expect(all).not.toMatch(/repeating yourself/);
  });

  it('writes nothing already on the check-in\'s record, so a retry or a second press adds no line twice', async () => {
    const w = aWorld([{ text: 'I will call Westgate on Friday to confirm the next order' }, { text: 'Waiting on Grace for the price list since last week.' }]);
    await w.svc.writeTheRecordFromTheAssessment({ id: 'ci', participantId: 'p-amani', groundId: 'g' }, amanisAssessment());
    expect(w.written.map((r) => r.type)).toEqual(['INTENT', 'PROGRESS']);
  });

  /* CHANGED (fix plan 14, T7, D-12-R12-04): a kept line is changed by updateMany, so a line another read took away meanwhile is no error. */
  it('a kept line takes its standing from the assessment as it now reads, and one it no longer holds as proved is not proved (15 December 2026)', async () => {
    const w = aWorld([
      { id: 'r1', text: 'Waiting on Grace for the price list since last week.', standing: 'proved' } as any,
      { id: 'r2', text: 'The customs system was down on Tuesday; notice attached.', standing: 'proved' } as any,
      { id: 'r3', text: 'Nakuru sold 900 crates yesterday.', standing: 'cannot be true' } as any,
    ]);
    await w.svc.writeTheRecordFromTheAssessment({ id: 'ci', participantId: 'p-amani', groundId: 'g' }, amanisAssessment());
    const updates = (w.svc.prisma.recordEntry.updateMany as jest.Mock).mock.calls.filter(([a]) => a.data.standing !== undefined).map(([a]) => [a.where.id, a.data.standing]);
    expect(updates).toEqual([['r1', 'said'], ['r2', 'said']]);
  });

  /* D-12-R12-04 (20-day run): two reads of Mercy's check-in at once, one in a data step and one live; one took a line away while the other
     changed it, and prisma logged "Record to update not found". A line that is no longer there is nothing to change. */
  it('a kept line another read took away meanwhile is nothing to change, and the record is still written', async () => {
    const w = aWorld([{ id: 'gone', text: 'Waiting on Grace for the price list since last week.', standing: 'proved' } as any]);
    (w.svc.prisma.recordEntry.updateMany as jest.Mock).mockResolvedValue({ count: 0 });
    await expect(w.svc.writeTheRecordFromTheAssessment({ id: 'ci', participantId: 'p-amani', groundId: 'g' }, amanisAssessment())).resolves.toBe(3);
    expect(w.svc.prisma.recordEntry.update).not.toHaveBeenCalled();
  });

  /* D-04-R3-01, follow-up (20-day run): Harriet confirmed Daniel's line; a later read of his check-in set it back to "said". */
  it('a confirmed line keeps how it stands when the check-in is read again: the read never sets it, and the read proves its item', async () => {
    const w = aWorld([
      { id: 'confirmed', text: 'Waiting on Grace for the price list since last week.', standing: 'proved', confirmedAt: new Date('2026-12-10') } as any,
      { id: 'plain', text: 'I will call Westgate on Friday to confirm the next order', standing: 'proved' } as any,
    ]);
    await w.svc.writeTheRecordFromTheAssessment({ id: 'ci', participantId: 'p-amani', groundId: 'g' }, amanisAssessment());
    const updates = (w.svc.prisma.recordEntry.updateMany as jest.Mock).mock.calls.filter(([a]) => a.data.standing !== undefined).map(([a]) => [a.where.id, a.data.standing]);
    expect(updates).toEqual([['plain', 'said']]);
    const read = withTheConfirmationsKept(amanisAssessment(), ['Waiting on Grace for the price list since last week'])!;
    expect(read.blockers![0]).toMatchObject({ proof: 'proved', proofIs: 'confirmed by the person who received it' });
    expect(theRecordLinesIn(read, () => true).find((l) => l.text.startsWith('Waiting on Grace'))!.standing).toBe('proved');
  });

  /* D-02-R3-02 and D-12-R3-02 (20-day run, retest 3): Achieng's one sentence stood on the record three times, whole and as its two halves, and
     her goodbye stood as progress, because each read of her check-in only ever added lines. */
  it('is the latest read: a line an earlier read kept that this read no longer holds goes, and nothing another writer kept', async () => {
    const w = aWorld([
      { id: 'half', text: 'I delivered 40 cartons', type: 'PROGRESS' } as any,
      { id: 'bye', text: "That's all from me this week.", type: 'PROGRESS' } as any,
      { id: 'held', text: 'Waiting on Grace for the price list since last week.', type: 'WORRY' } as any,
      { id: 'od', text: 'On the refund process, the written process says otherwise.', type: 'OPERATING_DIFFERENCE' } as any,
    ]);
    await w.svc.writeTheRecordFromTheAssessment({ id: 'ci', participantId: 'p-amani', groundId: 'g' }, amanisAssessment());
    /* A line somebody confirmed or disputed is theirs to keep, so the removal asks for neither. */
    expect(w.svc.prisma.recordEntry.deleteMany).toHaveBeenCalledWith({ where: { id: { in: ['half', 'bye'] }, confirmedAt: null, disputedAt: null } });
    expect(w.written.map((r) => r.text)).not.toContain('Waiting on Grace for the price list since last week.');
  });

  it('a goodbye is never a still-open item, so it never reaches the record (D-02-R3-02, D-12-R3-02)', () => {
    const { THE_ASSESSMENT_PROMPT } = require('./the-assessment');
    /* Reworded in fix plan 10 (D-08-R10-01): a goodbye anywhere in a message, not only a whole message, is never progress. */
    expect(THE_ASSESSMENT_PROMPT).toContain('nothing to record, and they never go under everythingElse or stillOpen, even where they end the conversation with a question still open');
  });

  it('carries a document, what they said about their work and the people in it, and anything else they said (assessment test, 2 November)', () => {
    /* Brian's role, Aisha's attached letter and Ruth's asides were in the assessment and never reached the record, so the session
       report, which reads the record, never saw them. */
    const a: any = anAssessmentHolding();
    a.messages = [{ n: 1, turnId: 't1', where: 'check-in', at: null }, { n: 2, turnId: 't2', where: 'check-in', at: null }, { n: 3, turnId: 't3', where: 'check-in', at: null }];
    a.claims = [item('claims', 0, { words: 'The draft is 80 percent done' })];
    a.documents = [item('documents', 1, { words: 'I attached the signed engagement letter from Kilele Holdings' })];
    a.people = [item('people', 2, { words: 'Wanjiru signs off every write-off' })];
    a.everythingElse = [
      item('everythingElse', 2, { words: "My main role in the Kasarani Foods case is drafting the written submissions" }),
      /* A message kept whole holds the short line already read out of it: it is that line, not a second one. */
      item('everythingElse', 0, { words: 'The draft is 80 percent done and I will finish it this week' }),
    ];
    /* Lead-only parts never become lines, whatever words they hold. */
    a.roleSignals = [{ ...item('roleSignals', 0, { words: 'Chasing pending items as well as drafting' }), whoMaySee: 'the lead only' }];
    a.observations = [{ ...item('observations', 0, { words: 'Avoided the question about the lawyer' }), whoMaySee: 'the lead only' }];
    expect(theRecordLinesIn(a, () => true).map((l) => [l.type, l.text])).toEqual([
      ['PROGRESS', 'The draft is 80 percent done'],
      ['PROGRESS', 'I attached the signed engagement letter from Kilele Holdings'],
      ['PROGRESS', 'Wanjiru signs off every write-off'],
      ['PROGRESS', 'My main role in the Kasarani Foods case is drafting the written submissions'],
    ]);
  });

  it('maps every part it holds; the writer then keeps only words the person said', () => {
    const a: any = anAssessmentHolding();
    a.workUpdates = [item('workUpdates', 0, { words: 'Nothing new to add' }), item('workUpdates', 0, { words: 'Signed 12 shops in Nairobi' })];
    const lines = theRecordLinesIn(a, () => true);
    expect(lines.map((l) => l.text)).toEqual(['Nothing new to add', 'Signed 12 shops in Nairobi']);
  });

  /* D-070 (20-day run, round 4): Wairimu typed "Christmas week. The berth wait is still 3 days; the shipping line's notice is attached. 12 cleared."
     Her assessment held "12 cleared." as a figure and a claim; the record's writer judged it again, found it shorter than 12 letters, and
     dropped it, so the board and the weekly report never had her 12. The assessment is the one judge of what was said. */
  it('writes a short figure the assessment holds, so the record and the assessment agree (Wairimu\'s "12 cleared.")', async () => {
    const w = aWorld();
    const said = "Christmas week. The berth wait is still 3 days; the shipping line's notice is attached. 12 cleared.";
    w.svc.prisma.conversationTurn.findMany = jest.fn(async () => [{ content: said }]);
    const a: any = anAssessmentHolding();
    a.messages = [{ n: 1, turnId: 't1', where: 'check-in', at: '2026-12-28T06:02:00.000Z' }];
    a.numbers = [item('numbers', 0, { words: "The berth wait is still 3 days; the shipping line's notice is attached.", figure: '3' }), item('numbers', 0, { words: '12 cleared.', figure: '12' })];
    a.claims = [item('claims', 0, { words: '12 cleared.', claim: 'Kenya cleared 12 shipments during Christmas week.', proof: 'said' })];
    await w.svc.writeTheRecordFromTheAssessment({ id: 'ci', participantId: 'p-wairimu', groundId: 'g' }, a);
    expect(w.written.map((r) => r.text)).toEqual(['12 cleared.', "The berth wait is still 3 days; the shipping line's notice is attached."]);
  });

  /* D-08-R10-01 (20-day run, retest 10): Kamau's answer held "you" and "asked", so a word list took his whole message out of what he typed;
     no line read from it was his, and only his goodbye reached the record. Amani's board then said Kamau asked her for nothing. */
  it("writes every line the assessment read from a message that speaks to someone and closes the check-in (Kamau's request to Amani)", async () => {
    const w = aWorld();
    const answer = 'Honestly no idea. I asked their manager Halima on Tuesday and she said end of the month, which is too late for the 29th. Amani, you are the one who speaks to the owner, can you ask him to send the prices, the tour times and the menu by Wednesday? That is all from my side for now.';
    w.svc.prisma.conversationTurn.findMany = jest.fn(async () => [{ content: 'The dining page waits on their new menu.' }, { content: answer }]);
    const a: any = anAssessmentHolding();
    a.messages = [{ n: 1, turnId: 't1', where: 'check-in', at: null }, { n: 2, turnId: 't2', where: 'check-in', at: null }];
    a.blockers = [item('blockers', 0, { words: 'The dining page waits on their new menu.', what: 'the new menu' })];
    a.claims = [item('claims', 1, { words: 'I asked their manager Halima on Tuesday and she said end of the month, which is too late for the 29th.' })];
    a.people = [item('people', 1, { words: 'Amani, you are the one who speaks to the owner, can you ask him to send the prices, the tour times and the menu by Wednesday?' })];
    await w.svc.writeTheRecordFromTheAssessment({ id: 'ci', participantId: 'p-kamau', groundId: 'g' }, a);
    expect(w.written.map((r) => [r.type, r.text])).toEqual([
      ['WORRY', 'The dining page waits on their new menu.'],
      ['PROGRESS', 'I asked their manager Halima on Tuesday and she said end of the month, which is too late for the 29th.'],
      ['PROGRESS', 'Amani, you are the one who speaks to the owner, can you ask him to send the prices, the tour times and the menu by Wednesday?'],
    ]);
  });

  it('the close writes nothing to the record, and every path that ends a conversation writes it from the assessment', () => {
    const service = readFileSync(join(__dirname, 'conversation.service.ts'), 'utf8');
    expect(service.match(/recordEntry\.createMany/g)?.length).toBe(1);
    expect(service).not.toMatch(/extractRecordEntries|writeTheRecordAtTheEnd/);
    const assessAndThenRead = service.slice(service.indexOf('async assessAndThenRead('), service.indexOf('WHAT READS A FINISHED CHECK-IN\'S LINES'));
    expect(assessAndThenRead).toMatch(/'the record', async \(\) => \{ await this\.writeTheRecordFromTheAssessment\(checkIn, assessed\)/);
    const entry = readFileSync(join(__dirname, '..', 'entry', 'entry.service.ts'), 'utf8');
    expect(entry).not.toMatch(/extractRecordEntries/);
  });
});

/**
 * SOMEBODY ELSE'S DECISION SHE TELLS OF IS WHAT HAPPENED (N2: D-12-R11-02). Mercy sent "Here are the minutes from the Chemka committee
 * meeting on Friday, they name the three people who will sign on the account and the tariff they agreed." The read kept the committee's
 * decision, and the whole sentence took its kind, so the board said it was "something Mercy Jeptoo intends to do". The read says whose
 * decision it is (`state` "told of"), and the line is what she reported.
 */
describe('a decision somebody else made, as her record line', () => {
  const minutes = 'Here are the minutes from the Chemka committee meeting on Friday, they name the three people who will sign on the account and the tariff they agreed.';
  const holding = (state: string) => {
    const a = anAssessmentHolding();
    const item = (section: string, words: string, more: object) => ({ ...more, id: `r1.${section}.0`, words, from: [1], whoMaySee: 'the people in this check-in' as const, saidWordForWord: true });
    a.decisions = [item('decisions', 'they name the three people who will sign on the account', { decision: 'Who signs on the committee account.', state, whoDecides: 'Chemka committee' })] as any;
    a.claims = [item('claims', minutes, { claim: 'The minutes name the signatories.', proof: 'said' })] as any;
    return a;
  };
  it('is progress she reported, never something she intends to do', () => {
    expect(theRecordLinesIn(holding('told of'), () => true).map((l) => [l.type, l.text])).toEqual([['PROGRESS', minutes]]);
  });
  it('and a decision of her own is still what she means to do', () => {
    expect(theRecordLinesIn(holding('made'), () => true).map((l) => [l.type, l.text])).toEqual([['INTENT', minutes]]);
  });
});
