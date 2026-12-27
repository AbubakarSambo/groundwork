import { writeTheRisks, theRiskKeptOn, THE_RISK_WRITER_PROMPT, THE_TEAM_SENTENCE_PROMPT } from './the-risk-writer';
import { theDirectMorningFor } from '../engagement/the-direct-morning';
import { aModelWhoseCheckFindsNothing } from '../account/the-writers-check.stand-in';

/**
 * A PATTERN THAT HOLDS WORK UP IS ONE RISK, AND THE LEAD'S MORNING SAYS IT (channels month, run 12, R12-18).
 *
 * Juma found the Mtwapa estate gate locked in Bamburi on 13 January, then in Mtwapa on 20 and 28 January, and said in his check-in on
 * 8 February "Gate problem same, estate office not answering." Each time his routes waited. Amani's morning never said it: the risk writer
 * read each item alone, never the pattern kept across the items, nor what Juma sent while no check-in was running. It reads both now. The
 * model writes it as one risk on the item it holds up, kept in the one store, and a fourth time rewrites that risk; it never adds a second.
 * The morning's "Needs you today" reads the store as it reads every risk, unchanged.
 */
const ORG = 'org-tumaini';
const AMANI = { id: 'u-amani', firstName: 'Amani', lastName: 'Otieno', email: 'amani@tumaini.test', deletedAt: null, isActive: true };
const PEOPLE = [
  { id: 'p-amani', userId: AMANI.id, nameGiven: null, leftAt: null, managingOnly: true, partyType: 'INITIATOR', createdAt: new Date('2027-01-11T06:00:00Z'), user: { firstName: 'Amani' } },
  { id: 'p-juma', userId: 'u-juma', nameGiven: 'Juma Karisa', leftAt: null, managingOnly: false, partyType: 'RESPONDENT', createdAt: new Date('2027-02-01T06:00:00Z'), user: { firstName: 'Juma' } },
];
const GATE = { title: 'The estate office keeps the gate locked on reading days.', says: 'Juma found it locked in Bamburi and then in Mtwapa, and each time his routes waited.', tag: 'One sender', items: ['i-mtwapa', 'i-kisauni'] };
const ITEMS = [
  { id: 'i-mtwapa', kind: 'office item', name: 'Mtwapa meter routes', stage: 'Done', dueAt: null, ownerParticipantId: 'p-juma', sourceEntryId: 'l-juma', fields: { _patterns: [GATE] } },
  { id: 'i-kisauni', kind: 'office item', name: 'Kisauni meter routes', stage: 'In progress', dueAt: null, ownerParticipantId: 'p-juma', sourceEntryId: 'l-juma', fields: { _patterns: [GATE] } },
];
const LINES = [{ id: 'l-juma', participantId: 'p-juma', text: 'Last week Mtwapa 6 routes done. This week Kisauni. Gate problem same, estate office not answering.', type: 'PROGRESS', aboutParticipantId: null, standing: null, disputedAt: null, createdAt: new Date('2027-02-08T10:00:00Z'), checkIn: null }];
const SENT = [
  { toAddress: 'whatsapp', subject: null, body: 'The gate at Mtwapa estate was locked again today. That is the third time this month.', attachments: [], receivedAt: new Date('2027-01-28T12:20:00Z'), groundId: null },
  { toAddress: 'whatsapp', subject: null, body: 'Started Mtwapa today. Estate gate was locked again like in Bamburi. Lost 2 hours waiting.', attachments: [], receivedAt: new Date('2027-01-20T06:40:00Z'), groundId: null },
  { toAddress: 'whatsapp', subject: null, body: 'Bamburi routes stuck, the estate gate is locked and nobody has the keys.', attachments: [], receivedAt: new Date('2027-01-13T07:00:00Z'), groundId: null },
];

