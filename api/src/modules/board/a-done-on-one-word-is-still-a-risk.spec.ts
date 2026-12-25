import { whatTheRiskWriterReads, writeTheRisks, theRisksAsThisReaderReadsThem, theRiskKeptOn, RISK_KEPT, THE_RISK_WRITER_PROMPT, THE_TEAM_SENTENCE_PROMPT } from './the-risk-writer';
import { answeringBothReadings } from './the-risk-writers-two-readings.stand-in';

/**
 * A DONE ON ONE PERSON'S WORD IS STILL A RISK WHERE SOMETHING DEPENDS ON IT (Msingi round 9, R9-4).
 *
 * The lines below are the round's own, as the record kept them (gw_sweep_msingi_r9, read on 10 December 2026). On 4 November Lerato said
 * "Kisumu count is planned for Saturday 7th, all hands." and Tobi said "Kisumu goes live 9 Nov after the count." On 9 November Lerato said
 * "Kisumu stock count done and loaded into Ledgerline on Saturday. Going live today.", with no count sheet, and the count's stage became
 * Done. On 11 November Imani said "Kisumu report next week, I am waiting for the count file from Lerato." and a wait for the Kisumu count
 * file was kept. Baraka's mornings of 10 and 11 November said nothing about Kisumu: the writer read only items whose stage was not done,
 * so it never saw the count again, and its prompt let "what somebody else said" back a claim, so Tobi's plan read as backing Lerato's done.
 *
 * Now every item is read, done ones too, and the model is told: a done that rests on one person's word, where a day, money or somebody
 * else's work depends on it, keeps a risk that says so and what would show it; a document or somebody else who saw, checked or used it
 * backs it; a plan, a promise or the same person again does not; somebody still waiting for what would show it keeps it open.
 */

const BARAKA = 'u-baraka';
const PEOPLE = [
  { id: 'p-baraka', userId: BARAKA, nameGiven: null, leftAt: null, managingOnly: true, partyType: null, createdAt: new Date('2026-11-01T00:00:00Z'), user: { firstName: 'Baraka' } },
  { id: 'p-lerato', userId: 'u-lerato', nameGiven: null, leftAt: null, managingOnly: false, partyType: null, createdAt: new Date('2026-11-01T00:00:00Z'), user: { firstName: 'Lerato' } },
  { id: 'p-tobi', userId: 'u-tobi', nameGiven: null, leftAt: null, managingOnly: false, partyType: null, createdAt: new Date('2026-11-01T00:00:00Z'), user: { firstName: 'Tobi' } },
  { id: 'p-imani', userId: 'u-imani', nameGiven: null, leftAt: null, managingOnly: false, partyType: null, createdAt: new Date('2026-11-01T00:00:00Z'), user: { firstName: 'Imani' } },
];

const said = (participantId: string, text: string, at: string) => ({ participantId, text, type: 'PROGRESS', aboutParticipantId: null, standing: null, disputedAt: null, createdAt: new Date(at), checkIn: null });
const HER_PLAN = said('p-lerato', 'Kisumu count is planned for Saturday 7th, all hands.', '2026-11-04T07:40:12Z');
const TOBIS_PLAN = said('p-tobi', 'Kisumu goes live 9 Nov after the count.', '2026-11-04T11:20:11Z');
const HER_DONE = said('p-lerato', 'Kisumu stock count done and loaded into Ledgerline on Saturday. Going live today.', '2026-11-09T05:30:05Z');
const IMANI_WAITS = said('p-imani', 'Kisumu report next week, I am waiting for the count file from Lerato.', '2026-11-11T12:10:09Z');
const IMANI_SAW_IT = said('p-imani', 'I opened the Kisumu count sheet Lerato loaded into Ledgerline and checked it against the bin cards, and it matches.', '2026-11-10T09:00:00Z');

const theCount = () => ({
  id: 'i-count', kind: 'office item', name: 'Kisumu count', stage: 'Done', dueAt: new Date('2026-11-07T00:00:00Z'), ownerParticipantId: 'p-lerato', sourceEntryId: null,
  fields: { 'Business unit': 'Kisumu', _stages: [{ by: 'check-in', on: '2026-11-04T07:40:12.310Z', stage: 'Logged' }, { by: 'check-in', on: '2026-11-09T05:30:05.838Z', stage: 'Done' }] } as Record<string, any>,
});

