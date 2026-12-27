import { writeTheRisks, theRiskKeptOn, whatTheRiskWriterReads, THE_RISK_WRITER_PROMPT, THE_TEAM_SENTENCE_PROMPT } from './the-risk-writer';
import { theDirectMorningFor } from '../engagement/the-direct-morning';
import { whereTheyStand, whatToCoachThemTowards, aPlanToHelpWith } from './what-the-lead-reads-about-each-person';
import { theRecordInWords } from './the-persons-record-in-words';
import { theCoachingWorded, whatTheCoachingIsWrittenFrom, THE_COACHING_PROMPT } from './the-coaching-in-our-own-words';
import { whatGroundworkManagesHere } from '../conversation/groundwork-manages-the-check-in';
import { aModelWhoseCheckFindsNothing } from '../account/the-writers-check.stand-in';

/**
 * THE COACHING IS WRITTEN ONCE, FROM THE PATTERN AND THE RECORD, AND EVERYBODY READS THAT LINE (channels month, run 12, R12-19).
 *
 * Joseph answered "All good on our side. Progress is fine." on 18 January and "Fine." on 8 February. The record chose a fixed phrase
 * for him ("Name the item, what changed and the day, every time.") and Amani's plan suggestion said "checking in on time" of somebody who
 * was on time every week. Now the model writes the coaching once from his record and his words, it is kept on that coaching, and the lead's
 * board, the risk writer (so Amani's morning) and Joseph's own check-in read that one stored line. Joseph reads only the sentence for him,
 * never what Amani is told. Test data only; the model is a stand-in.
 */
const aCheckIn = (n: number, on: string, specific = false) => ({ checkInId: `c${n}`, sessionNumber: n, on, done: true, onTime: true, specific });
const SUMMARY = { claims: 0, proven: 0, takenBack: 0, onlySaid: 0, promisesDue: 0, keptOnTime: 0, keptLate: 0, notDone: 0, late: 0, changed: 0, putRight: 0, dealsThatCanBuy: 0, dealsThatCannotBuyNow: 0, blockersRaised: 0 };
const RECORD = {
  claims: [], promises: [], changes: [], focus: [], blockers: [],
  checkIns: [aCheckIn(1, 'Monday 18 January'), aCheckIn(2, 'Monday 25 January'), aCheckIn(3, 'Monday 1 February'), aCheckIn(4, 'Monday 8 February')],
  summary: { ...SUMMARY, checkInsDue: 4, checkInsDone: 4, checkInsOnTime: 4, checkInsSpecific: 0 },
};
const WORDED = {
  happened: 'Joseph\'s answers on 18 January and 8 February were "All good on our side. Progress is fine." and "Fine.", with no route or day in them.',
  towards: 'Coach Joseph towards giving one figure and one day in each answer, such as how many routes are done and when the rest will be.',
  step: 'Next Monday, ask Joseph for the one route that is still left and the day it will be done.',
  forThem: 'When you tell me how the routes are going, give me the number done and the day the rest will be finished.',
  afterSession: 4,
};
const COACHING = { about: 'check-ins', said: 'Name the item, what changed and the day, every time.', afterSession: 4, givenOn: 'Monday 8 February', givenAt: '2027-02-08T18:00:00Z', before: { good: 0, of: 4 }, since: null, outcome: null, done: false, worded: WORDED };
const JOSEPH = { groundId: 'g-monday', participantId: 'p-joseph', record: RECORD, coaching: [COACHING], lastSession: 4, builtAt: new Date('2027-02-08T18:00:00Z') };
const FIXED_ONLY = { ...JOSEPH, coaching: [{ ...COACHING, worded: undefined }] };

