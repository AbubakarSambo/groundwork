import { anEmailAsRead } from '../engagement/an-email-as-it-is-read-for-specs';
import { writeTheRisks, afterTheRecordChanged, whatTheRiskWriterReads, theRisksAsThisReaderReadsThem, theRiskKeptOn, THE_RISK_WRITER_PROMPT, THE_TEAM_SENTENCE_PROMPT } from './the-risk-writer';
import { theRisks } from './the-switchboards-own-sections';
import { everythingOutstandingFor } from '../engagement/the-leads-daily-nudge';
import { theDirectMorningFor } from '../engagement/the-direct-morning';
import { RoundDigestService } from '../email/round-digest.service';
import { EmailService } from '../email/email.service';
import { whoIsWaitedOn, theWaitingWords } from '../engagement/waiting-on-the-people-you-invited';
import { theDifferencesInADocument } from '../alignment/the-reconciliation-runs';
import { sendTheLeadsWeeklyLetters } from '../email/the-leads-weekly-letter';
import { theDayZone } from '../../common/the-organisations-own-day';
import * as theOrganisationsOwnDay from '../../common/the-organisations-own-day';
import { ABOUT_ONE_RECORD, theDifferencesThatStand } from '../reports/a-difference-is-two-people-disagreeing';
import { theWholeCheckIn } from '../reports/the-whole-check-in-is-read';
import * as theOneCount from '../reports/how-many-have-answered';
import { digestBody } from '../email/nothing-lands-at-3am';
import { A_DAY_IN_A_SENTENCE } from '../conversation/plain-words';
import { SYNTHESIS_RULES } from '../reports/reports.service';
import { SAY_EACH_FACT_AS_THE_RECORD_DOES } from '../account/the-facts-said';
import { aModelWhoseCheckFindsNothing } from '../account/the-writers-check.stand-in';

/**
 * MSINGI ROUND 8, GROUP E: THE RISK TEXT CARRIES NO RAW FIELDS, AND EVERY MESSAGE READS THE RISKS AS THEY STAND WHEN IT IS READ.
 *
 * Round 7 (tests/second-org/evidence/round-7/findings.md) found, on Baraka's Today, board, morning and emails:
 * - R7-9: "due tomorrow, 2026-11-07", "still at Logged", "It would cost 2,300,000" for the cold room's stock, and "Unless you step in today,
 *   13 November 2026" under "Last updated on Thursday 12 November".
 * - R7-7 and R6-6: Kito's "check-in 2 is complete", written at 3:30 and held until 7:00, said "by Monday 23 November" while Baraka's morning
 *   that day said the cold room needed acting on that day.
 * - R5-6: the Eldoret line on the Ledgerline invoice, KES 111,360, on the board's risks and nowhere else.
 * - R5-10: the Sokoware renewal (KES 1,180,000, notice by 20 November) never joined to Tobi's move of the Mombasa cutover to 4 December.
 * - R6-4: "Fatuma Bello has not started" on 4 November, two days before her first check-in opened.
 * - r5-g1: Fatuma's week 2 email carried her sheet and a photo; the reply read the photo's check only, and the forklift line was never said.
 * - R7-a: the weekly letter was dated in Lagos for a Nairobi team.
 *
 * The model is a stand-in that reads only what the writer hands it. What is checked is what each person reads.
 */

const ORG = 'org-msingi';
const BARAKA = { id: 'u-baraka', firstName: 'Baraka', lastName: 'Mutua', email: 'baraka@msingi.test', deletedAt: null, isActive: true };
const PEOPLE = [
  { id: 'p-baraka', userId: BARAKA.id, nameGiven: null, leftAt: null, managingOnly: true, partyType: 'INITIATOR', createdAt: new Date('2026-11-01T06:00:00Z'), user: { firstName: 'Baraka' } },
  { id: 'p-kito', userId: 'u-kito', nameGiven: 'Kito Dube', leftAt: null, managingOnly: false, partyType: 'RESPONDENT', createdAt: new Date('2026-11-01T06:03:00Z'), user: { firstName: 'Kito' } },
  { id: 'p-tobi', userId: 'u-tobi', nameGiven: 'Tobi Adeyemi', leftAt: null, managingOnly: false, partyType: 'RESPONDENT', createdAt: new Date('2026-11-01T06:03:00Z'), user: { firstName: 'Tobi' } },
];
const COLD = { id: 'i-cold', kind: 'office item', name: 'Cold room', stage: 'Logged', dueAt: null, ownerParticipantId: 'p-kito', sourceEntryId: 'l-kito', fields: { 'Amount at stake': 'About 2.3m' } };
const MOMBASA = { id: 'i-mombasa', kind: 'office item', name: 'Mombasa cutover', stage: 'Waiting on someone else', dueAt: new Date('2026-12-04T00:00:00Z'), ownerParticipantId: 'p-tobi', sourceEntryId: 'l-tobi', fields: { 'Business unit': 'Mombasa' } };
const LINES = [
  { id: 'l-kito', participantId: 'p-kito', text: 'Cold room 1 at Nakuru is running warm, 9 to 11 degrees, about 2.3m of dairy inside. County health inspection is on the 24th.', type: 'PROGRESS', aboutParticipantId: null, standing: null, disputedAt: null, createdAt: new Date('2026-11-11T06:21:00Z'), checkIn: { completedAt: new Date('2026-11-11T09:00:00Z') } },
  { id: 'l-tobi', participantId: 'p-tobi', text: 'Mombasa cutover moves to 4 Dec, the port is holding the scanners for a standards check. StockPro keeps running there until then.', type: 'PROGRESS', aboutParticipantId: null, standing: null, disputedAt: null, createdAt: new Date('2026-11-11T08:00:00Z'), checkIn: { completedAt: new Date('2026-11-11T09:00:00Z') } },
];
/* The Sokoware letter and the Ledgerline invoice, kept for Baraka on no item, as the round 7 database holds them. */
const SOKOWARE = { id: 'd-sokoware', groundId: 'g-stock', fileName: 'sokoware-renewal-notice.pdf', participantId: 'p-baraka', visibility: 'OWN', isConversation: false, createdAt: new Date('2026-11-02T07:00:00Z'), synthesis: null,
  content: 'Your StockPro licence for all four depots will renew automatically on 1 December 2026 for twelve months at KES 1,180,000 (VAT inclusive). It cannot be renewed for one depot or part of a year. If you do not want to renew, send written notice by 5.00 pm on Friday 20 November 2026.',
  holds: { called: 'renewal notice for the StockPro licence', dates: [{ what: 'written notice of non-renewal', when: 'by 5.00 pm on Friday 20 November 2026' }, { what: 'StockPro licence runs until', when: '30 November 2026' }] } };
const INVOICE = { id: 'd-invoice', groundId: 'g-stock', fileName: 'ledgerline-invoice-LL-2611.pdf', participantId: 'p-baraka', visibility: 'OWN', isConversation: false, createdAt: new Date('2026-11-10T08:15:00Z'), synthesis: null,
  content: 'Tax invoice LL-2611. Ledgerline annual depot licence, 5 at KES 96,000. Total due KES 846,800. Pay by 10 December 2026.', holds: { called: 'tax invoice from Ledgerline Systems for the depot roll-out', dates: [{ what: 'Payment of Invoice no. LL-2611', when: '10 December 2026' }] } };
const ELDORET = {
  id: 'diff-eldoret', groundId: 'g-stock', key: 'checked:d-invoice:billed:row 11:eldoret', cause: 'billed for what the record does not have', minorUnits: 11_136_000, currency: 'KES', periodTo: new Date('2026-11-10'), state: 'not explained yet', firstSeenAt: new Date('2026-11-10T08:16:00Z'),
  lines: [
    { ref: 'LL-2611', date: '2026-11-10', each: 9_600_000, role: 'billed', side: 'the document', what: 'Ledgerline annual depot licence, Dec 2026 to Nov 2027', where: 'row 11', sentBy: 'p-baraka', document: 'tax invoice from Ledgerline Systems for the depot roll-out', quantity: 5, documentId: 'd-invoice', minorUnits: 48_000_000, notOnRecord: { what: 'Eldoret', units: 1, theSet: 'depots', theRecordNames: ['Nairobi', 'Nakuru', 'Kisumu', 'Mombasa'] } },
    { ref: '', date: '2026-11-10', role: 'tax', side: 'the document', what: 'VAT 16%', where: 'row 14', sentBy: 'p-baraka', document: 'tax invoice from Ledgerline Systems for the depot roll-out', documentId: 'd-invoice', minorUnits: 1_536_000 },
    { ref: '', date: '2026-11-10', role: 'the stated total', side: 'the document', what: 'Total due', where: 'row 15', sentBy: 'p-baraka', document: 'tax invoice from Ledgerline Systems for the depot roll-out', documentId: 'd-invoice', minorUnits: 84_680_000 },
  ],
};