function theMondayCheckIn() {
  const items = ITEMS.map((i) => structuredClone(i)).map((i) => ({ ...i, groundId: 'g-monday' }));
  const ground = { id: 'g-monday', label: 'Monday check-in', organizationId: ORG, initiatorId: AMANI.id, brief: 'What you did last week and where you need help.', whatACompleteAnswerHolds: null, whoSeesTargets: 'EVERYONE', scenario: 'ACCOUNTABILITY_LOOP', peersVisibleToEachOther: true, kindOfWork: null, cadence: 'WEEKLY', cadenceDays: null, overWhatsApp: true, timelineDays: null, workStages: null, status: 'ACTIVE', participants: PEOPLE };
  const tables: Record<string, any> = {
    ground: { findUnique: async () => ground, findMany: async () => [ground] },
    workItem: {
      findMany: async ({ where }: any = {}) => items.filter((i) => !where?.groundId || i.groundId === where.groundId),
      findUnique: async ({ where }: any) => items.find((i) => i.id === where.id) ?? null,
      update: async ({ where, data }: any) => { Object.assign(items.find((i) => i.id === where.id)!, data); return {}; },
    },
    recordEntry: { findMany: async ({ where }: any = {}) => (where?.id?.in ? LINES.filter((l) => where.id.in.includes(l.id)) : [...LINES]) },
    groundParticipant: { findMany: async ({ where }: any = {}) => PEOPLE.filter((p) => !where?.userId || typeof where.userId !== 'string' || p.userId === where.userId) },
    person: { findFirst: async ({ where }: any) => (where.linkedUserId === 'u-juma' || where.id === 'per-juma' ? { id: 'per-juma', email: null, phone: '+254711200003' } : null), findMany: async () => [] },
    inboundForward: { findMany: async ({ where }: any) => (JSON.stringify(where).includes('per-juma') ? SENT : []) },
    /* Amani is Tumaini's admin, so what Juma sent with no check-in running was passed to him (whoWasPassedIt, D-033). */
    user: { findUnique: async () => AMANI, findMany: async ({ where }: any = {}) => (where?.role === 'ADMIN' ? [AMANI] : []) },
    organization: { findUnique: async () => ({ name: 'Tumaini Water Services', timeZone: 'Africa/Nairobi' }), findMany: async () => [] },
  };
  const prisma: any = new Proxy(tables, {
    get: (t, model: string) => t[model] ?? new Proxy({}, { get: (_x, method: string) => async () => (/^findMany|groupBy/.test(method) ? [] : /count/.test(method) ? 0 : null) }),
  });
  return { prisma, items };
}

/*
 * Changed 24 December 2026 (one-source plan, step 4, part 1): the risk says Juma and the item as pointers to the account, and no day or
 * figure in its own words, so it says how often the gate was locked rather than each day (the days are in what Juma sent, which the
 * account does not hold yet: see the plan's step 4 notes).
 */
/* Changed again the same day: each sentence is its facts, said by Groundwork, then the writer's own words; a person or an item pointed at on
   its own starts the words. */
/* Changed 24 December 2026 (one-source plan, step 4, the correction of direction): the stand-in writes each sentence whole, in the record's
   words, as the real writer now does; what each reader reads is unchanged. */
const THREE = [
  { about: [{ fact: 'person', ref: 'p-juma' }], says: 'Juma found the estate gate locked three times this month, and each time his routes waited.' },
  { about: [{ fact: 'name', ref: 'i-kisauni' }], says: 'Kisauni meter routes will wait too unless the estate office leaves the gate open on reading days.' },
];
const FOUR = [
  { about: [{ fact: 'person', ref: 'p-juma' }], says: 'Juma found the estate gate locked a fourth time, and the estate office is not answering.' },
  { about: [{ fact: 'name', ref: 'i-kisauni' }], says: 'Kisauni meter routes will wait unless you reach the estate office.' },
];
const THREE_TIMES_READ = 'Juma found the estate gate locked three times this month, and each time his routes waited. Kisauni meter routes will wait too unless the estate office leaves the gate open on reading days.';

