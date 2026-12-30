import { whatTheRiskWriterReads, writeTheRisks, theRisksAsThisReaderReadsThem, theRiskKeptOn, RISK_KEPT, THE_RISK_WRITER_PROMPT, THE_TEAM_SENTENCE_PROMPT } from './the-risk-writer';
import { SAY_EACH_FACT_AS_THE_RECORD_DOES, type ASaid } from '../account/the-facts-said';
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
 * Now every item is read, done ones too, and the model is told: a document or somebody else who saw, checked or used it backs a thing; a
 * plan, a promise or the same person again does not.
 *
 * Changed 24 December 2026 (one-source plan, step 4, part 1). The writer reads the account as JSON, and how a stage is known is the
 * account's `known` ("their word"), so the prompt's own sentences about a stage that reads done are gone, and the item is read from the
 * account's fields rather than from the writer's own line. The model's sentences point at the facts; the stand-in below writes parts.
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
    groundParticipant: { findMany: async () => PEOPLE },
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
/** The account the writer was handed, as JSON on one line. */
const theAccountGiven = (content: string) => JSON.parse(content.split('\n').find((l) => l.startsWith('{"items"'))!);
const theCountAsGiven = (content: string) => theAccountGiven(content).items.find((i: any) => i.id === 'i-count');

describe('a done on one person\'s word is read, and the record decides whether it still carries a risk (R9-4)', () => {
  it('how a done is known is the account\'s, not a sentence of the prompt\'s, and a done that is backed carries none', () => {
    for (const p of [THE_RISK_WRITER_PROMPT, THE_TEAM_SENTENCE_PROMPT]) {
      expect(p).not.toContain('A stage that reads done is only somebody\'s word');
      expect(p).not.toContain('An item\'s stage is only a reading');
      /* Changed in recording 13, F4: the writer is handed where an item stands and what that rests on as the one sentence the stands fact is said in, with no `known` label beside it (the writer pasted "as shown by a file" into Ngozi's message). */
      expect(p).toContain('(`stands`: where it stands and ');
      expect(p.split(SAY_EACH_FACT_AS_THE_RECORD_DOES)).toHaveLength(2);
    }
    expect(THE_RISK_WRITER_PROMPT).toContain('An item that is done and backed, an item that is done and nothing depends on, and an item whose risk is over with nothing more to lose, have none.');
  });

  it('a plan somebody else made, a promise, or the same person again backs nothing; a document or somebody who saw it does; a wait keeps it open', () => {
    for (const p of [THE_RISK_WRITER_PROMPT, THE_TEAM_SENTENCE_PROMPT]) {
      expect(p).toMatch(/A plan or a day (?:somebody )?set before it happened, a promise of what will happen, or the same person saying it again backs nothing\./);
      expect(p).toContain('who says they saw, checked or used it');
    }
    /* What somebody else merely said about it is no longer backing on its own (68ec93b9d's line, narrowed to somebody who saw it). */
    expect(THE_RISK_WRITER_PROMPT).not.toContain('or what somebody else in the check-in said or sent about it');
  });

  it('done on one word, with a plan by somebody else: the count is handed over as said to be done on her word, with nothing filed, beside both plans and her done', async () => {
    const r = await reads({ lines: [HER_PLAN, TOBIS_PLAN, HER_DONE] });
    expect(theCountAsGiven(r.content)).toMatchObject({
      name: 'Kisumu count', kind: 'office item', stands: "done, as Lerato said, with nothing filed that shows it yet", stoodBefore: ['on record, and nobody has said since that it has moved'],
      owner: '[p-lerato] Lerato', due: 'Kisumu count was due on Saturday 7 November, which has passed', files: [],
    });
    const said = theAccountGiven(r.content).said;
    expect(said).toContainEqual(expect.objectContaining({ by: '[p-tobi] Tobi', on: 'Wednesday 4 November', said: 'Kisumu goes live 9 Nov after the count.' }));
    expect(said).toContainEqual(expect.objectContaining({ by: '[p-lerato] Lerato', on: 'Monday 9 November', said: 'Kisumu stock count done and loaded into Ledgerline on Saturday. Going live today.' }));
    expect(r.itemIds.has('i-count')).toBe(true);
    /* The team's reading holds the same item, as Lerato, whose it is, reads it, so the team's sentence can be written for it. */
    expect(theCountAsGiven(r.forTheTeam)).toMatchObject({ stands: expect.stringMatching(/^done, as .+ said/) });
  });

  it('done with the count sheet filed: the sheet is handed over on the item, by its one name', async () => {
    const r = await reads({ lines: [HER_PLAN, TOBIS_PLAN, HER_DONE], filed: [THE_SHEET] });
    expect(theCountAsGiven(r.content).files.map((f: any) => f.name)).toEqual(['the Kisumu count sheet']);
  });

  it('done with somebody else who checked it: her line is handed over, in her words, after the done', async () => {
    const r = await reads({ lines: [HER_PLAN, TOBIS_PLAN, HER_DONE, IMANI_SAW_IT] });
    const said = theAccountGiven(r.content).said.map((l: any) => l.said);
    expect(said).toContain('I opened the Kisumu count sheet Lerato loaded into Ledgerline and checked it against the bin cards, and it matches.');
    expect(said.indexOf(HER_DONE.text)).toBeLessThan(said.indexOf(IMANI_SAW_IT.text));
  });

  it('done with somebody else still waiting on the proof: her line and the open wait are both handed over', async () => {
    const r = await reads({ lines: [HER_PLAN, TOBIS_PLAN, HER_DONE, IMANI_WAITS], waits: [THE_WAIT] });
    expect(theAccountGiven(r.content).said).toContainEqual(expect.objectContaining({ by: '[p-imani] Imani', on: 'Wednesday 11 November', said: IMANI_WAITS.text }));
    expect(theAccountGiven(r.content).waitsOnNoItem).toContainEqual(expect.objectContaining({ id: 'w-count-file', waiting: '[p-imani] Imani', for: 'the Kisumu count file', open: true }));
    expect(r.waitIds?.has('w-count-file')).toBe(true);
  });
});