describe('the coaching, written by the model from the record', () => {
  it('is written from his own words and days, and only what the record says fell short', async () => {
    let given = '';
    const engine = { extract: async (system: string, messages: any[]) => { expect(system).toBe(THE_COACHING_PROMPT); given = messages[0].content; return WORDED; } };
    const worded = await theCoachingWorded(engine as any, {
      first: 'Joseph', label: 'Monday check-in', about: 'check-ins', record: RECORD as any, afterSession: 4,
      theirWords: [{ content: 'All good on our side. Progress is fine.', checkInId: 'c1' }, { content: 'Fine.', checkInId: 'c4' }],
      theirWork: ['Meter routes, at In progress'],
    });
    expect(worded).toEqual(WORDED);
    expect(given).toContain('- Monday 18 January: done on the day it opened, without saying what was done with a figure or a day. Their words: "All good on our side. Progress is fine."');
    expect(given).toContain('- Meter routes, at In progress');
    expect(THE_COACHING_PROMPT).toContain('if every check-in was on time, never mention being on time');
    expect(THE_COACHING_PROMPT).toContain('Never what the lead thinks of them');
  });

  it('with no engine, or nothing whole back, nothing is written and the fixed line stands', async () => {
    expect(await theCoachingWorded(null, { first: 'Joseph', label: 'x', about: 'check-ins', record: RECORD as any, afterSession: 4, theirWords: [], theirWork: [] })).toBeNull();
    expect(await theCoachingWorded({ extract: async () => ({ happened: 'x' }) } as any, { first: 'Joseph', label: 'x', about: 'check-ins', record: RECORD as any, afterSession: 4, theirWords: [], theirWork: [] })).toBeNull();
    expect(whatTheCoachingIsWrittenFrom({ first: 'Joseph', label: 'x', about: 'check-ins', record: RECORD as any, theirWords: [], theirWork: [] })).toContain('None recorded.');
  });
});

describe('Amani\'s board reads the stored line', () => {
  it('what happened, what to coach Joseph towards and the step, and the plan she is offered is the same sentence', () => {
    const stand = whereTheyStand(JOSEPH as any, 'Joseph', 'Monday check-in')!;
    console.log(`AMANI'S BOARD, JOSEPH\n${[stand.says, ...stand.evidence].join('\n')}`);
    expect([stand.says, ...stand.evidence]).toEqual([WORDED.happened, WORDED.towards, WORDED.step]);
    expect(aPlanToHelpWith('Joseph', 'check-ins', stand, RECORD.summary as any)).toBe(WORDED.towards);
    expect(whatToCoachThemTowards(JOSEPH as any, 'Joseph', 'Monday check-in')).toBe(`${WORDED.happened} ${WORDED.towards} ${WORDED.step}`);
  });

  it('never says "on time" of somebody who was on time, even with no model line', () => {
    const stand = whereTheyStand(FIXED_ONLY as any, 'Joseph', 'Monday check-in')!;
    expect(aPlanToHelpWith('Joseph', 'check-ins', stand, RECORD.summary as any)).toBe('Help Joseph with naming the item, what changed and the day.');
    expect(whatToCoachThemTowards(FIXED_ONLY as any, 'Joseph', 'Monday check-in')).not.toMatch(/on time and|checking in on time/);
  });

  it('Joseph\'s own record says what Groundwork told him, the sentence for him and never what Amani is told', () => {
    const mine = theRecordInWords(RECORD as any, [COACHING] as any, { self: true, firstName: 'Joseph' }, 'Monday check-in');
    expect(mine.coaching[0].said).toContain(WORDED.forThem);
    expect(JSON.stringify(mine)).not.toContain('Coach Joseph');
    expect(JSON.stringify(mine)).not.toContain('Next Monday, ask Joseph');
  });
});

describe('Joseph\'s check-in coaches him in one sentence, from the same stored line', () => {
  it('the check-in is given the sentence for him, to say once where it fits or as it closes, and nothing for the lead', () => {
    const block = whatGroundworkManagesHere(RECORD as any, [COACHING] as any, { coach: true });
    expect(block).toContain(`The line is "${WORDED.forThem}"`);
    expect(block).toContain('or, where nothing fitted, in your closing message as the check-in ends');
    expect(block).not.toContain(WORDED.towards);
    expect(block).not.toContain(WORDED.step);
  });
});