function theStockCheckIn(opts: { zone?: string } = {}) {
  const items = [structuredClone(COLD), structuredClone(MOMBASA)].map((i) => ({ ...i, groundId: 'g-stock', dueAt: i.dueAt ? new Date(i.dueAt) : null }));
  const differences = [structuredClone(ELDORET)];
  const ground = { id: 'g-stock', label: 'Depot move to Ledgerline', organizationId: ORG, initiatorId: BARAKA.id, brief: 'Move all four depots onto Ledgerline.', whatACompleteAnswerHolds: [{ asks: 'count sheets, reports and photos when they have them' }], whoSeesTargets: 'THEIR_OWN', scenario: 'ACCOUNTABILITY_LOOP', peersVisibleToEachOther: true, kindOfWork: null, cadence: 'WEEKLY', cadenceDays: null, overWhatsApp: false, timelineDays: null, workStages: null, status: 'ACTIVE', participants: PEOPLE };
  const tables: Record<string, any> = {
    ground: { findUnique: async () => ground, findMany: async () => [ground] },
    workItem: {
      findMany: async ({ where }: any = {}) => items.filter((i) => !where?.groundId || i.groundId === where.groundId),
      findUnique: async ({ where }: any) => items.find((i) => i.id === where.id) ?? null,
      update: async ({ where, data }: any) => { Object.assign(items.find((i) => i.id === where.id)!, data); return {}; },
    },
    recordEntry: { findMany: async ({ where }: any = {}) => (where?.id?.in ? LINES.filter((l) => where.id.in.includes(l.id)) : [...LINES].reverse()) },
    groundDocument: {
      findMany: async ({ where }: any = {}) => [SOKOWARE, INVOICE].filter((d) => (!where?.id?.in || where.id.in.includes(d.id))),
      findFirst: async ({ where }: any) => [SOKOWARE, INVOICE].find((d) => d.id === where.id) ?? null,
    },
    itemEvidence: { findMany: async () => [] },
    difference: { findMany: async () => differences },
    groundParticipant: { findMany: async ({ where }: any = {}) => PEOPLE.filter((p) => !where?.userId || typeof where.userId !== 'string' || p.userId === where.userId) },
    groundContextItem: { findMany: async () => [] },
    user: { findUnique: async () => BARAKA, findMany: async () => [] },
    organization: { findUnique: async () => ({ timeZone: opts.zone ?? 'Africa/Nairobi' }), findMany: async () => [] },
  };
  const prisma: any = new Proxy(tables, {
    get: (t, model: string) => t[model] ?? new Proxy({}, { get: (_x, method: string) => async () => (/^findMany|groupBy/.test(method) ? [] : /count/.test(method) ? 0 : null) }),
  });
  return { prisma, items, differences };
}

/**
 * The stand-in: it reads what it is handed, and writes in words, as the prompt tells it. Two calls: the lead's risks, then the team's
 * sentences. The team's stand-in is careless on purpose: it puts in its sentence whatever it is handed about the renewal, so the only
 * thing that keeps the letter from Tobi is that the team's reading never holds the letter.
 *
 * Changed 24 December 2026 (one-source plan, step 4, part 1): the writer hands the account as JSON and each sentence says the account's facts
 * as pointers (the item's name, its due day, its detail, the letter by its id), so the stand-in writes parts; its own words hold no figure or
 * day, and what each person reads is those facts filled in from the account. Changed again the same day: each sentence is its facts, said
 * by Groundwork, then the writer's own words, so the stand-in writes sentences and the words around each fact now follow it.
 */
const COLD_AT_STAKE = { fact: 'detail', ref: 'i-cold', label: 'Amount at stake' };
const THE_CUTOVER = [{ fact: 'due', ref: 'i-mombasa' }];
/* Changed 24 December 2026 (one-source plan, step 4, the correction of direction): the stand-in writes each sentence whole, in the record's
   words, as the real writer now does; what each reader reads is unchanged. */
function aModel(seen: string[] = [], seenByTheTeam: string[] = []): any {
  return {
    extract: async (system: string, messages: any[]) => {
      const content = String(messages[0].content);
      if (system === THE_TEAM_SENTENCE_PROMPT) {
        seenByTheTeam.push(content);
        const leaks = /renewal notice for the StockPro licence/.test(content) ? ' StockPro renews for a year unless Sokoware is sent notice.' : '';
        const risks: any[] = [];
        if (/- on \[i-cold\]/.test(content)) risks.push({ item: 'i-cold', says_to_the_team: [{ about: [COLD_AT_STAKE], says: `For Cold room, the amount at stake is About 2.3m. That much dairy is inside the Nakuru cold room, which is running warm, and nothing filed shows a repair before the county health inspection.${leaks}` }] });
        if (/- on \[i-mombasa\]/.test(content)) risks.push({ item: 'i-mombasa', says_to_the_team: [{ about: THE_CUTOVER, says: `Mombasa cutover is due on Friday 4 December. The port is still holding the scanners for a standards check.${leaks}` }] });
        return { risks };
      }
      expect(system).toBe(THE_RISK_WRITER_PROMPT);
      seen.push(content);
      const risks: any[] = [{
        item: 'i-cold', latest_useful_date: '2026-11-13', cost: { amount: 2_300_000, currency: '', per: 'once' },
        says_to_the_lead: [{ about: [COLD_AT_STAKE], says: 'For Cold room, the amount at stake is About 2.3m. That much dairy is inside the Nakuru cold room, which is running warm, and nothing filed shows a repair, so the dairy could spoil and the depot could fail the county health inspection.' }],
        rests_on: 'record', who_acts: 'lead',
      }];
      /* It joins the renewal letter to the cutover only where it is handed the letter. */
      if (/renewal notice for the StockPro licence/.test(content) && /"due":"Mombasa cutover is due on Friday 4 December"/.test(content)) {
        risks.push({
          item: 'i-mombasa', latest_useful_date: '2026-11-20',
          says_to_the_lead: [{ about: THE_CUTOVER, says: 'Mombasa cutover is due on Friday 4 December. That is past the end of the StockPro licence, so StockPro renews for all four depots for a year unless you send Sokoware written notice.' }],
          rests_on: 'record', who_acts: 'lead',
        });
      }
      return { risks };
    },
  };
}
/* What each sentence above reads, its facts filled in from the account. */
const COLD_TO_BARAKA = 'For Cold room, the amount at stake is About 2.3m. That much dairy is inside the Nakuru cold room, which is running warm, and nothing filed shows a repair, so the dairy could spoil and the depot could fail the county health inspection.';
const COLD_TO_KITO = 'For Cold room, the amount at stake is About 2.3m. That much dairy is inside the Nakuru cold room, which is running warm, and nothing filed shows a repair before the county health inspection.';
const theAccountGiven = (content: string) => JSON.parse(content.split('\n').find((l) => l.startsWith('{"items"'))!);

const NOW = new Date('2026-11-13T06:00:00Z');

