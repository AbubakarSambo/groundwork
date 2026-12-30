import { theRecordTheyMayRead, ANSWER_FROM_THE_DOCUMENTS_PROMPT } from './a-question-is-answered-from-the-documents';
import { whereTheyStand, whatToCoachThemTowards } from '../board/what-the-lead-reads-about-each-person';

/**
 * WHAT TO COACH JOSEPH TOWARDS, AND ONE SMALL STEP, REACHES AMANI'S CHAT (channels month, run 12, R12-19; decisions 55, 57 and 67).
 * Joseph answered the Monday check-in "All good on our side. Progress is fine." and "Fine." week after week. Amani's weekly summary and Ask
 * named him as vague and never said what to coach him towards or one small step: that coaching lived on the lead's board alone. Ask now reads
 * the board's own reading of his record (whatToCoachThemTowards over whereTheyStand) for the check-in Amani runs, so her "Give me this week's
 * summary" and "how do I get Joseph to give me real answers?" are answered with it. Joseph, a participant, never reads it about himself or
 * anybody, and Faith, a colleague, never reads it about Joseph. Test data only; no model is called.
 */
const NOW = new Date('2027-02-09T09:00:00+03:00');
const people = [
  { id: 'p-amani', groundId: 'g', userId: 'u-amani', email: 'amani@tumaini.test', nameGiven: null },
  { id: 'p-joseph', groundId: 'g', userId: 'u-joseph', email: 'joseph@tumaini.test', nameGiven: null },
  { id: 'p-faith', groundId: 'g', userId: 'u-faith', email: 'faith@tumaini.test', nameGiven: null },
];
const users = [
  { id: 'u-amani', firstName: 'Amani', lastName: 'Odhiambo' },
  { id: 'u-joseph', firstName: 'Joseph', lastName: 'Kirui' },
  { id: 'u-faith', firstName: 'Faith', lastName: 'Mwende' },
];

/* Joseph's four Monday check-ins: each one answered on the day, and none of them naming the item, what changed and the day. */
const aCheckIn = (n: number, on: string, specific = false) => ({ checkInId: `c${n}`, sessionNumber: n, on, done: true, onTime: true, specific });
const SUMMARY = { claims: 0, proven: 0, takenBack: 0, onlySaid: 0, promisesDue: 0, keptOnTime: 0, keptLate: 0, notDone: 0, late: 0, changed: 0, putRight: 0, dealsThatCanBuy: 0, dealsThatCannotBuyNow: 0, blockersRaised: 0 };
const josephsRecord = {
  groundId: 'g', participantId: 'p-joseph', lastSession: 4, builtAt: new Date('2027-02-08T18:00:00Z'), coaching: [],
  record: {
    claims: [], promises: [], changes: [], focus: [], blockers: [],
    checkIns: [aCheckIn(1, 'Monday 18 January'), aCheckIn(2, 'Monday 25 January'), aCheckIn(3, 'Monday 1 February'), aCheckIn(4, 'Monday 8 February')],
    summary: { ...SUMMARY, checkInsDue: 4, checkInsDone: 4, checkInsOnTime: 4, checkInsSpecific: 0 },
  },
};
const faithsRecord = {
  ...josephsRecord, participantId: 'p-faith',
  record: { ...josephsRecord.record, checkIns: [1, 2, 3, 4].map((n) => aCheckIn(n, 'Monday', true)), summary: { ...josephsRecord.record.summary, checkInsSpecific: 4 } },
};

function aPrisma(): any {
  return {
    organization: { findUnique: jest.fn(async () => ({ personJudgementsOn: true })) },
    ground: { findMany: jest.fn(async () => [{ id: 'g', label: 'Monday check-in', initiatorId: 'u-amani' }]) },
    groundParticipant: { findMany: jest.fn(async ({ where }: any) => people.filter((p) => !where.userId || p.userId === where.userId).map((p) => ({ ...p }))) },
    user: { findMany: jest.fn(async ({ where }: any) => users.filter((u) => where.id.in.includes(u.id))) },
    personRecord: { findUnique: jest.fn(async ({ where }: any) => ({ 'p-joseph': josephsRecord, 'p-faith': faithsRecord } as any)[where.participantId] ?? null) },
    checkIn: { findMany: jest.fn(async () => []) },
    workItem: { findMany: jest.fn(async () => []) },
    itemEvidence: { findMany: jest.fn(async () => []) },
    groundDocument: { findMany: jest.fn(async () => []) },
  };
}
const theCoaching = (docs: { fileName: string; content: string; standing?: string }[]) => docs.find((d) => d.fileName === 'the patterns across your check-ins');
const WHAT_AMANI_READS_ABOUT_JOSEPH = 'Joseph did four of four check-ins, all on time. None of them named the item, what changed and the day. Coach Joseph towards naming the item, what changed and the day. One small step Joseph could take is this. Name the item, what changed and the day, every time.';