function theStockCheckIn(o: { lines: any[]; waits?: any[]; filed?: any[] }) {
  const items = [theCount()];
  const tables: Record<string, any> = {
    ground: {
      findUnique: async () => ({ id: 'g-stock', label: 'Ledgerline stock system move', organizationId: 'org-msingi', initiatorId: BARAKA, brief: 'Move all four depots to Ledgerline.', whatACompleteAnswerHolds: null, whoSeesTargets: 'THEIR_OWN', scenario: null, peersVisibleToEachOther: true, participants: PEOPLE }),
    },
    workItem: {
      findMany: async () => items,
      findUnique: async ({ where }: any) => items.find((i) => i.id === where.id) ?? null,
      update: async ({ where, data }: any) => { const i = items.find((x) => x.id === where.id)!; i.fields = data.fields; return i; },
    },
    recordEntry: { findMany: async (q: any) => (q?.where?.id ? [] : o.lines) },
    itemEvidence: { findMany: async () => o.filed ?? [] },
    groundDependency: { findMany: async () => o.waits ?? [] },
    organization: { findUnique: async () => ({ timeZone: 'Africa/Nairobi' }) },
  };
  const prisma: any = new Proxy(tables, {
    get: (t, model: string) => t[model] ?? new Proxy({}, { get: (_x, method: string) => async () => (/^findMany|groupBy/.test(method) ? [] : /count/.test(method) ? 0 : null) }),
  });
  return { prisma, items };
}

const THE_WAIT = { id: 'w-count-file', fromParticipantId: 'p-imani', onParticipantId: null, onLabel: null, what: 'the Kisumu count file' };
const THE_SHEET = { workItemId: 'i-count', readAs: 'The Kisumu count sheet', countsAs: null };
const BARAKAS_MORNING = new Date('2026-11-12T03:00:00Z');
const reads = async (o: Parameters<typeof theStockCheckIn>[0]) => (await whatTheRiskWriterReads({ prisma: theStockCheckIn(o).prisma, anthropic: null, history: async () => null }, 'g-stock', BARAKAS_MORNING))!;
const theCountsLine = (content: string) => content.split('\n').find((l) => l.startsWith('[i-count]'))!;