/* ------------------------------------------------------------------------------------------------ the risk store, and the morning */

const ORG = 'org-tumaini';
const AMANI = { id: 'u-amani', firstName: 'Amani', lastName: 'Otieno', email: 'amani@tumaini.test', deletedAt: null, isActive: true };
const PEOPLE = [
  { id: 'p-amani', userId: AMANI.id, nameGiven: null, leftAt: null, managingOnly: true, partyType: 'INITIATOR', createdAt: new Date('2027-01-11T06:00:00Z'), user: { firstName: 'Amani' } },
  { id: 'p-joseph', userId: 'u-joseph', nameGiven: 'Joseph Kirui', leftAt: null, managingOnly: false, partyType: 'RESPONDENT', createdAt: new Date('2027-01-11T06:00:00Z'), user: { firstName: 'Joseph' } },
];
const ITEMS = [{ id: 'i-routes', kind: 'office item', name: 'Meter routes', stage: 'In progress', dueAt: null, ownerParticipantId: 'p-joseph', sourceEntryId: null, fields: {} }];

function theMondayCheckIn(judgements = true) {
  const items = ITEMS.map((i) => ({ ...structuredClone(i), groundId: 'g-monday' }));
  const ground = { id: 'g-monday', label: 'Monday check-in', organizationId: ORG, initiatorId: AMANI.id, brief: 'What you did last week and where you need help.', whatACompleteAnswerHolds: null, whoSeesTargets: 'EVERYONE', scenario: 'ACCOUNTABILITY_LOOP', peersVisibleToEachOther: true, kindOfWork: null, cadence: 'WEEKLY', cadenceDays: null, overWhatsApp: true, timelineDays: null, workStages: null, status: 'ACTIVE', participants: PEOPLE };
  const tables: Record<string, any> = {
    ground: { findUnique: async () => ground, findMany: async () => [ground] },
    workItem: {
      findMany: async ({ where }: any = {}) => items.filter((i) => !where?.groundId || i.groundId === where.groundId),
      findUnique: async ({ where }: any) => items.find((i) => i.id === where.id) ?? null,
      update: async ({ where, data }: any) => { Object.assign(items.find((i) => i.id === where.id)!, data); return {}; },
    },
    groundParticipant: { findMany: async () => PEOPLE },
    personRecord: { findUnique: async ({ where }: any) => (where.participantId === 'p-joseph' ? JOSEPH : null) },
    user: { findUnique: async () => AMANI, findMany: async () => [] },
    organization: { findUnique: async () => ({ name: 'Tumaini Water Services', timeZone: 'Africa/Nairobi', personJudgementsOn: judgements }), findMany: async () => [] },
  };
  const prisma: any = new Proxy(tables, {
    get: (t, model: string) => t[model] ?? new Proxy({}, { get: (_x, method: string) => async () => (/^findMany|groupBy/.test(method) ? [] : /count/.test(method) ? 0 : null) }),
  });
  return { prisma, items };
}

/* Changed 24 December 2026 (one-source plan, step 4, part 1): the risk says Joseph as a pointer to the account, and no day in its own words. */
/* Changed again the same day: each sentence is its facts and its own words, and a person named in the words is pointed at in its about. */
const THE_RISK = [
  { about: [{ fact: 'person', ref: 'p-joseph' }], says: 'keeps answering only that all is good, so you cannot see how many meter routes are left.' },
  { about: [{ fact: 'person', ref: 'p-joseph' }], says: 'Next Monday, ask Joseph for the one route that is still left and the day it will be done.' },
];
function aModel(seen: string[] = []): any {
  return {
    extract: async (system: string, messages: any[]) => {
      const content = String(messages[0].content);
      if (system === THE_TEAM_SENTENCE_PROMPT) { seen.push(`TEAM ${content}`); return { risks: [] }; }
      seen.push(content);
      const handed = content.includes('WHAT TO COACH EACH PERSON TOWARDS') && content.includes(WORDED.step);
      return { risks: handed ? [{ item: 'i-routes', latest_useful_date: '2027-02-15', says_to_the_lead: THE_RISK, rests_on: 'record', who_acts: 'lead' }] : [] };
    },
  };
}
const NOW = new Date('2027-02-09T06:00:00Z');