describe('what to coach Joseph towards, in Amani\'s chat', () => {
  it('with no model line, is the board\'s own reading of his record, never "on time" of somebody on time', () => {
    const line = whatToCoachThemTowards(josephsRecord as any, 'Joseph', 'Monday check-in', false);
    console.log(`WHAT AMANI READS ABOUT JOSEPH, AS ASK READS IT\n${line}`);
    expect(whereTheyStand(josephsRecord as any, 'Joseph', 'Monday check-in')?.about).toBe('check-ins');
    expect(line).toContain('Coach Joseph towards naming the item, what changed and the day.');
    expect(line).toContain('One small step Joseph could take is this. Name the item, what changed and the day, every time.');
    expect(line).not.toMatch(/\b(?:vague|at risk|PIP|exit|score|lazy|poor)\b/i);
  });

  it('nothing to coach is said of Faith, whose check-ins named the item, what changed and the day', () => {
    expect(whatToCoachThemTowards(faithsRecord as any, 'Faith', 'Monday check-in', false)).toBeNull();
  });

  for (const question of ['Give me this week\'s summary', 'how do I get Joseph to give me real answers?']) {
    it(`Amani asking "${question}" reads it, with every question`, async () => {
      const block = theCoaching(await theRecordTheyMayRead(aPrisma(), { organizationId: 'o', userId: 'u-amani', question }, NOW));
      expect(block?.content).toContain(`- What to coach Joseph Kirui towards: ${WHAT_AMANI_READS_ABOUT_JOSEPH} In Monday check-in.`);
      expect(block?.standing).toContain('One small step Joseph could take is this.');
      expect(block?.content).not.toContain('What to coach Faith');
    });
  }

  it('where the model wrote the coaching from his record, Ask reads that stored line, the same one Amani\'s board shows', async () => {
    const worded = { happened: 'Joseph\'s answers on 18 January and 8 February were "All good on our side. Progress is fine." and "Fine.", with no route or day in them.', towards: 'Coach Joseph towards giving one figure and one day in each answer.', step: 'Next Monday, ask Joseph for the one route that is still left and the day it will be done.', forThem: 'Give me the number of routes done and the day the rest will be finished.', afterSession: 4 };
    const coaching = [{ about: 'check-ins', said: 'Name the item, what changed and the day, every time.', afterSession: 4, givenOn: 'Monday 8 February', givenAt: '2027-02-08T18:00:00Z', before: { good: 0, of: 4 }, since: null, outcome: null, done: false, worded }];
    const prisma = aPrisma();
    prisma.personRecord.findUnique = jest.fn(async ({ where }: any) => (where.participantId === 'p-joseph' ? { ...josephsRecord, coaching } : null));
    const block = theCoaching(await theRecordTheyMayRead(prisma, { organizationId: 'o', userId: 'u-amani', question: 'how do I get Joseph to give me real answers?' }, NOW));
    expect(block?.content).toContain(`- What to coach Joseph Kirui towards: ${worded.happened} ${worded.towards} ${worded.step} In Monday check-in.`);
    expect(block?.content).not.toContain(worded.forThem);
  });

  it('Joseph, a participant, never reads it, and Faith never reads it about Joseph', async () => {
    for (const userId of ['u-joseph', 'u-faith']) {
      const docs = await theRecordTheyMayRead(aPrisma(), { organizationId: 'o', userId, question: 'Give me this week\'s summary' }, NOW);
      expect(docs.map((d) => `${d.content}\n${(d as any).standing ?? ''}`).join('\n')).not.toMatch(/Coach Joseph|small step|What to coach/);
    }
  });

  it('where the organisation turned judgements of a person off, Amani does not read it either', async () => {
    const prisma = aPrisma();
    prisma.organization.findUnique = jest.fn(async () => ({ personJudgementsOn: false }));
    const docs = await theRecordTheyMayRead(prisma, { organizationId: 'o', userId: 'u-amani', question: 'Give me this week\'s summary' }, NOW);
    expect(docs.map((d) => d.content).join('\n')).not.toContain('What to coach');
  });

  it('the answer is told to give it for a summary and for how to get somebody to do better, as something to work on, never a verdict', () => {
    /* CHANGED (channels month, run 14, R14-9): "how do I get Joseph to give me real answers?" has its own rule now, which names the pattern
       with each instance and gives the how-to (what to say, what to agree, what Groundwork does), not only the coaching line. */
    expect(ANSWER_FROM_THE_DOCUMENTS_PROMPT).toMatch(/When they ask for a summary or how a time went, and one of these bears on it, give it as a point of its own/);
    expect(ANSWER_FROM_THE_DOCUMENTS_PROMPT).toMatch(/WHEN THEY ASK HOW TO HELP, GET OR COACH SOMEBODY THEY LEAD \(such as "How do I get Joseph to give me real answers\?"\)/);
    expect(ANSWER_FROM_THE_DOCUMENTS_PROMPT).toMatch(/never as a verdict or a score on the person/);
  });
});