describe('a done on one person\'s word is read, and the record decides whether it still carries a risk (R9-4)', () => {
  it('the prompt says a done on one word keeps a risk where something depends on it, and what would show it', () => {
    expect(THE_RISK_WRITER_PROMPT).toContain('A stage that reads done is only somebody\'s word that it is done. Where a thing rests on that one person\'s word, and a day, money or somebody else\'s work depends on it being true, it still carries a risk: say plainly that it rests only on what was said, with nothing that shows it, and what would show it');
    expect(THE_RISK_WRITER_PROMPT).toContain('It is still never late or missed.');
    expect(THE_RISK_WRITER_PROMPT).not.toContain('An item that is done, or whose risk is over');
    expect(THE_RISK_WRITER_PROMPT).toContain('An item that is done and backed, an item that is done and nothing depends on, and an item whose risk is over with nothing more to lose, have none.');
    expect(THE_TEAM_SENTENCE_PROMPT).toContain('A stage that reads done is only somebody\'s word that it is done: where a day, money or somebody else\'s work depends on it and nothing backs it, it is still at risk');
  });

  it('a plan somebody else made, a promise, or the same person again backs nothing; a document or somebody who saw it does; a wait keeps it open', () => {
    for (const p of [THE_RISK_WRITER_PROMPT, THE_TEAM_SENTENCE_PROMPT]) {
      expect(p).toMatch(/A plan or a day (?:somebody )?set before it happened, a promise of what will happen, or the same person saying it again backs nothing\./);
      expect(p).toContain('who says they saw, checked or used it');
    }
    expect(THE_RISK_WRITER_PROMPT).toContain('a document that shows it, or somebody else in the check-in who says they saw, checked or used it themselves');
    expect(THE_RISK_WRITER_PROMPT).toContain('Where somebody said later that they are still waiting for what would show it, or asked for it, nothing has shown it yet, and the risk stays.');
    /* What somebody else merely said about it is no longer backing on its own (68ec93b9d's line, narrowed to somebody who saw it). */
    expect(THE_RISK_WRITER_PROMPT).not.toContain('or what somebody else in the check-in said or sent about it');
  });

  it('done on one word, with a plan by somebody else: the count is handed over at Done, with nothing filed, beside both plans and her done', async () => {
    const r = await reads({ lines: [HER_PLAN, TOBIS_PLAN, HER_DONE] });
    expect(theCountsLine(r.content)).toContain('[i-count] Kisumu count, office item, at Done, and before that Logged, owned by [p-lerato] Lerato, due Saturday 7 November 2026');
    expect(theCountsLine(r.content)).not.toContain('Filed on it');
    expect(r.content).toContain('- On Wednesday 4 November 2026, [p-tobi] Tobi said: Kisumu goes live 9 Nov after the count.');
    expect(r.content).toContain('- On Monday 9 November 2026, [p-lerato] Lerato said: Kisumu stock count done and loaded into Ledgerline on Saturday. Going live today.');
    expect(r.itemIds.has('i-count')).toBe(true);
    /* The team's reading holds the same item, so the team's sentence can be written for it. */
    expect(r.forTheTeam).toContain('[i-count] Kisumu count, office item, at Done');
  });

  it('done with the count sheet filed: the sheet is handed over on the item', async () => {
    const r = await reads({ lines: [HER_PLAN, TOBIS_PLAN, HER_DONE], filed: [THE_SHEET] });
    expect(theCountsLine(r.content)).toContain('Filed on it: The Kisumu count sheet.');
  });

  it('done with somebody else who checked it: her line is handed over, in her words, after the done', async () => {
    const r = await reads({ lines: [HER_PLAN, TOBIS_PLAN, HER_DONE, IMANI_SAW_IT] });
    expect(r.content).toContain('[p-imani] Imani said: I opened the Kisumu count sheet Lerato loaded into Ledgerline and checked it against the bin cards, and it matches.');
    expect(r.content.indexOf('Kisumu stock count done')).toBeLessThan(r.content.indexOf('I opened the Kisumu count sheet'));
  });

  it('done with somebody else still waiting on the proof: her line and the open wait are both handed over', async () => {
    const r = await reads({ lines: [HER_PLAN, TOBIS_PLAN, HER_DONE, IMANI_WAITS], waits: [THE_WAIT] });
    expect(r.content).toContain('- On Wednesday 11 November 2026, [p-imani] Imani said: Kisumu report next week, I am waiting for the count file from Lerato.');
    expect(r.content).toContain('- [w-count-file] Imani is waiting for the Kisumu count file');
    expect(r.waitIds?.has('w-count-file')).toBe(true);
  });
});

/*
 * WHAT THE MODEL READS ON A DONE ITEM IS KEPT AND SERVED. The lead's sentence below is the real model's, word for word: THE_RISK_WRITER_PROMPT
 * run on 10 December 2026 on this record (her plan, Tobi's plan, Imani's report plan, her done, Imani still waiting, the wait), read on the
 * morning of 12 November. On the four cases it wrote: a risk on the count with nothing filed and Tobi's plan beside it ("the stock count it
 * rests on has not yet been shown by a count sheet or a report"); none on the count with the sheet filed; none with Imani's line that she
 * checked the sheet; and the risk below with Imani still waiting. The team's sentence is the stand-in's. The stand-in gives the same.
 */