describe('what the risk writer is handed on Friday 13 November', () => {
  it('every day in words, the letters kept for Baraka on no item, and each difference with its id', async () => {
    const { prisma } = theStockCheckIn();
    const reading = (await whatTheRiskWriterReads({ prisma, anthropic: null, history: async () => null }, 'g-stock', NOW))!;
    expect(reading.content).toContain('TODAY: 2026-11-13, Friday 13 November 2026.');
    /* Changed 24 December 2026 (one-source plan, step 4, part 1): the items come as the account's JSON, a document filed on an item is named
       on its item by the account, and what each document kept with the check-in says is listed by its id. */
    const given = theAccountGiven(reading.content);
    expect(given.items.find((i: any) => i.id === 'i-mombasa').due).toBe('Mombasa cutover is due on Friday 4 December');
    expect(given.items.find((i: any) => i.id === 'i-mombasa').cameFrom).toMatchObject({ on: 'Wednesday 11 November' });
    expect(reading.content).toContain("WHAT THE DOCUMENTS KEPT WITH THE CHECK-IN SAY, for the lead alone, each with its id (the id its item's files give, where it is filed on one):");
    expect(reading.content).toContain('- [d-sokoware] the renewal notice for the StockPro licence. Its dates: written notice of non-renewal by 5.00 pm on Friday 20 November 2026; StockPro licence runs until 30 November 2026.');
    expect(reading.content).toMatch(/- \[diff-eldoret\] The tax invoice from Ledgerline Systems for the depot roll-out charges for Eldoret/);
    expect(reading.content.split('\n').filter((l) => !l.startsWith('TODAY:')).join('\n')).not.toMatch(/\b\d{4}-\d{2}-\d{2}\b/);
    /* Each item where it stands in words, never a stage's name (the seventh recording of the 21 December demo run, F2.1). */
    expect(reading.content).not.toMatch(/\b(?:at )?(?:Logged|In progress|Waiting on someone else)\b/);
    expect(reading.forTheTeam).not.toMatch(/\b(?:at )?(?:Logged|In progress|Waiting on someone else)\b/);
  });

  /* Retest 21, D-12-R20-01: Mercy withdrew her bank letters, and the risk writer still read them as showing the account open. A document whose
     sender took back every line that rested on it shows nothing (theDocumentsTakenBack).
     Changed 24 December 2026 (one-source plan, step 4, part 1): the writer reads the account's documents, and the account leaves a document
     taken back out, so the invoice is no longer handed over with a note that it shows nothing: it is not handed over at all, and the
     renewal notice, which nobody took back, still is. */
  it('a document whose sender took back what they said with it is not handed over as showing anything', async () => {
    const before = (await whatTheRiskWriterReads({ prisma: theStockCheckIn().prisma, anthropic: null, history: async () => null }, 'g-stock', NOW))!;
    expect(before.content).toContain('- [d-invoice] the tax invoice from Ledgerline Systems for the depot roll-out.');
    const { prisma } = theStockCheckIn();
    const withdrawn = { ...LINES[0], id: 'l-kito-letter', text: 'Here is the repair note for the cold room.', anchoredDocumentId: 'd-invoice', disputedAt: new Date('2026-11-12T10:00:00Z') };
    prisma.recordEntry.findMany = async ({ where }: any = {}) => (where?.anchoredDocumentId ? [withdrawn] : where?.id?.in ? LINES.filter((l) => where.id.in.includes(l.id)) : [...LINES].reverse());
    const reading = (await whatTheRiskWriterReads({ prisma, anthropic: null, history: async () => null }, 'g-stock', NOW))!;
    expect(reading.content).not.toContain('[d-invoice]');
    expect(reading.content).not.toContain('Total due KES 846,800');
    expect(reading.content).toContain('- [d-sokoware] the renewal notice for the StockPro licence.');
  });

  it('the prompt: days in words, no stage names, no "today", money always with its currency, and a value at stake never called a cost', () => {
    /* Changed (fix plan 15, U7): the risk and report writers share one date instruction, which also says a day this year has no year and a
       sentence ends once; this used to pin the risk writer's own wording of it. */
    /* Changed 24 December 2026 (one-source plan, step 4, part 1): a day, a figure and money are said as pointers the account fills in, so the
       one date instruction now governs only the short line (in_short), and both prompts carry the pointer rule once. */
    expect(THE_RISK_WRITER_PROMPT).toContain(`- in_short: ${A_DAY_IN_A_SENTENCE}`);
    expect(THE_RISK_WRITER_PROMPT.split(SAY_EACH_FACT_AS_THE_RECORD_DOES)).toHaveLength(2);
    expect(THE_TEAM_SENTENCE_PROMPT.split(SAY_EACH_FACT_AS_THE_RECORD_DOES)).toHaveLength(2);
    expect(SYNTHESIS_RULES).toContain(A_DAY_IN_A_SENTENCE);
    expect(A_DAY_IN_A_SENTENCE).toContain('A day in this year has no year');
    /* The writer is handed where each item stands in words (whereItStandsSaid), never a stage's name, so it needs no rule against saying one (the seventh recording of the 21 December demo run, F2.1). */
    expect(THE_RISK_WRITER_PROMPT).not.toMatch(/Logged|In progress|Waiting on someone else/);
    expect(THE_RISK_WRITER_PROMPT).toContain('Never today, tomorrow, yesterday or today\'s date');
    expect(THE_RISK_WRITER_PROMPT).toContain('- A value at stake is what could be lost: say it that way, never as a cost.');
    expect(THE_TEAM_SENTENCE_PROMPT).toContain('- A value at stake is what could be lost, never a cost.');
    expect(THE_RISK_WRITER_PROMPT).toContain('An answer with nothing of a kind to give (no incident report, because nothing went wrong that week) lacks nothing: that is never a risk, and never a rule broken.');
  });
});

describe('what each person reads of the risks', () => {
  async function written() {
    const r = theStockCheckIn();
    expect(await writeTheRisks({ prisma: r.prisma, anthropic: aModelWhoseCheckFindsNothing(aModel()), history: async () => null }, 'g-stock', NOW)).toBe(2);
    return r;
  }

  it('Baraka reads the cold room with its value at stake in the sentence, never "It would cost 2,300,000", and the renewal joined to the cutover', async () => {
    const { prisma } = await written();
    const hers = await theRisksAsThisReaderReadsThem(prisma, 'g-stock', { runsIt: true, participantId: null }, NOW);
    console.log(`WHAT BARAKA READS\n${hers.map((r) => r.text).join('\n')}`);
    /* Changed 24 December 2026 (one-source plan, step 4, part 1): the facts in each sentence (the value at stake, the cutover's due day, the
       letter) are the account's, filled in when read, so the stand-in's own words changed; the value at stake is still in the sentence and the
       renewal is still joined to the cutover. The letter's money and its notice day are no longer the model's to restate: the letter is named. */
    expect(hers.map((r) => r.text)).toEqual([
      `${COLD_TO_BARAKA} Today, Friday 13 November, is the latest useful day to act. It is yours to act on.`,
      'Mombasa cutover is due on Friday 4 December. That is past the end of the StockPro licence, so StockPro renews for all four depots for a year unless you send Sokoware written notice. The latest useful day to act is Friday 20 November. It is yours to act on.',
    ]);
    for (const r of hers) expect(r.text).not.toMatch(/It would cost|\b\d{4}-\d{2}-\d{2}\b|\bLogged\b|Waiting on someone else/);
    /* The cost is still kept, so the figure walls the risk to those who may read it. */
    expect(theRiskKeptOn((await prisma.workItem.findUnique({ where: { id: 'i-cold' } })).fields)!.cost).toEqual({ minor: 230_000_000, currency: null, per: 'once' });
  });

  it('the next morning the same risk reads its passed day, and no sentence in it says an old day was today', async () => {
    const { prisma } = await written();
    const [cold] = await theRisksAsThisReaderReadsThem(prisma, 'g-stock', { runsIt: true, participantId: null }, new Date('2026-11-14T06:00:00Z'));
    expect(cold.text).toBe(`${COLD_TO_BARAKA} The latest useful day to act was Friday 13 November, so it needs acting on now. It is yours to act on.`);
  });

  it('Kito reads the team\'s sentence on his cold room; Tobi reads the cutover with nothing of the Sokoware letter or its money', async () => {
    const { prisma } = await written();
    const [kitos] = await theRisksAsThisReaderReadsThem(prisma, 'g-stock', { runsIt: false, participantId: 'p-kito' }, NOW);
    console.log(`WHAT KITO READS\n${kitos.text}`);
    expect(kitos.text).toBe(`${COLD_TO_KITO} Today, Friday 13 November, is the latest useful day to act. Baraka is the one to act on it.`);
    const tobis = await theRisksAsThisReaderReadsThem(prisma, 'g-stock', { runsIt: false, participantId: 'p-tobi' }, NOW);
    console.log(`WHAT TOBI READS\n${tobis.map((r) => r.text).join('\n')}`);
    expect(tobis.map((r) => r.text)).toEqual(['Mombasa cutover is due on Friday 4 December. The port is still holding the scanners for a standards check. The latest useful day to act is Friday 20 November. Baraka is the one to act on it.']);
    expect(tobis[0].text).not.toMatch(/Sokoware|StockPro|1,180,000/);
  });
});