/** The stand-in model: it writes the gate as one risk only where it is handed the pattern and what Juma sent outside the check-in. */
function aModel(says: typeof THREE, seen: string[] = []): any {
  return {
    extract: async (system: string, messages: any[]) => {
      const content = String(messages[0].content);
      if (system === THE_TEAM_SENTENCE_PROMPT) return { risks: [] };
      expect(system).toBe(THE_RISK_WRITER_PROMPT);
      seen.push(content);
      const handed = content.includes('WHAT KEEPS HAPPENING ACROSS THE ITEMS') && content.includes('Estate gate was locked again like in Bamburi');
      return { risks: handed ? [{ item: 'i-kisauni', latest_useful_date: '2027-02-15', says_to_the_lead: says, rests_on: 'record', who_acts: 'lead', day_moved_by: says === FOUR ? 'the gate was locked a fourth time' : '' }] : [] };
    },
  };
}

const NOW = new Date('2027-02-08T12:00:00Z');

describe('a pattern that holds work up is one risk (R12-18)', () => {
  it('the writer is handed the pattern kept across the items and what Juma sent while no check-in was running, with their days', async () => {
    const { prisma } = theMondayCheckIn();
    const seen: string[] = [];
    await writeTheRisks({ prisma, anthropic: aModelWhoseCheckFindsNothing(aModel(THREE, seen)), history: async () => null }, 'g-monday', NOW);
    expect(seen[0]).toContain(`- ${GATE.title} ${GATE.says} The items that show it: [i-mtwapa] Mtwapa meter routes, [i-kisauni] Kisauni meter routes.`);
    expect(seen[0]).toContain('From [p-juma] Juma');
    expect(seen[0]).toMatch(/On Wednesday 13 January[^\n]*Bamburi routes stuck/);
    expect(seen[0]).toContain('That is the third time this month.');
    expect(THE_RISK_WRITER_PROMPT).toContain('Something that keeps happening and keeps holding work up is a risk too');
  });

  it('becomes one risk naming the three days, and a fourth time rewrites that risk rather than adding one', async () => {
    const { prisma, items } = theMondayCheckIn();
    await writeTheRisks({ prisma, anthropic: aModelWhoseCheckFindsNothing(aModel(THREE)), history: async () => null }, 'g-monday', NOW);
    const kept = items.filter((i) => theRiskKeptOn(i.fields));
    expect(kept.map((i) => i.id)).toEqual(['i-kisauni']);
    expect(theRiskKeptOn(kept[0].fields)!.says.toTheLead).toEqual(THREE);
    await writeTheRisks({ prisma, anthropic: aModelWhoseCheckFindsNothing(aModel(FOUR)), history: async () => null }, 'g-monday', new Date('2027-02-09T12:00:00Z'));
    expect(items.filter((i) => theRiskKeptOn(i.fields)).map((i) => i.id)).toEqual(['i-kisauni']);
    expect(theRiskKeptOn(items.find((i) => i.id === 'i-kisauni')!.fields)!.says.toTheLead).toEqual(FOUR);
  });

  it('Amani\'s morning says it under what needs him, as it says every risk', async () => {
    const { prisma } = theMondayCheckIn();
    await writeTheRisks({ prisma, anthropic: aModelWhoseCheckFindsNothing(aModel(THREE)), history: async () => null }, 'g-monday', NOW);
    const m = (await theDirectMorningFor(prisma, { groundId: 'g-monday', leadUserId: AMANI.id, board: {}, now: NOW }))!;
    const needs = m.parts.find((p) => p.key === 'needsYou')!.lines.map((l) => l.text);
    console.log(`AMANI'S MORNING, WHAT NEEDS HIM\n${needs.join('\n')}`);
    expect(needs.some((l) => l.includes(THREE_TIMES_READ))).toBe(true);
  });
});
