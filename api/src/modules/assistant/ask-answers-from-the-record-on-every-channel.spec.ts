jest.mock('../outstanding/a-delegate-acts-for-a-principal', () => ({
  ...jest.requireActual('../outstanding/a-delegate-acts-for-a-principal'),
  whoIsTheReader: jest.fn(async () => ({ kind: 'own', principalUserId: 'u-grace' })),
}));
jest.mock('../outstanding/the-outstanding-register', () => ({
  ...jest.requireActual('../outstanding/the-outstanding-register'),
  buildTheRegister: jest.fn(async () => ({ rows: [], toAsk: [] })),
}));

import { theRecordTheyMayRead, answerFromTheDocuments, theReportInWords, COULD_NOT_ANSWER_JUST_NOW, NOT_IN_THE_DOCUMENTS } from './a-question-is-answered-from-the-documents';
import { THE_MODEL_PROFILES } from '../conversation/the-model-profile';
import { onWhatsApp, byEmail } from './a-check-in-kept-in-the-app-is-not-read-on-whatsapp';
import { AssistantService, LOOKING_THROUGH_THE_RECORD } from './assistant.service';
import { rules, text } from './a-reply-is-a-payload-not-a-string';
import { asATextMessage } from '../public-api/a-reply-reads-as-a-text-message';
import { theMailTheyRepliedTo, theNewWordsOnly } from '../public-api/a-forward-from-a-team-member.service';
import { theRegisterInFull } from '../outstanding/the-register-in-plain-words';

/**
 * HALDEN QUARTER TEST, ROUND 2, CHANGE B. Ask answers from the record, the same on WhatsApp, by email and on the web, and is never cut short.
 * "What is costing the Group money?" read "the answer is not in them" when the answer call had only run out of time, the board's patterns were
 * never read, and email took another road. Everything a person reads is printed.
 */
const NOW = new Date('2026-11-20T09:00:00+01:00');
const people = [
  { id: 'p-amina', groundId: 'g', userId: 'u-amina', email: 'amina@halden.test', nameGiven: null },
  { id: 'p-musa', groundId: 'g', userId: 'u-musa', email: 'musa@halden.test', nameGiven: null },
];
const users = [{ id: 'u-amina', firstName: 'Amina', lastName: 'Bello' }, { id: 'u-musa', firstName: 'Musa', lastName: 'Garba' }];
const LATE = { title: 'Halden Fertilizer has paid late for its duty exemption applications again and again.', says: 'It paid late on 16 September, 30 September and 21 October.', tag: 'One business unit', items: ['w1', 'w2'] };
const ADJOURNED = { title: 'The petition hearing keeps being adjourned.', says: 'It was adjourned on 16 September, 30 September and 21 October.', tag: 'How the office works', items: ['w3'] };
const items = [
  { id: 'w1', kind: 'office item', name: 'Duty exemption, urea', stage: 'Overdue', fields: { From: 'Halden Fertilizer', _patterns: [LATE] }, ownerParticipantId: 'p-amina' },
  { id: 'w2', kind: 'office item', name: 'Duty exemption, potash', stage: 'Overdue', fields: { From: 'Halden Fertilizer', _patterns: [LATE] }, ownerParticipantId: 'p-musa' },
  { id: 'w3', kind: 'office item', name: 'Petition hearing', stage: 'Waiting', fields: { _patterns: [ADJOURNED] }, ownerParticipantId: 'p-musa' },
];

function aPrisma(): any {
  return {
    organization: { findUnique: jest.fn(async () => ({ personJudgementsOn: true })) },
    ground: { findMany: jest.fn(async ({ where }: any) => [{ id: 'g', label: 'Abuja office', initiatorId: 'u-lead', participants: [] as { id: string }[] }].filter((g) => where.OR.some((o: any) => o.initiatorId === g.initiatorId || (o.participants && people.some((p) => p.userId === o.participants.some.userId))))) },
    groundParticipant: { findMany: jest.fn(async ({ where }: any) => people.filter((p) => !where.userId || p.userId === where.userId).map((p) => ({ ...p }))) },
    user: { findMany: jest.fn(async ({ where }: any) => users.filter((u) => where.id.in.includes(u.id))) },
    checkIn: { findMany: jest.fn(async () => []) },
    workItem: { findMany: jest.fn(async ({ where }: any) => items.filter((i) => !where.ownerParticipantId || where.ownerParticipantId.in.includes(i.ownerParticipantId))) },
    itemEvidence: { findMany: jest.fn(async () => []) },
    groundDocument: { findMany: jest.fn(async () => []) },
  };
}