const TO_THE_LEAD = 'The Kisumu depot went live on Monday 9 November. You should know this rests on the stock count being done, with nothing yet to show it. The variance report is waiting for the count file.';
const TO_THE_TEAM = 'The Kisumu depot went live on Monday 9 November on the word that the stock count was done, with no count sheet shared yet, and the variance report is waiting for the count file.';
const aModelThatReadsTheCount: any = answeringBothReadings({
  extract: async (_system: string, messages: any[]) => {
    const line = theCountsLine(String(messages[0].content));
    const backed = /Filed on it: The Kisumu count sheet/.test(line) || /checked it against the bin cards/.test(String(messages[0].content));
    return { risks: backed ? [] : [{ item: 'i-count', says_to_the_lead: TO_THE_LEAD, says_to_the_team: TO_THE_TEAM, latest_useful_date: '2026-11-09', rests_on: 'record', who_acts: 'p-lerato', waits: ['w-count-file'] }] };
  },
});

describe('the risk on a done item is kept on it and read by the lead and the person it is on (R9-4)', () => {
  it('kept on the count, though its stage reads Done, and Baraka reads it under his risks', async () => {
    const { prisma, items } = theStockCheckIn({ lines: [HER_PLAN, TOBIS_PLAN, HER_DONE, IMANI_WAITS], waits: [THE_WAIT] });
    expect(await writeTheRisks({ prisma, anthropic: aModelThatReadsTheCount, history: async () => null }, 'g-stock', BARAKAS_MORNING)).toBe(1);
    const kept = theRiskKeptOn(items[0].fields)!;
    expect(kept).toMatchObject({ actBy: '2026-11-09', actsParticipantId: 'p-lerato', aboutWaits: ['w-count-file'] });
    const [barakas] = await theRisksAsThisReaderReadsThem(prisma, 'g-stock', { runsIt: true, participantId: null }, BARAKAS_MORNING);
    expect(barakas.text).toContain(TO_THE_LEAD);
    expect(barakas.text).toContain('Lerato is the one to act on it.');
    const [leratos] = await theRisksAsThisReaderReadsThem(prisma, 'g-stock', { runsIt: false, participantId: 'p-lerato' }, BARAKAS_MORNING);
    expect(leratos.says).toBe(TO_THE_TEAM);
    expect(leratos.text).not.toContain('You should know');
  });

  it('a risk written before the count was marked done, and not written again since, is not served', async () => {
    const { prisma, items } = theStockCheckIn({ lines: [HER_PLAN, TOBIS_PLAN, HER_DONE] });
    items[0].fields[RISK_KEPT] = { key: 'k-old', says: { toTheLead: 'The Kisumu count was due on Saturday 7 November and is not done.', toTheTeam: null }, actBy: '2026-11-07', cost: null, restsOn: null, restsOnShared: true, actsParticipantId: 'p-lerato', writtenOn: '2026-11-08T03:00:00.000Z', writtenWith: 'test' };
    expect(await theRisksAsThisReaderReadsThem(prisma, 'g-stock', { runsIt: true, participantId: null }, BARAKAS_MORNING)).toEqual([]);
    items[0].fields[RISK_KEPT].writtenOn = '2026-11-10T03:00:00.000Z';
    expect(await theRisksAsThisReaderReadsThem(prisma, 'g-stock', { runsIt: true, participantId: null }, BARAKAS_MORNING)).toHaveLength(1);
  });

  it('taken off once the count sheet is filed', async () => {
    const bed = theStockCheckIn({ lines: [HER_PLAN, TOBIS_PLAN, HER_DONE, IMANI_WAITS], waits: [THE_WAIT] });
    await writeTheRisks({ prisma: bed.prisma, anthropic: aModelThatReadsTheCount, history: async () => null }, 'g-stock', BARAKAS_MORNING);
    expect(bed.items[0].fields[RISK_KEPT]).toBeDefined();
    (bed.prisma as any).itemEvidence.findMany = async () => [THE_SHEET];
    expect(await writeTheRisks({ prisma: bed.prisma, anthropic: aModelThatReadsTheCount, history: async () => null }, 'g-stock', BARAKAS_MORNING)).toBe(0);
    expect(bed.items[0].fields[RISK_KEPT]).toBeUndefined();
    expect(await theRisksAsThisReaderReadsThem(bed.prisma, 'g-stock', { runsIt: true, participantId: null }, BARAKAS_MORNING)).toEqual([]);
  });
});