describe('the team\'s sentences come from a reading that never holds what is the lead\'s alone (privacy, review of group E)', () => {
  it('the team\'s reading holds the items, what people said and the shared rules, and nothing of the letter, the invoice, the difference, her brief or the history', async () => {
    const { prisma } = theStockCheckIn();
    const reading = (await whatTheRiskWriterReads({ prisma, anthropic: null, history: async () => 'In 2025 a depot lost its stock in a power cut.' }, 'g-stock', NOW))!;
    expect(reading.content).toContain('renewal notice for the StockPro licence');
    expect(reading.content).toContain('In 2025 a depot lost its stock in a power cut.');
    /* Changed 24 December 2026 (one-source plan, step 4, part 1): the team's items come as the account's JSON, each from the cut of the person
       whose work it is, so the item is checked by its id and name there; nothing of the lead's alone is in it, as before. */
    expect(theAccountGiven(reading.forTheTeam).items.find((i: any) => i.id === 'i-mombasa')).toMatchObject({ name: 'Mombasa cutover', owner: '[p-tobi] Tobi' });
    expect(reading.forTheTeam).toContain('the port is holding the scanners for a standards check');
    expect(reading.forTheTeam).toContain('[asked] What the lead asked each check-in to give: count sheets, reports and photos when they have them.');
    for (const hers of ['StockPro licence', '1,180,000', 'Sokoware', 'Ledgerline Systems', '846,800', 'diff-eldoret', 'Move all four depots onto Ledgerline.', 'power cut', 'for the lead alone']) {
      expect(reading.forTheTeam).not.toContain(hers);
    }
  });

  it('the team\'s sentence is written from that reading alone: a model that would repeat the letter\'s money has none to repeat, and Tobi reads none', async () => {
    const r = theStockCheckIn();
    const byTheTeam: string[] = [];
    await writeTheRisks({ prisma: r.prisma, anthropic: aModelWhoseCheckFindsNothing(aModel([], byTheTeam)), history: async () => null }, 'g-stock', NOW);
    expect(byTheTeam).toHaveLength(1);
    expect(byTheTeam[0]).toContain('- on [i-mombasa]: the latest useful day to act is Friday 20 November; the lead should act.');
    expect(byTheTeam[0]).not.toMatch(/Sokoware|StockPro licence|1,180,000|Ledgerline Systems|846,800|you send/);
    const tobis = await theRisksAsThisReaderReadsThem(r.prisma, 'g-stock', { runsIt: false, participantId: 'p-tobi' }, NOW);
    expect(tobis.map((t) => t.text).join(' ')).not.toMatch(/Sokoware|1,180,000|StockPro renews/);
  });

  it('where the team\'s reading gives no sentence for a risk, the risk is the lead\'s alone: Tobi reads nothing of it', async () => {
    const r = theStockCheckIn();
    const lead = aModel();
    const quiet = { extract: async (system: string, messages: any[]) => (system === THE_TEAM_SENTENCE_PROMPT ? { risks: [] } : lead.extract(system, messages)) };
    await writeTheRisks({ prisma: r.prisma, anthropic: aModelWhoseCheckFindsNothing(quiet) as any, history: async () => null }, 'g-stock', NOW);
    expect(await theRisksAsThisReaderReadsThem(r.prisma, 'g-stock', { runsIt: false, participantId: 'p-tobi' }, NOW)).toEqual([]);
    expect((await theRisksAsThisReaderReadsThem(r.prisma, 'g-stock', { runsIt: true, participantId: null }, NOW)).length).toBe(2);
  });
});

describe('the Eldoret line reaches Today and Baraka\'s morning, said once (R5-6)', () => {
  const ELDORET_SAID = 'The tax invoice from Ledgerline Systems for the depot roll-out charges for Eldoret, which is not one of the depots on record. The depots on record are Nairobi, Nakuru, Kisumu and Mombasa. The line for Ledgerline annual depot licence, Dec 2026 to Nov 2027 counts 5 at KES 96,000 each, and one of them is for Eldoret, which is KES 96,000, or KES 111,360 with the VAT 16%. The right total is KES 735,440, not KES 846,800.';

  it('Today says it in the board\'s words, after the risks', async () => {
    const { prisma } = theStockCheckIn();
    await writeTheRisks({ prisma, anthropic: aModelWhoseCheckFindsNothing(aModel()), history: async () => null }, 'g-stock', NOW);
    const today = (await everythingOutstandingFor(prisma, { userId: BARAKA.id, organizationId: ORG }, { boards: {} as any }, NOW))!;
    console.log(`WHAT BARAKA'S TODAY SAYS\n${today.needsYou.join('\n')}`);
    expect(today.needsYou).toContain(ELDORET_SAID);
    expect(today.about.needsYou[today.needsYou.indexOf(ELDORET_SAID)]).toMatchObject({ kind: 'risk', ids: ['diff-eldoret'] });
  });

  it('Today is read in Nairobi\'s day: at half past one on Friday morning there, the cold room\'s day is today, not tomorrow as in Lagos (R7-a)', async () => {
    const { prisma } = theStockCheckIn();
    await writeTheRisks({ prisma, anthropic: aModelWhoseCheckFindsNothing(aModel()), history: async () => null }, 'g-stock', NOW);
    const zones: string[] = [];
    const real = theOrganisationsOwnDay.inTheOrganisationsDay;
    const spy = jest.spyOn(theOrganisationsOwnDay, 'inTheOrganisationsDay').mockImplementation(((z: any, work: any) => { zones.push(z); return real(z, () => { zones.push(`inside ${theDayZone()}`); return work(); }); }) as any);
    const today = (await everythingOutstandingFor(prisma, { userId: BARAKA.id, organizationId: ORG }, { boards: {} as any }, new Date('2026-11-12T22:30:00Z')))!;
    spy.mockRestore();
    expect(zones.slice(0, 2)).toEqual(['Africa/Nairobi', 'inside Africa/Nairobi']);
    const cold = today.needsYou.find((t: string) => t.startsWith(COLD_TO_BARAKA))!;
    expect(cold).toContain('Today, Friday 13 November, is the latest useful day to act.');
    expect(theDayZone()).toBe('Africa/Lagos');
  });

  it('his morning says it under what needs him', async () => {
    const { prisma } = theStockCheckIn();
    await writeTheRisks({ prisma, anthropic: aModelWhoseCheckFindsNothing(aModel()), history: async () => null }, 'g-stock', NOW);
    const m = (await theDirectMorningFor(prisma, { groundId: 'g-stock', leadUserId: BARAKA.id, board: {}, now: NOW }))!;
    expect(m.parts.find((p) => p.key === 'needsYou')!.lines.map((l) => l.text)).toContain(ELDORET_SAID);
  });

  it('a risk the model wrote from a difference is told once: the board and Today leave the difference out beside it', async () => {
    const { prisma } = theStockCheckIn();
    /* Changed 24 December 2026 (one-source plan, step 4, part 1): the model's own words may hold no figure (aWriterStatedAFact), so its
       sentence leaves the amounts to the difference; the risk is still kept with the difference's id, and the difference still told once. */
    const fromIt: any = aModelWhoseCheckFindsNothing({ extract: async () => ({ risks: [{ item: 'i-mombasa', differences: ['diff-eldoret'], latest_useful_date: '2026-12-10', says_to_the_lead: 'The Ledgerline invoice charges for Eldoret, which is not one of your depots, so its total is too high.', says_to_the_team: 'The Ledgerline invoice is being checked.', rests_on: 'record', who_acts: 'lead' }] }) });
    await writeTheRisks({ prisma, anthropic: fromIt, history: async () => null }, 'g-stock', NOW);
    const risks = await theRisksAsThisReaderReadsThem(prisma, 'g-stock', { runsIt: true, participantId: null }, NOW);
    expect(risks[0].risk.aboutDifferences).toEqual(['diff-eldoret']);
    expect(theRisks(risks, [ELDORET as any]).map((r) => r.id)).toEqual(['risk-i-mombasa']);
    const today = (await everythingOutstandingFor(prisma, { userId: BARAKA.id, organizationId: ORG }, { boards: {} as any }, NOW))!;
    expect(today.needsYou.filter((t) => /Eldoret/.test(t))).toHaveLength(1);
    /* A difference id the model made up is never kept. */
    const madeUp: any = aModelWhoseCheckFindsNothing({ extract: async () => ({ risks: [{ item: 'i-mombasa', differences: ['diff-nothing'], latest_useful_date: '2026-12-10', says_to_the_lead: 'x', says_to_the_team: 'x', rests_on: 'record', who_acts: 'lead' }] }) });
    await writeTheRisks({ prisma, anthropic: madeUp, history: async () => null }, 'g-stock', NOW);
    expect((await theRisksAsThisReaderReadsThem(prisma, 'g-stock', { runsIt: true, participantId: null }, NOW))[0].risk.aboutDifferences).toEqual([]);
  });
});