describe('the board’s patterns reach Ask, by the board’s own rule for who reads them', () => {
  /* Since Halden round 3 (group 13) the patterns of every check-in are one list, so the same thing in two check-ins is read as one. */
  const thePatterns = (docs: { fileName: string; content: string }[]) => docs.find((d) => d.fileName === 'the patterns across your check-ins')?.content ?? '';
  const allOf = (docs: { content: string }[]) => docs.map((d) => d.content).join('\n');

  it('the lead reads every pattern, with the items that show it and the check-in it is on', async () => {
    const docs = await theRecordTheyMayRead(aPrisma(), { organizationId: 'o', userId: 'u-lead' }, NOW);
    const content = thePatterns(docs);
    console.log(`THE PATTERNS, AS ASK READS THEM FOR THE LEAD\n${content}`);
    expect(content).toContain('THE PATTERNS ON THE BOARDS, ACROSS EVERY CHECK-IN YOU MAY READ.');
    expect(content).toContain(`- ${LATE.title} ${LATE.says} One business unit. The items that show it: Duty exemption, urea, Duty exemption, potash. In Abuja office.`);
    expect(content).toContain(ADJOURNED.title);
    /* Said once, though two items keep it. */
    expect(allOf(docs).split(LATE.title).length).toBe(2);
  });
  it('Musa reads a pattern only where every item that shows it is his, so nothing about Amina’s items reaches him', async () => {
    const docs = await theRecordTheyMayRead(aPrisma(), { organizationId: 'o', userId: 'u-musa' }, NOW);
    expect(thePatterns(docs)).toContain(ADJOURNED.title);
    expect(allOf(docs)).not.toContain(LATE.title);
    expect(allOf(docs)).not.toMatch(/urea|Amina/);
  });
  it('the same pattern on two of her check-ins is one list, with each check-in named', async () => {
    const prisma = aPrisma();
    prisma.ground.findMany = jest.fn(async () => [
      { id: 'g', label: 'Abuja office', initiatorId: 'u-lead' },
      { id: 'g2', label: 'Lagos office', initiatorId: 'u-lead' },
    ]);
    const content = thePatterns(await theRecordTheyMayRead(prisma, { organizationId: 'o', userId: 'u-lead' }, NOW));
    expect(content).toContain(`${LATE.title} ${LATE.says} One business unit. The items that show it: Duty exemption, urea, Duty exemption, potash. In Abuja office.`);
    expect(content).toContain(`${LATE.title} ${LATE.says} One business unit. The items that show it: Duty exemption, urea, Duty exemption, potash. In Lagos office.`);
    expect(content).toContain('Where the same thing keeps happening in more than one check-in, it is one pattern');
  });
});

const theirsToHear = (extract: jest.Mock) => async (...a: any[]) => (a[2]?.name === 'is_it_theirs_to_hear' ? { notTheirs: false } : extract(...a));

describe('a timeout is not an answer', () => {
  /* Whether it is theirs to hear is a call of its own, answered apart from the read these tests are about. */
  const ask = (extract: jest.Mock) => answerFromTheDocuments({ prisma: aPrisma(), engine: { extract: theirsToHear(extract) } }, { organizationId: 'o', userId: 'u-lead', question: 'What is costing the Group money?' });

  it.each([
    ['the web', (f: () => Promise<string>) => f()],
    ['WhatsApp', (f: () => Promise<string>) => onWhatsApp(f)],
    ['email', (f: () => Promise<string>) => byEmail(f, null)],
  ])('on %s, a call that runs out of time is said plainly, never as "not in them"', async (_c, on) => {
    const said = await on(() => ask(jest.fn(async () => { throw new Error('Gemini extract() timed out'); })));
    console.log(`THE LEAD READS, WHEN THE CALL RAN OUT OF TIME\n${said}`);
    expect(said).toBe(COULD_NOT_ANSWER_JUST_NOW);
    expect(said).not.toMatch(/not in them|could not find/i);
  });
  it('a call that comes back with nothing is said the same way', async () => {
    expect(await ask(jest.fn(async () => null))).toBe(COULD_NOT_ANSWER_JUST_NOW);
  });
  it('the answer call waits as long as the model profile says an answer does, on the model a person talks to', async () => {
    const extract = jest.fn(async () => ({ found: true, lead: 'Late payments by Halden Fertilizer are costing the Group money.' }));
    await ask(extract);
    expect((extract.mock.calls[0] as any[])[3]).toEqual({ fast: true, thinkingBudget: 1024, anAnswer: true });
    /* A minute on gemini-2.5, as before; longer on gemini-4-neon, which ran out at a minute on a quarter's record. */
    expect(THE_MODEL_PROFILES['gemini-2.5-flash'].waits.anAnswer).toBe(60_000);
    expect(THE_MODEL_PROFILES['gemini-4-neon'].waits.anAnswer).toBeGreaterThan(60_000);
  });
  it('"not in them" is said only when the model read the record and found nothing', async () => {
    expect(await ask(jest.fn(async () => ({ found: false, lead: '' })))).toBe(NOT_IN_THE_DOCUMENTS);
  });
});