describe('the risk store reads the coaching for the lead, and Amani\'s morning says it', () => {
  it('the lead\'s reading holds the stored line; the team\'s never does', async () => {
    const { prisma } = theMondayCheckIn();
    const read = (await whatTheRiskWriterReads({ prisma, anthropic: null, history: async () => null }, 'g-monday', NOW))!;
    expect(read.content).toContain(`- [p-joseph] Joseph: ${WORDED.happened} ${WORDED.towards} ${WORDED.step}`);
    expect(read.forTheTeam).not.toContain('Coach Joseph');
    expect(read.forTheTeam).not.toContain(WORDED.step);
    expect(THE_RISK_WRITER_PROMPT).toContain('A person\'s answers that keep leaving out where their own work stands are a risk too');
  });

  it('where judgements of a person are off, the writer is not given it', async () => {
    const { prisma } = theMondayCheckIn(false);
    const read = (await whatTheRiskWriterReads({ prisma, anthropic: null, history: async () => null }, 'g-monday', NOW))!;
    expect(read.content).not.toContain('WHAT TO COACH EACH PERSON TOWARDS');
  });

  it('Amani\'s morning says it under what needs him, with the step', async () => {
    const { prisma, items } = theMondayCheckIn();
    await writeTheRisks({ prisma, anthropic: aModelWhoseCheckFindsNothing(aModel()), history: async () => null }, 'g-monday', NOW);
    expect(theRiskKeptOn(items[0].fields)!.says.toTheLead).toEqual(THE_RISK);
    const m = (await theDirectMorningFor(prisma, { groundId: 'g-monday', leadUserId: AMANI.id, board: {}, now: NOW }))!;
    const needs = m.parts.find((p) => p.key === 'needsYou')!.lines.map((l) => l.text);
    console.log(`AMANI'S MORNING, WHAT NEEDS HIM\n${needs.join('\n')}`);
    expect(needs.some((l) => l.includes('Next Monday, ask Joseph for the one route that is still left'))).toBe(true);
  });
});

/* ------------------------------------------------------------------------------------------------ the rebuild writes it, once */

describe('the rebuild writes the coaching once, after the check-in it follows (the second night run, test data)', () => {
  it('each open coaching keeps the model\'s sentences, written once per check-in, and nothing is written with no engine', async () => {
    const { theRunRebuiltEachEvening } = require('./the-persons-record-bed');
    const { rebuildThePersonsRecords } = require('./the-persons-record-store');
    const { theCoachingIsWordedWith } = require('./the-coaching-in-our-own-words');
    const plain = await theRunRebuiltEachEvening('drop', rebuildThePersonsRecords);
    expect(plain.rows.flatMap((r: any) => r.coaching).some((c: any) => c.worded)).toBe(false);
    const asked: string[] = [];
    theCoachingIsWordedWith({ extract: async (_s: string, m: any[]) => { asked.push(m[0].content); return { ...WORDED, afterSession: undefined }; } });
    const table = await theRunRebuiltEachEvening('drop', rebuildThePersonsRecords);
    const open = table.rows.flatMap((r: any) => r.coaching).filter((c: any) => !c.done);
    expect(open.length).toBeGreaterThan(0);
    for (const c of open) expect(c.worded).toMatchObject({ happened: WORDED.happened, forThem: WORDED.forThem, afterSession: expect.any(Number) });
    /* Once per check-in of theirs that finished with a coaching open: never on a rebuild that found no new check-in. */
    expect(asked.length).toBeLessThanOrEqual(table.rows.reduce((n: number, r: any) => n + (r.lastSession ?? 0), 0));
    expect(asked[0]).toMatch(/^THE PERSON: \w+, in the check-in "/);
  });
});