/*
 * WHAT THE MODEL READS ON A DONE ITEM IS KEPT AND SERVED. ("Kisumu" is the item's own detail, so the model may say it only as a pointer.) The real model wrote, on 10 December 2026 on this record, "The Kisumu depot went
 * live on Monday 9 November. You should know this rests on the stock count being done, with nothing yet to show it. The variance report is
 * waiting for the count file." Changed 24 December 2026 (one-source plan, step 4): the same sentence, its facts said as pointers to the
 * account, so where the count stands and the wait are filled in when it is read. The stand-in gives it on the same cases as before. Changed
 * again the same day: each sentence is its facts, said by Groundwork, then the writer's own words, so the words around the facts moved after them.
 */
/* Changed 24 December 2026 (one-source plan, step 4, the correction of direction): the stand-in writes each sentence whole, in the record's
   words, as the real writer now does; what each reader reads is unchanged. */
const TO_THE_LEAD: ASaid[] = [
  { about: [], says: 'The depot went live.' },
  { about: [{ fact: 'name', ref: 'i-count' }, { fact: 'stands', ref: 'i-count' }], says: "Kisumu count is done, as Lerato said, with nothing filed that shows it yet. You should know the go-live rests on it." },
  { about: [{ fact: 'wait', ref: 'w-count-file' }], says: 'Imani is waiting for the Kisumu count file. The variance report waits on that file.' },
];
const TO_THE_TEAM: ASaid[] = [{ about: [{ fact: 'stands', ref: 'i-count' }], says: "Kisumu count is done, as Lerato said, with nothing filed that shows it yet. The depot went live on that word." }];
const aModelThatReadsTheCount: any = answeringBothReadings({
  extract: async (_system: string, messages: any[]) => {
    const content = String(messages[0].content);
    const backed = theCountAsGiven(content).files.length > 0 || /checked it against the bin cards/.test(content);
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
    console.log(`WHAT BARAKA READS\n${barakas.text}`);
    /* A holder nobody named is left out of the wait's sentence since 24 December (one-source plan, step 4, part 3), never said as "somebody". */
    expect(barakas.says).toBe('The depot went live. Kisumu count is done, as Lerato said, with nothing filed that shows it yet. You should know the go-live rests on it. Imani is waiting for the Kisumu count file. The variance report waits on that file.');
    expect(barakas.text).toContain('Lerato is the one to act on it.');
    const [leratos] = await theRisksAsThisReaderReadsThem(prisma, 'g-stock', { runsIt: false, participantId: 'p-lerato' }, BARAKAS_MORNING);
    expect(leratos.says).toBe('Kisumu count is done, as Lerato said, with nothing filed that shows it yet. The depot went live on that word.');
    expect(leratos.text).not.toContain('You should know');
  });

  it('a risk written before the count was marked done, and not written again since, is not served', async () => {
    const { prisma, items } = theStockCheckIn({ lines: [HER_PLAN, TOBIS_PLAN, HER_DONE] });
    items[0].fields[RISK_KEPT] = { key: 'k-old', says: { toTheLead: 'The Kisumu count was due on Saturday 7 November and is not done.', toTheTeam: null }, actBy: '2026-11-07', cost: null, restsOn: null, restsOnShared: true, actsParticipantId: 'p-lerato', writtenOn: '2026-11-08T03:00:00.000Z', writtenWith: 'test' };
    expect(await theRisksAsThisReaderReadsThem(prisma, 'g-stock', { runsIt: true, participantId: null }, BARAKAS_MORNING)).toEqual([]);
    items[0].fields[RISK_KEPT].writtenOn = '2026-11-10T03:00:00.000Z';
    expect(await theRisksAsThisReaderReadsThem(prisma, 'g-stock', { runsIt: true, participantId: null }, BARAKAS_MORNING)).toHaveLength(1);
  });

  /* Retest 28, D-02-R28-05: Achieng's Today said the plug heads "have not arrived" from a risk read at 05:00, after the wait for them ended at 05:01. */
  it('a risk read before a wait it is about ended, and not written again since, is not served to anybody', async () => {
    const ENDED = { ...THE_WAIT, status: 'CLEARED', clearedAt: new Date('2026-11-11T13:00:00Z') };
    const { prisma, items } = theStockCheckIn({ lines: [HER_PLAN, TOBIS_PLAN, IMANI_WAITS], waits: [ENDED] });
    items[0].stage = 'Logged';
    items[0].fields[RISK_KEPT] = { key: 'k-old', says: { toTheLead: 'Imani is still waiting for the Kisumu count file.', toTheTeam: 'Imani is still waiting for the Kisumu count file.' }, actBy: '2026-11-12', cost: null, restsOn: null, restsOnShared: true, actsParticipantId: 'p-lerato', aboutWaits: ['w-count-file'], writtenOn: '2026-11-11T12:59:00.000Z', writtenWith: 'test' };
    expect(await theRisksAsThisReaderReadsThem(prisma, 'g-stock', { runsIt: true, participantId: null }, BARAKAS_MORNING)).toEqual([]);
    expect(await theRisksAsThisReaderReadsThem(prisma, 'g-stock', { runsIt: false, participantId: 'p-lerato' }, BARAKAS_MORNING)).toEqual([]);
    /* Read after the wait ended, the writer knew it had: served. */
    items[0].fields[RISK_KEPT].writtenOn = '2026-11-11T13:01:00.000Z';
    expect((await theRisksAsThisReaderReadsThem(prisma, 'g-stock', { runsIt: true, participantId: null }, BARAKAS_MORNING)).map((r) => r.says)).toEqual(['Imani is still waiting for the Kisumu count file.']);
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