describe('one answer, written for the channel', () => {
  const read = {
    found: true,
    lead: 'Halden Fertilizer paying late for its duty exemptions is what is costing the Group money.',
    points: ['It paid late on 16 September, 30 September and 21 October.', 'The petition hearing keeps being adjourned.', 'Two duty exemptions are overdue.', 'Amina has the urea one.', 'Musa has the potash one.'],
    offer: 'I can go through each late payment.',
  };
  const answer = (on: (f: () => Promise<string>) => Promise<string>) => {
    const extract = jest.fn(async (..._a: any[]) => read);
    return on(() => answerFromTheDocuments({ prisma: aPrisma(), engine: { extract: theirsToHear(extract) } }, { organizationId: 'o', userId: 'u-lead', question: 'What is costing the Group money?' })).then((said) => ({ said, extract }));
  };
  it('on WhatsApp it is short: the lead and at most three points, and the model is told so', async () => {
    const { said, extract } = await answer((f) => onWhatsApp(f));
    console.log(`ON WHATSAPP THE LEAD READS\n${said}`);
    expect(said.split('\n').filter((l) => l && l !== read.lead && l !== read.offer)).toHaveLength(3);
    expect(extract.mock.calls[0][1][0].content).toContain('THEY ASKED ON WHATSAPP');
    expect(extract.mock.calls[0][1][0].content).toContain(LATE.title);
  });
  it('by email it can be longer, with all five points', async () => {
    const { said, extract } = await answer((f) => byEmail(f, null));
    console.log(`BY EMAIL THE LEAD READS\n${said}`);
    for (const p of read.points) expect(said).toContain(p);
    expect(extract.mock.calls[0][1][0].content).toContain('THEY ASKED BY EMAIL');
  });
  it('the same question gets the same answer on every channel, only shorter on the phone', async () => {
    const phone = (await answer((f) => onWhatsApp(f))).said;
    const mail = (await answer((f) => byEmail(f, null))).said;
    expect(phone.split('\n')[0]).toBe(mail.split('\n')[0]);
  });
});