/*
 * CHANGED (recording 14, 25 December 2026): this pinned R7-7, a held mail written again from the risk store when it goes. That made one
 * message two texts: Tunde's "check-in 1 is complete" said "The latest useful day to act was Monday 30 November" on WhatsApp, held with
 * the words written at close, and "is Thursday 7 January" by email, written again at seven. The message is now written once, at close,
 * and both doors carry that text. What R7-7 was about, the lead reading a stale day beside her morning, her morning now owns: a close
 * message written in the night tells her no risk, and her morning tells every one (cefe2b3d7).
 */
describe('Kito\'s "check-in 2 is complete", held for his quiet hours, is one text on every door (recording 14; was R7-7)', () => {
  beforeEach(() => { jest.useFakeTimers({ now: NOW, doNotFake: ['nextTick', 'setImmediate', 'setTimeout', 'setInterval', 'clearTimeout', 'clearInterval', 'clearImmediate', 'queueMicrotask', 'hrtime', 'performance'] }); });
  afterEach(() => { jest.useRealTimers(); });
  it('written at 3:30 with the cold room by 23 November, it goes at 7:00 with those words by email, the words WhatsApp was given', async () => {
    const { prisma, items } = theStockCheckIn();
    await writeTheRisks({ prisma, anthropic: aModelWhoseCheckFindsNothing(aModel()), history: async () => null }, 'g-stock', NOW);
    (items[0].fields as any)._risk.actBy = '2026-11-23';
    prisma.person = { findFirst: async ({ where }: any) => ({ externalId: where.email, timezone: 'Africa/Nairobi' }) };
    prisma.emailPreference = { findUnique: async () => ({ unsubscribedAt: null, roundDigest: true, nudges: true, quietBeforeHour: 7, quietAfterHour: 21 }) };
    const base = prisma.ground.findUnique;
    prisma.ground.findUnique = async (a: any) => ({ ...(await base(a)), participants: PEOPLE.map((p) => ({ ...p, email: `${p.user.firstName.toLowerCase()}@msingi.test` })) });
    /* The real door holds it for his night; only the post is a fake. */
    const held: any[] = [];
    const posted: { to: string; html: string }[] = [];
    const door: any = new EmailService({ get: () => undefined } as any, {} as any, prisma);
    door.sendEmail = jest.fn(async (o: any, context: any, sender: string) => { held.push({ toAddress: o.to, subject: o.subject, html: o.html, sender, context: { ...context, heldFor: 'quiet-hours' } }); return 'held'; });
    door.wouldTheyRatherNot = jest.fn(async () => null);
    door.theyHadTheirOneToday = jest.fn(async () => null);
    door.deliverNow = jest.fn(async (o: any) => { posted.push({ to: o.to, html: o.html }); return 'sent'; });
    const count = jest.spyOn(theOneCount, 'howManyHaveAnswered').mockResolvedValue({ expected: 2, expectedIds: ['p-kito', 'p-tobi'], answeredIds: ['p-kito', 'p-tobi'], declinedIds: [] } as any);
    const digest = new RoundDigestService(prisma, door, { get: () => 'https://app.test' } as any);
    const onWhatsApp = jest.spyOn(digest as any, 'onWhatsApp').mockResolvedValue(undefined);
    await digest.onRoundCompleted({ groundId: 'g-stock', sessionNumber: 2, participantCount: 2, accountsGiven: 2 } as any);
    count.mockRestore();
    const kitos = held.find((h) => h.toAddress === 'kito@msingi.test')!;
    const kitosWhatsApp = (onWhatsApp.mock.calls as any[]).find((c) => c[1]?.email === 'kito@msingi.test')![2] as string;
    expect(kitosWhatsApp).toContain('The latest useful day to act is Monday 23 November. Baraka is the one to act on it.');
    /* The morning's run of the risk writer sets the day again before 7:00, and the held mail goes. */
    (items[0].fields as any)._risk.actBy = '2026-11-13';
    await door.deliverHeld(kitos);
    const atSeven = posted.find((p) => p.to === 'kito@msingi.test')!;
    const bySeven = anEmailAsRead({ subject: '', html: atSeven.html }).words;
    console.log(`WHAT KITO READS BY EMAIL AT 7:00\n${bySeven}\nWHAT KITO READ ON WHATSAPP\n${kitosWhatsApp}`);
    /* Changed 30 December 2026 (every email looks right): the email has its own look, and says the risk in the very words WhatsApp was given. */
    const theRisk = kitosWhatsApp.split('\n').find((l) => l.startsWith('Here is what is at risk. '))!.replace('Here is what is at risk. ', '');
    expect(bySeven).toContain(theRisk);
    expect(bySeven).toContain('The latest useful day to act is Monday 23 November. Baraka is the one to act on it.');
    expect(bySeven).not.toContain('13 November');
  });
});

describe('the "check-in is complete" mail reads the write the round started, and says a day against today (R8-9, N-A, N-D)', () => {
  /*
   * Round 8, check-in 2 (13 November): Kito's mail 34 said "the first by Thursday 12 November" while the write after the round's last words
   * was still running; Baraka's letter, mail 39, thirteen minutes later, read the day that write set. Check-in 3 (Monday 23 November): Lerato
   * and Imani read "by Friday 20 November" (mails 63, 64) while Baraka, the same minute, read that it needed acting on now (mail 67).
   */
  beforeEach(() => { jest.useFakeTimers({ now: NOW, doNotFake: ['nextTick', 'setImmediate', 'setTimeout', 'setInterval', 'clearTimeout', 'clearInterval', 'clearImmediate', 'queueMicrotask', 'hrtime', 'performance'] }); });
  afterEach(() => { jest.useRealTimers(); });

  it('a write under way when the round completes is waited for: Kito reads the day it sets, not the day before it', async () => {
    const { prisma, items } = theStockCheckIn();
    await writeTheRisks({ prisma, anthropic: aModelWhoseCheckFindsNothing(aModel()), history: async () => null }, 'g-stock', NOW);
    /* The store as it stood before the round's last words: the cold room by Thursday 12 November. */
    (items[0].fields as any)._risk = { ...(items[0].fields as any)._risk, actBy: '2026-11-12', says: { toTheLead: 'The Nakuru cold room is warm.', toTheTeam: 'The Nakuru cold room is warm.' } };
    prisma.person = { findFirst: async ({ where }: any) => ({ externalId: where.email, timezone: 'Africa/Nairobi' }) };
    prisma.emailPreference = { findUnique: async () => ({ unsubscribedAt: null, roundDigest: true, nudges: true, quietBeforeHour: 0, quietAfterHour: 23 }) };
    /* Changed in recording 13, F4: what the close message says needs Baraka is what he has not been told yet, and before his morning a risk
       due today waits for it. His morning of 13 November is on record here and did not hold these risks, so he reads them, as before. */
    const told: Record<string, any> = { 'engagement.once.direct-morning.u-baraka.2026-11-13': { at: NOW.toISOString() } };
    prisma.platformSetting = { findUnique: async ({ where }: any) => (told[where.key] ? { value: told[where.key] } : null), create: async ({ data }: any) => { told[data.key] = data.value; return data; }, update: async ({ where, data }: any) => { told[where.key] = data.value; return data; } };
    const base = prisma.ground.findUnique;
    prisma.ground.findUnique = async (a: any) => ({ ...(await base(a)), participants: PEOPLE.map((p) => ({ ...p, email: `${p.user.firstName.toLowerCase()}@msingi.test` })) });
    const count = jest.spyOn(theOneCount, 'howManyHaveAnswered').mockResolvedValue({ expected: 2, expectedIds: ['p-kito', 'p-tobi'], answeredIds: ['p-kito', 'p-tobi'], declinedIds: [] } as any);
    /* The round's last words start a write; its model answers a moment later, with 13 November, which those words moved it to (R9-14: only a new thing on the record moves a kept day). */
    let answer!: () => void;
    const slow: any = aModelWhoseCheckFindsNothing({ extract: async (system: string, messages: any[]) => {
      if (system !== THE_RISK_WRITER_PROMPT) return aModel().extract(system, messages);
      await new Promise<void>((r) => { answer = r; });
      const read: any = await aModel().extract(system, messages);
      return { ...read, risks: (read?.risks ?? []).map((x: any) => ({ ...x, day_moved_by: 'the round\'s last words' })) };
    } });
    /* Changed 25 December 2026 (recording 10, F4): this mail waits for a write under way at most the longest a model call may take, which the
       write's engine names (whenTheRiskWriteUnderWayIsDone); the stand-in names one, as the real engine does. */
    slow.theLongestCall = 60_000;
    const writing = afterTheRecordChanged({ prisma, anthropic: slow, history: async () => null } as any, 'g-stock');
    const sent: { to: string; body: string }[] = [];
    const email: any = { sendRoundDigest: async (to: string, mail: { subject: string; html: string }) => { sent.push({ to, body: `${mail.subject}\n${anEmailAsRead(mail).words}` }); } };
    const mailing = new RoundDigestService(prisma, email, { get: () => 'https://app.test' } as any).onRoundCompleted({ groundId: 'g-stock', sessionNumber: 2, participantCount: 2, accountsGiven: 2 } as any);
    await new Promise((r) => setImmediate(r));
    expect(sent).toEqual([]);
    while (!answer) await new Promise((r) => setImmediate(r));
    answer();
    await writing;
    await mailing;
    count.mockRestore();
    const kitos = sent.find((x) => x.to === 'kito@msingi.test')!.body;
    console.log(`WHAT KITO READS\n${kitos}`);
    /* CHANGED (channels month, run 12, R12-7): this pinned the count with the risk behind the board's link, which was the fault. Somebody who does not run the check-in now reads the risk on their own part itself, as the board says it to them; the day is the same. */
    expect(kitos).toContain('Today, Friday 13 November, is the latest useful day to act. Baraka is the one to act on it.');
    expect(kitos).not.toContain('12 November');
  });

  it('a day that has passed is said as passed, as the lead\'s morning says it, never "by" that day', () => {
    const facts = { groundLabel: 'Ledgerline stock system move', sessionNumber: 3, participantCount: 4, needsAttention: 1, firstActBy: 'Friday 20 November', permalink: 'https://app.test/grounds/g' };
    expect(digestBody({ ...facts, firstActByIs: 'past' }).split('\n')[1]).toBe('4 people took part. One risk needs acting on now, because the latest useful day to act was Friday 20 November, and the check-in\'s board shows what it is and who should act.');
    expect(digestBody({ ...facts, needsAttention: 2, firstActByIs: 'past' }).split('\n')[1]).toBe('4 people took part. Two risks need acting on, the first now, because its latest useful day to act was Friday 20 November, and the check-in\'s board shows what they are and who should act.');
    expect(digestBody({ ...facts, firstActBy: 'Monday 23 November', firstActByIs: 'today' }).split('\n')[1]).toBe('4 people took part. One risk needs acting on today, Monday 23 November, and the check-in\'s board shows what it is and who should act.');
    expect(digestBody({ ...facts, firstActBy: 'Monday 30 November' }).split('\n')[1]).toBe('4 people took part. One risk needs acting on by Monday 30 November, and the check-in\'s board shows what it is and who should act.');
  });
});

describe('the completion mail reads the one count (R7-7)', () => {
  beforeEach(() => { jest.useFakeTimers({ now: NOW, doNotFake: ['nextTick', 'setImmediate', 'setTimeout', 'setInterval', 'clearTimeout', 'clearInterval', 'clearImmediate', 'queueMicrotask', 'hrtime', 'performance'] }); });
  afterEach(() => { jest.useRealTimers(); });
  it('two of the four asked: Kito and Baraka both read 2 of 4, never "Everyone"', async () => {
    const { prisma } = theStockCheckIn();
    await writeTheRisks({ prisma, anthropic: aModelWhoseCheckFindsNothing(aModel()), history: async () => null }, 'g-stock', NOW);
    prisma.person = { findFirst: async ({ where }: any) => ({ externalId: where.email, timezone: 'Africa/Nairobi' }) };
    prisma.emailPreference = { findUnique: async () => ({ unsubscribedAt: null, roundDigest: true, nudges: true, quietBeforeHour: 0, quietAfterHour: 23 }) };
    /* Changed in recording 13, F4: what the close message says needs Baraka is what he has not been told yet, and before his morning a risk
       due today waits for it. His morning of 13 November is on record here and did not hold these risks, so he reads them, as before. */
    const told: Record<string, any> = { 'engagement.once.direct-morning.u-baraka.2026-11-13': { at: NOW.toISOString() } };
    prisma.platformSetting = { findUnique: async ({ where }: any) => (told[where.key] ? { value: told[where.key] } : null), create: async ({ data }: any) => { told[data.key] = data.value; return data; }, update: async ({ where, data }: any) => { told[where.key] = data.value; return data; } };
    const base = prisma.ground.findUnique;
    prisma.ground.findUnique = async (a: any) => ({ ...(await base(a)), participants: PEOPLE.map((p) => ({ ...p, email: `${p.user.firstName.toLowerCase()}@msingi.test` })) });
    /* The event said 2 of 2, as the round 7 mail did; the one count says 2 of the 4 asked. */
    const count = jest.spyOn(theOneCount, 'howManyHaveAnswered').mockResolvedValue({ expected: 4, expectedIds: ['p-kito', 'p-tobi', 'p-lerato', 'p-imani'], answeredIds: ['p-kito', 'p-tobi'], declinedIds: [] } as any);
    const sent: { to: string; body: string }[] = [];
    const email: any = { sendRoundDigest: async (to: string, mail: { subject: string; html: string }) => { sent.push({ to, body: `${mail.subject}\n${anEmailAsRead(mail).words}` }); } };
    await new RoundDigestService(prisma, email, { get: () => 'https://app.test' } as any).onRoundCompleted({ groundId: 'g-stock', sessionNumber: 2, participantCount: 2, accountsGiven: 2 } as any);
    count.mockRestore();
    const kitos = sent.find((x) => x.to === 'kito@msingi.test')!.body.split('\n');
    const barakas = sent.find((x) => x.to === 'baraka@msingi.test')!.body.split('\n');
    console.log(`WHAT KITO READS\n${kitos.join('\n')}\nWHAT BARAKA READS\n${barakas.join('\n')}`);
    /* CHANGED (channels month, run 12, R12-7): this pinned the count with the risk behind the board's link, which was the fault. Somebody who does not run the check-in now reads the risk on their own part itself, as the board says it to them; the day is the same. */
    /* CHANGED (channels month, run 13, R13-7, commit 1fb375c7c): Kito, asked in it, is told his own part first, "Your answer is in.", then the risk. */
    expect(kitos.slice(0, 6)).toEqual(['Depot move to Ledgerline has closed. 2 of 4 checked in', 'Depot move to Ledgerline has closed', '2 of 4 checked in', 'Your answer is in.', 'What could go wrong', `${COLD_TO_KITO} Today, Friday 13 November, is the latest useful day to act. Baraka is the one to act on it.`]);
    /* CHANGED (channels month, run 11, R11-7): Baraka runs it, so he reads the two risks themselves, the most urgent first, and the count is not
       said again beside them. Still 2 of 4. */
    expect(barakas.slice(0, 5)).toEqual(['Depot move to Ledgerline has closed. 2 of 4 checked in', 'Depot move to Ledgerline has closed', '2 of 4 checked in', 'What could go wrong', `${COLD_TO_BARAKA} Today, Friday 13 November, is the latest useful day to act. It is yours to act on.`]);
    expect(barakas[barakas.length - 1]).toBe('See the board');
    expect([...kitos, ...barakas].join(' ')).not.toMatch(/Everyone|Everybody/);
  });
});

/* Changed 24 December 2026 (the 21 December demo run, E): the report keeps no still-open lines, so the id is checked on a difference. */
describe('a difference says which item it is about, checked against the record (R7-4)', () => {
  it('the report is handed each item with its id, and keeps an id the model gave only where it is an item on record', () => {
    expect(theWholeCheckIn([{ id: 'i-cold', kind: 'office item', name: 'Cold room', stage: 'Logged', dueAt: null, fields: {}, ownerLabel: null, stands: null }], { brief: null }, 2)).toContain('- [i-cold] office item: Cold room');
    const sides = [{ participantLabel: 'Participant A', view: 'Participant A said it is fixed.' }, { participantLabel: 'Participant B', view: 'Participant B said it is not.' }];
    const { divergences } = theDifferencesThatStand([
      { topic: 'Whether the cold room is repaired.', about: '[i-cold]', positions: sides },
      { topic: 'Who signs the audit.', about: 'i-made-up', positions: sides },
    ], new Set(['i-cold', 'i-mombasa']));
    expect(divergences).toEqual([
      { topic: 'Whether the cold room is repaired.', about: 'i-cold', positions: sides },
      { topic: 'Who signs the audit.', positions: sides },
    ]);
  });
});