describe('what Ask reads beside the record', () => {
  const served = {
    position: 'Session 3 of 12.',
    whereThingsStand: { saying: 'Two duty exemptions are overdue, and the petition is still adjourned.', settled: ['The Kano letter was answered.'], openWithReasons: [{ topic: 'Who pays the late fee', positions: [{ who: 'Musa Garba', view: 'Halden Fertilizer should pay it.' }], atStake: 'The exemption lapses.', settledBy: 'A word from Halden Fertilizer.' }] },
    atAGlance: [], sections: [], whatEachPersonSaid: [{ who: 'Amina Bello', isYou: false, lines: ['I chased the urea payment on Monday.'] }], theConversationWorthHaving: null,
  };
  function aService(reader: { role: string; inIt: string[] }) {
    const svc = Object.create(AssistantService.prototype) as any;
    svc.logger = { warn: jest.fn(), log: jest.fn() };
    const grounds = [
      { id: 'g-in', label: 'Abuja office', organizationId: 'o', scenario: null, initiatorId: 'u-lead', createdByUserId: 'u-lead', participants: reader.inIt.includes('g-in') ? [{ userId: 'u-musa' }] : [] },
      { id: 'g-out', label: 'Lagos office', organizationId: 'o', scenario: null, initiatorId: 'u-other', createdByUserId: 'u-other', participants: [] },
    ];
    svc.prisma = {
      assistantTurn: { findMany: jest.fn(async ({ where }: any) => (where.personExternalId === 'musa-key' ? [
        { role: 'assistant', content: 'Two exemptions are overdue.', createdAt: new Date('2026-11-19T18:00:00Z') },
        { role: 'person', content: 'What is overdue?', createdAt: new Date('2026-11-19T17:59:00Z') },
      ] : [])) },
      organizationMembership: { findUnique: jest.fn(async () => ({ role: reader.role })) },
      ground: { findMany: jest.fn(async ({ where }: any) => (where?.id?.in ? grounds.filter((g) => where.id.in.includes(g.id)).map((g) => ({ id: g.id, report: { releasedAt: new Date('2026-11-18'), releasedSessions: [3] } })) : grounds)) },
      checkIn: { findMany: jest.fn(async () => [{ sessionNumber: 3, completedAt: new Date('2026-11-18') }]) },
      person: { findMany: jest.fn(async () => []) },
    };
    svc.reports = { sessionReport: jest.fn(async () => served) };
    return svc;
  }
  it('Musa reads the latest released report of his check-in, served as him, his own earlier turns, and nothing of a check-in he is not in', async () => {
    const svc = aService({ role: 'MEMBER', inIt: ['g-in'] });
    const docs = await svc.whatElseAskReads('o', 'musa-key', 'u-musa');
    const report = docs.find((d: any) => d.fileName.startsWith('THE LATEST REPORT OF'));
    console.log(docs.map((d: any) => `${d.fileName}\n${d.content}`).join('\n\n'));
    expect(report.fileName).toBe('THE LATEST REPORT OF Abuja office, session 3');
    expect(report.content).toContain('Two duty exemptions are overdue, and the petition is still adjourned.');
    expect(report.content).toContain('Amina Bello said: I chased the urea payment on Monday.');
    expect(svc.reports.sessionReport).toHaveBeenCalledWith('g-in', 3, 'u-musa', 'o');
    expect(svc.reports.sessionReport).not.toHaveBeenCalledWith('g-out', expect.anything(), expect.anything(), expect.anything());
    const turns = docs.find((d: any) => d.fileName === 'WHAT YOU ASKED BEFORE, AND WHAT GROUNDWORK SAID');
    expect(turns.content.split('\n')[0]).toMatch(/^You asked, .*: What is overdue\?$/);
    expect(svc.prisma.assistantTurn.findMany.mock.calls[0][0].where.personExternalId).toBe('musa-key');
  });
  it('a report not released yet is not read', async () => {
    const svc = aService({ role: 'MEMBER', inIt: ['g-in'] });
    svc.prisma.ground.findMany = jest.fn(async ({ where }: any) => (where?.id?.in ? [{ id: 'g-in', report: { releasedAt: null } }] : [{ id: 'g-in', label: 'Abuja office', organizationId: 'o', initiatorId: 'u-lead', createdByUserId: 'u-lead', participants: [{ userId: 'u-musa' }] }]));
    const docs = await svc.whatElseAskReads('o', 'musa-key', 'u-musa');
    expect(docs.some((d: any) => d.fileName.startsWith('THE LATEST REPORT OF'))).toBe(false);
    expect(svc.reports.sessionReport).not.toHaveBeenCalled();
  });
  it('by email, the mail they replied to is read as what the question is about', async () => {
    const body = 'Which of these is still unpaid?\n\nOn Mon, 16 Nov 2026 at 09:00, Groundwork <ask@halden.test> wrote:\n> The urea and potash exemptions are overdue.';
    expect(theNewWordsOnly(body)).toBe('Which of these is still unpaid?');
    const thread = theMailTheyRepliedTo(body);
    expect(thread).toContain('The urea and potash exemptions are overdue.');
    const docs = await byEmail(() => aService({ role: 'MEMBER', inIt: [] }).whatElseAskReads('o', null, 'u-musa'), thread) as any[];
    /* CHANGED 1 December 2026 (Halden round 3, group 5): where the asker stands is read first now, so the mail is found by its name, not its place. */
    expect(docs.find((d: any) => d.fileName === 'THE EMAIL THEY ARE REPLYING TO')).toEqual({ fileName: 'THE EMAIL THEY ARE REPLYING TO', content: thread });
  });
  it('the report is laid out as it was served, and nothing else is read', () => {
    const words = theReportInWords(served);
    expect(words).toContain('Musa Garba says Halden Fertilizer should pay it.');
    expect(words).toContain('Settled: The Kano letter was answered.');
  });
});