describe('"has not started" counts from when the first check-in opens, not from the invitation (R6-4)', () => {
  const FATUMA = { id: 'p-fatuma', userId: 'u-fatuma', email: 'fatuma@msingi.test', managingOnly: false, nameGiven: 'Fatuma Bello', invitedAt: new Date('2026-11-01T06:05:13Z'), createdAt: new Date('2026-11-01T06:05:13Z'), lastNudgedAt: null, user: { firstName: 'Fatuma', lastName: 'Bello' },
    checkIns: [{ status: 'NOT_STARTED', createdAt: new Date('2026-11-01T06:05:13Z'), availableFrom: new Date('2026-11-06T05:00:00Z') }] };
  const SPEND = { id: 'g-spend', label: 'Depots\' spend', initiatorId: BARAKA.id, chaseAfterDays: [3, 7, 14], participants: [FATUMA] };
  const prisma: any = { emailPreference: { findFirst: async () => null, findUnique: async () => null }, person: { findFirst: async () => null }, user: { findFirst: async () => null } };

  it('says nothing on Wednesday 4 November, before her first check-in opens on Friday 6 November', async () => {
    expect(await whoIsWaitedOn(prisma, SPEND, new Date('2026-11-04T06:00:00Z'))).toBeNull();
  });

  it('says it on Monday 9 November, three days after it opened, with the reminders counted from that day', async () => {
    const facts = (await whoIsWaitedOn(prisma, SPEND, new Date('2026-11-09T06:00:00Z')))!;
    const w = theWaitingWords('Baraka', facts);
    console.log(`WHAT BARAKA READS\n${w.subject}\n${w.lines.join('\n')}`);
    expect(w.subject).toBe('Fatuma has not started "Depots\' spend" yet');
    expect(w.lines).toEqual([
      'Hello Baraka. Fatuma was invited to "Depots\' spend" on Sunday 1 November and has not started yet.',
      'The next reminders go on Friday 13 November and Friday 20 November.',
      'You could write to Fatuma yourself, "I would value your view on Depots\' spend. It takes about ten minutes."',
    ]);
  });
});

describe('the reply to Fatuma\'s week 2 email reads the check of every file in it (r5-g1)', () => {
  it('asked for the photo, it waits for and finds the forklift line in the sheet sent with it', async () => {
    const PHOTO = { id: 'd-photo', participantId: 'p-fatuma', createdAt: new Date('2026-11-13T13:05:30Z') };
    const SHEET = { id: 'd-sheet', participantId: 'p-fatuma', createdAt: new Date('2026-11-13T13:05:10Z') };
    const FORKLIFT = { id: 'diff-forklift', key: 'checked:d-sheet:a total:F16', cause: 'a total that differs from its lines', minorUnits: 3_875_000, currency: 'KES', periodTo: new Date('2026-11-15'), state: 'not explained yet', lastAsked: null,
      lines: [{ role: 'the stated total', side: 'the document', what: 'Total this week', where: 'F16', sentBy: 'p-fatuma', document: 'depot spend sheet for week 2', documentId: 'd-sheet', minorUnits: 30_060_000 }] };
    const asked: any[] = [];
    const db: any = {
      groundDocument: { findFirst: async () => PHOTO, findMany: async (a: any) => { asked.push(a.where); return [SHEET]; } },
      difference: { findMany: async () => [FORKLIFT, { ...FORKLIFT, id: 'diff-asked', lastAsked: 'Can you correct the total?' }] },
    };
    const found = await theDifferencesInADocument(db, 'g-spend', 'd-photo', 0);
    expect(found.map((d) => d.id)).toEqual(['diff-forklift']);
    expect(asked[0]).toMatchObject({ groundId: 'g-spend', participantId: 'p-fatuma', id: { not: 'd-photo' } });
  });
});

describe('the weekly letter is built in the organisation\'s own day (R7-a)', () => {
  it('a Nairobi team\'s letter is built in Nairobi, not Lagos', async () => {
    const { prisma } = theStockCheckIn({ zone: 'Africa/Nairobi' });
    const zones: string[] = [];
    prisma.ground.findMany = async () => [{ id: 'g-stock', label: 'Depot move to Ledgerline', initiatorId: BARAKA.id, organizationId: ORG, cadence: 'WEEKLY', cadenceDays: null, scenario: 'ACCOUNTABILITY_LOOP' }];
    prisma.user.findUnique = async () => { zones.push(theDayZone()); return BARAKA; };
    await sendTheLeadsWeeklyLetters({ prisma, email: { sendTheLeadsWeeklyLetter: async () => undefined }, frontendUrl: 'https://app.test' }, new Date('2026-11-13T15:00:00Z'));
    expect(zones).toEqual(['Africa/Nairobi']);
    expect(theDayZone()).toBe('Africa/Lagos');
  });
});

/* Changed 24 December 2026 (the 21 December demo run, E): the report's model writes no still-open list, so it cannot write a clean sheet as one. */
describe('a clean sheet is not a gap: the report\'s writer has no still-open list to write it in (R7-6)', () => {
  it('no report schema asks for one', async () => {
    const { REPORT_SCHEMA } = await import('../reports/reports.service');
    expect((REPORT_SCHEMA as any).input_schema.properties.stillOpen).toBeUndefined();
  });
});

describe('no words from this test in what the model is told (rule 4, review of group E)', () => {
  const MSINGI = /Msingi|Baraka|Kito|Tobi|Lerato|Imani|Fatuma|Nakuru|Kisumu|Mombasa|Eldoret|Nairobi|Ledgerline|StockPro|Sokoware|depot|cold room|dairy|scanner|forklift|receipts|unusual|38,750|2\.3m|1,180,000/i;
  it('the risk writer\'s two prompts and the id every report line carries hold none of them', () => {
    expect(THE_RISK_WRITER_PROMPT).not.toMatch(MSINGI);
    expect(THE_TEAM_SENTENCE_PROMPT).not.toMatch(MSINGI);
    expect(JSON.stringify(ABOUT_ONE_RECORD)).not.toMatch(MSINGI);
  });

  /* The lead's own check-in is never handed to the writer as an absence (a-party-who-spoke-is-not-absent.ts), so the schema needs no rule for it (review, rule 2). */
  it('a line asks which item, wait or promise it is about, and carries no rule about the lead\'s own check-in', () => {
    /* Changed (fix plan 15, U7): a line may be about a wait or a promise as well as an item, so What needs you says it once by that id. */
    expect(ABOUT_ONE_RECORD.description).toBe('The id in square brackets of the one item, wait or promise on record it is about, copied exactly. An empty string where it is about none of them.');
    expect(ABOUT_ONE_RECORD.description).not.toContain('checks in only when they choose');
  });
});

/*
 * THE WEEK'S THINGS TO DO CARRY WHAT THEY ARE ABOUT, FROM THE RECORD TO TODAY (round 8, group E). Baraka's weekly report told him to decide
 * the cold room, and Today put it in "What I would do this week" beside the cold room's own risk, because the weekly rows carried no ids.
 * The point still open names the item it is about; Today's read keeps that id only where the item is still on the check-in; the weekly
 * report keeps it on the thing to do; and Today's week row carries it, so the one list says it once.
 */
describe('a thing to do next week is about the item its point still open is about, checked against the board', () => {
  const STORED = [
    { says: 'Nobody has decided whether the dairy leaves the Nakuru cold room before the 24th.', settledBy: 'Decide whether to move the dairy out of the Nakuru cold room before the 24th.', needsTheLead: true, about: 'item-cold-room' },
    { says: 'Nobody has said who signs for the old forklift.', settledBy: 'Decide who signs for the old forklift.', needsTheLead: true, about: 'item-folded-forklift' },
  ];
  const prisma = (items: string[]) => ({
    report: { findUnique: jest.fn(async () => ({ stillOpen: STORED })) },
    workItem: { findMany: jest.fn(async ({ where }: any) => items.filter((id) => where.id.in.includes(id)).map((id) => ({ id }))) },
  });

  /* Changed 24 December 2026 (the 21 December demo run, E): Today no longer reads the report's stored still-open lines at all. */
  it('Today reads nothing from the stored still-open lines', async () => {
    const today = await import('../reports/what-today-reads-from-the-record');
    expect((today as any).whatTheReportKeepsStillOpen).toBeUndefined();
    expect(prisma([]).report.findUnique).not.toHaveBeenCalled();
  });

  it('carries it from the weekly report to Today’s row, in the letter’s own words', async () => {
    const { whatTheLeadIsToldOnToday } = await import('../engagement/what-the-lead-is-told-on-today');
    const now = new Date('2026-11-13T07:00:00Z');
    const p = {
      ground: { findMany: jest.fn(async () => [{ id: 'g-move', label: 'Ledgerline stock system move', createdAt: new Date('2026-10-01'), chasingStopped: false, participants: [] }]) },
      user: { findUnique: jest.fn(async () => ({ firstName: 'Baraka' })) },
    };
    const weeklyReport = jest.fn(async () => ({
      weekStart: '2026-11-09',
      forNextWeek: [
        { do: 'Decide whether to move the dairy out of the Nakuru cold room before the 24th.', why: 'It has been at 9 to 11 degrees all week.', aboutIds: ['item-cold-room'] },
        { do: 'Decide the price list for the Eldoret depot.', why: 'Fatuma Bello asked for it on Tuesday.' },
      ],
    }));
    const told = await whatTheLeadIsToldOnToday(p, { userId: 'u-baraka', organizationId: 'o-msingi' }, { weeklyReport }, now);
    expect(told?.whatIWouldDoThisWeek).toEqual([{
      groundId: 'g-move', label: 'Ledgerline stock system move',
      things: [
        { says: 'Decide whether to move the dairy out of the Nakuru cold room before the 24th. It has been at 9 to 11 degrees all week.', about: ['item-cold-room'] },
        { says: 'Decide the price list for the Eldoret depot. Fatuma Bello asked for it on Tuesday.', about: [] },
      ],
    }]);
  });
});

/*
 * THE SECOND REVIEW OF ROUND 8, AS EACH READER READS IT.
 */
describe('a wait for the thing an item needs is that item, so Today says the Mombasa scanners once', () => {
  it('the risk keeps only the waits on record it was read as about', async () => {
    const { onlyTheRisksThatHold } = await import('./the-risk-writer');
    const held = onlyTheRisksThatHold(
      [{ item: 'item-scanners', says_to_the_lead: 'The scanners for the Mombasa depot are held at the port, and the cutover is on Friday 4 December.', latest_useful_date: '2026-12-01', rests_on: 'record', who_acts: 'lead', waits: ['[w-tobi]', 'w-lerato', 'w-made-up'] }],
      { itemIds: new Set(['item-scanners']), people: new Set(), rules: new Map(), differenceIds: new Set(), waitIds: new Set(['w-tobi', 'w-lerato']) },
      new Date('2026-11-13T07:00:00Z'),
    );
    expect(held.get('item-scanners')?.aboutWaits).toEqual(['w-tobi', 'w-lerato']);
  });

  it('Baraka reads the scanners once on Today, whatever the risk\'s day', async () => {
    const { whatNeedsYouSaidOnce } = await import('../grounds/what-needs-you-said-once');
    const { whatTheBoardAsksOfTheLead } = await import('../grounds/what-the-board-asks-of-the-lead');
    const board = whatTheBoardAsksOfTheLead({
      decisions: [{ source: 'blocker', ref: 'wait-w-tobi', question: 'Tobi Adeyemi is waiting on the port for the scanners for the Mombasa depot.', why: 'He cannot move until they come.' }],
      leadActions: [{ id: 'nobody-named-w-lerato', says: 'You need to find out who can provide the scanners for the Mombasa depot that Lerato Nkosi is waiting for, because nobody has been named yet.', because: 'It was first said on 12 November.' }],
    } as any, { id: 'g-move', organizationId: 'o', label: 'Ledgerline stock system move' });
    const RISK = 'The scanners for the Mombasa depot are held at the port, and the cutover is on Friday 4 December.';
    const today = whatNeedsYouSaidOnce({
      organizationId: 'o', first: [], needs: board, forTheLead: null,
      outstanding: { needsYou: [RISK], overdueOnYourTeam: [], risks: [], about: { needsYou: [{ kind: 'risk', ids: ['item-scanners', 'w-tobi', 'w-lerato'], groundId: 'g-move' }], overdueOnYourTeam: [], risks: [] } },
    });
    const scanners = today.filter((n) => /scanners/.test(n.title)).map((n) => n.title);
    /* Said once, in the risk's words, whatever its day: a later risk is no longer the one that goes (R8-12). */
    expect(scanners).toEqual([RISK]);
  });
});

describe('the risk writer says money with its currency and a day once, from examples of other work', () => {
  it('asks for both in its own words', () => {
    /* Changed 24 December 2026 (one-source plan, step 4, part 1): money and days are no longer the model's to write: it points at them and the
       account says each once, with its currency (theFactSaid), so "Money always…" and "Each day once" left the prompt for the pointer rule. */
    expect(THE_RISK_WRITER_PROMPT).toContain(`- ${SAY_EACH_FACT_AS_THE_RECORD_DOES}`);
    expect(THE_RISK_WRITER_PROMPT).not.toContain('Money always with its currency');
    /* CHANGED (20-day run, retest 12, D-08-R12-02): a risk is about one thing now, which may touch several items and a wait on the lead. */
    /* Changed again (fix plan 15, U7): the prompt already named the promises with the waits; this spec still pinned the older wording and failed before this change. */
    expect(THE_RISK_WRITER_PROMPT).toContain('- waits: the ids of the waits and of the promises listed that are about this same thing');
  });
});

describe('a figure such as 0.8 is never cut in two where her rule answers a question', () => {
  it('keeps the sentence with the figure whole and answers the one her rule answers', async () => {
    const { withWhatHerRuleSays } = await import('../engagement/a-question-her-own-rule-answers');
    const said = withWhatHerRuleSays('The discount on Kilele Hotel is 0.8 of the list price. Confirm whether Kilele Hotel counts as a sale.', { deals: [{ name: 'Kilele Hotel', paid: true, signed: false }] });
    expect(said).toBe('The discount on Kilele Hotel is 0.8 of the list price. Your rule is that a sale counts only with a payment or a signed order. There is a payment record for Kilele Hotel, so it counts.');
  });
});


/* H's proof run: a still-open row with no words of its own, only "settled by", reached Today. A row with no words is not a row. */
/* Changed 24 December 2026 (the 21 December demo run, E): no stored still-open row is read, so a row with no words reaches nobody. */
describe('a still-open line with no words of its own is not a line', () => {
  it('a difference with fewer than two people on it, words or none, is not kept', () => {
    const SETTLED = 'The next step is for the lead to confirm the November budget.';
    expect(theDifferencesThatStand([{ topic: '', settledBy: SETTLED, positions: [] }, { topic: 'Who signs for the November budget.', settledBy: SETTLED, positions: [] }]).divergences).toEqual([]);
  });
});

/*
 * L3 (production): "It has not been settled yet." went to Lerato and Imani after both of them agreed. A difference is whatever the report's
 * writer keeps in divergences, read fresh from everything said each time a report is written; it was told what a difference is, never that
 * one ends when the two people's latest words agree. Every report schema now says so, and the glance reads the report's own count.
 */
describe('a difference closes when the two people\'s latest words agree (L3)', () => {
  it('every report schema tells the writer so, in words from other work', async () => {
    const { REPORT_SCHEMA } = await import('../reports/reports.service');
    const { NEW_STARTING_REPORT_SCHEMA, RECOGNITION_REPORT_SCHEMA, DRIFT_REPORT_SCHEMA } = await import('../conversation/prompt-library');
    for (const schema of [REPORT_SCHEMA, NEW_STARTING_REPORT_SCHEMA, RECOGNITION_REPORT_SCHEMA, DRIFT_REPORT_SCHEMA] as any[]) {
      const said = JSON.stringify(schema);
      expect(said).toContain("Read each person's latest words about it: where their latest words now say the same thing, such as both saying the order arrived, it is settled and is not a difference, however differently they spoke before.");
    }
  });

  it('once the report keeps no difference, the glance says none is open, never "not settled"', async () => {
    const { atAGlanceTiles } = await import('../reports/what-this-session-holds');
    const closed = atAGlanceTiles({ agreed: 1, stillOpen: 0, movedOnTargets: null, blocked: 0, waiting: 0, proof: null, numberWasSaid: false })[0];
    expect([closed.value, closed.sub]).toEqual(['None', 'The written report finds no disagreement.']);
    const open = atAGlanceTiles({ agreed: 0, stillOpen: 1, movedOnTargets: null, blocked: 0, waiting: 0, proof: null, numberWasSaid: false })[0];
    expect(open.sub).toBe('It has not been settled yet.');
  });
});