describe('on WhatsApp, a slow answer is preceded by one line', () => {
  afterEach(() => jest.useRealTimers());
  const aSlowAssistant = () => {
    const svc = Object.create(AssistantService.prototype) as any;
    let finish!: (r: any) => void;
    svc.respond = jest.fn(() => new Promise((r) => { finish = r; }));
    return { svc, finish: (body: string) => finish(rules('answer_from_documents', text(body))) };
  };
  it('after ten seconds she reads "Looking through the record now.", then the answer, in that order', async () => {
    jest.useFakeTimers();
    const { svc, finish } = aSlowAssistant();
    const sent: string[] = [];
    const replied = svc.respondOnWhatsApp('o', 'p', 'What is costing the Group money?', async (line: string) => { sent.push(line); });
    jest.advanceTimersByTime(10_000);
    finish('Halden Fertilizer paying late is what is costing the Group money.');
    sent.push(asATextMessage(await replied));
    console.log(`ON WHATSAPP SHE READS\n${sent.join('\n')}`);
    expect(sent).toEqual([LOOKING_THROUGH_THE_RECORD, 'Halden Fertilizer paying late is what is costing the Group money.']);
  });
  it('a quick answer comes alone', async () => {
    jest.useFakeTimers();
    const { svc, finish } = aSlowAssistant();
    const sent: string[] = [];
    const replied = svc.respondOnWhatsApp('o', 'p', 'What is due?', async (line: string) => { sent.push(line); });
    jest.advanceTimersByTime(3_000);
    finish('Nothing is due this week.');
    sent.push(asATextMessage(await replied));
    jest.advanceTimersByTime(20_000);
    expect(sent).toEqual(['Nothing is due this week.']);
  });
});

describe('what needs a decision is read by the model, from the register and the record', () => {
  /*
   * CHANGED 1 December 2026 (Halden round 3, group 5): the what_needs_my_decision lane is gone. "What decisions am I not making quickly enough?"
   * is a question on Ask's one road, and the register is one of the blocks it always reads for the person it belongs to (whereYouStand), whole,
   * with no counted sentence of its own.
   */
  it('the register goes to the answer whole, as one block Ask always reads, and no counted sentence is said', async () => {
    const svc = Object.create(AssistantService.prototype) as any;
    svc.prisma = {};
    svc.logger = { log: jest.fn(), warn: jest.fn() };
    svc.waitingForYouToDecide = jest.fn(async () => []);
    const blocks = await svc.whereYouStand('o', 'grace-key', 'u-grace', 'What decisions am I not making quickly enough?');
    const register = blocks.find((b: any) => b.fileName === 'WHAT IS OUTSTANDING AND WAITING FOR A DECISION');
    console.log(`THE MODEL IS GIVEN\n${register?.content}`);
    expect(register?.content).toBe(theRegisterInFull({ rows: [], toAsk: [] } as any, { forName: null, now: new Date() }));
    expect(JSON.stringify(blocks)).not.toMatch(/Nothing needs your decision right now/);
    expect(svc.fromTheRegister).toBeUndefined();
  });
  it('the register is given as every matter with its status and each decision with its options', () => {
    const row: any = { key: 'k', item: 'Approve the potash late fee', workstream: null, owner: 'you', actionNeeded: '', status: 'awaiting decision', whenSaid: null, dueOn: null, dueInferred: false, dependency: null, decision: { question: 'Do you approve the late fee?', options: ['Approve it', 'Refuse it'] }, sources: [], lastVerifiedAt: NOW, carryForward: false, settledBy: null, questionForTheOwner: null };
    const said = theRegisterInFull({ rows: [row], toAsk: [] }, { forName: null, now: NOW });
    expect(said).toBe('- Approve the potash late fee. You have it, and it is waiting for your decision. Its status is awaiting decision. The decision asked is "Do you approve the late fee?", and the options are Approve it, Refuse it.');
  });
});
