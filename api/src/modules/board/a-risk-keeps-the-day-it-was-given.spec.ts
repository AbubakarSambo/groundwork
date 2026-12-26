import { writeTheRisks, whatTheRiskWriterReads, theRiskKeptOn, theRisksAsThisReaderReadsThem, onlyTheRisksThatHold, THE_RISK_WRITER_PROMPT, THE_RISK_WRITER_SCHEMA } from './the-risk-writer';
import { answeringBothReadings } from './the-risk-writers-two-readings.stand-in';
import { aModelWhoseCheckFindsNothing } from '../account/the-writers-check.stand-in';

/**
 * A RISK KEEPS THE LATEST USEFUL DAY IT WAS FIRST GIVEN (Msingi round 9, R9-14).
 *
 * The Nakuru cold room's risk (gw_sweep_msingi_r9, "Cold room is a bit warm, 9 to 11") was rewritten each morning, and each rewrite read the
 * record against a new today and gave today: Baraka's emails and WhatsApp said its latest useful day was Wednesday 11 November, then
 * Thursday 12, Friday 13 and Saturday 14, so it never passed. Now the day kept with the risk is its one source: the model is shown it and
 * told to keep it, and the code keeps it unless the model names, in day_moved_by, the new thing on the record that moved it.
 */

const BARAKA = 'u-baraka';
const PEOPLE = [
  { id: 'p-baraka', userId: BARAKA, nameGiven: null, leftAt: null, managingOnly: true, partyType: null, createdAt: new Date('2026-11-01T00:00:00Z'), user: { firstName: 'Baraka' } },
  { id: 'p-imani', userId: 'u-imani', nameGiven: null, leftAt: null, managingOnly: false, partyType: null, createdAt: new Date('2026-11-01T00:00:00Z'), user: { firstName: 'Imani' } },
];
/* Changed 24 December 2026 (one-source plan, step 4): the model's sentence holds no fact of the account in its own words (the depot is the
   item's own detail, and a figure or a day is said only as a pointer), so it is kept, and read, as it is here. */
const SAID = 'The cold room has stayed warm since the weekend, and the dairy stock in it could spoil unless the cooling unit is repaired or the stock is moved.';
const SAYS = [{ about: [], says: SAID }]; /* Changed again the same day: a sentence the model writes is its facts and its own words. */

function theNakuruCheckIn() {
  const items: any[] = [{ id: 'i-cold', kind: 'office item', name: 'Cold room is a bit warm, 9 to 11', stage: 'Logged', dueAt: null, ownerParticipantId: 'p-imani', sourceEntryId: null, fields: { 'Business unit': 'Nakuru' } }];
  const tables: Record<string, any> = {
    ground: { findUnique: async () => ({ id: 'g-stock', label: 'Ledgerline stock system move', organizationId: 'org-msingi', initiatorId: BARAKA, brief: 'Move all four depots to Ledgerline.', whatACompleteAnswerHolds: null, whoSeesTargets: 'THEIR_OWN', scenario: null, peersVisibleToEachOther: true, participants: PEOPLE }) },
    workItem: {
      findMany: async () => items,
      findUnique: async ({ where }: any) => items.find((i) => i.id === where.id) ?? null,
      update: async ({ where, data }: any) => { const i = items.find((x) => x.id === where.id)!; i.fields = data.fields; return i; },
    },
    organization: { findUnique: async () => ({ timeZone: 'Africa/Nairobi' }) },
  };
  const prisma: any = new Proxy(tables, {
    get: (t, model: string) => t[model] ?? new Proxy({}, { get: (_x, method: string) => async () => (/^findMany|groupBy/.test(method) ? [] : /count/.test(method) ? 0 : null) }),
  });
  return { prisma, items };
}

/* As the model did in round 9: each morning it gives today as the latest useful day, and names no new thing. */
const seen: string[] = [];
const aModelThatGivesToday = (moved?: { day: string; by: string }): any => answeringBothReadings({
  extract: async (_system: string, messages: any[]) => {
    const content = String(messages[0].content);
    seen.push(content);
    const today = /TODAY: (\d{4}-\d{2}-\d{2})/.exec(content)![1];
    return { risks: [{ item: 'i-cold', says_to_the_lead: SAYS, says_to_the_team: SAYS, latest_useful_date: moved?.day ?? today, day_moved_by: moved?.by ?? '', rests_on: 'record', who_acts: 'p-imani' }] };
  },
});
const morning = (d: string) => new Date(`${d}T03:00:00Z`);

describe('a risk keeps the latest useful day it was first given (R9-14)', () => {
  it('the prompt and the schema say the kept day stands, and only a new thing on the record moves it', () => {
    expect(THE_RISK_WRITER_PROMPT).toContain('Where an item shows the latest useful day its risk was kept with, give that same day: the passing of days never moves it, and a day that has passed stays the day it passed, never today.');
    expect(THE_RISK_WRITER_PROMPT).toContain('- day_moved_by: only where you moved a day kept with an item\'s risk, the new thing on the record that moved it');
    expect(THE_RISK_WRITER_SCHEMA.input_schema.properties.risks.items.properties).toHaveProperty('day_moved_by');
  });

  it('rewrites on Thursday, Friday and Saturday keep Wednesday 11 November, and the model is shown the kept day', async () => {
    const { prisma, items } = theNakuruCheckIn();
    seen.length = 0;
    for (const d of ['2026-11-11', '2026-11-12', '2026-11-13', '2026-11-14']) {
      await writeTheRisks({ prisma, anthropic: aModelWhoseCheckFindsNothing(aModelThatGivesToday()), history: async () => null }, 'g-stock', morning(d));
      expect(theRiskKeptOn(items[0].fields)!.actBy).toBe('2026-11-11');
    }
    expect(seen[0]).not.toContain('itsRiskWasKeptWithTheLatestUsefulDay');
    expect(seen[3]).toContain('"itsRiskWasKeptWithTheLatestUsefulDay":"Wednesday 11 November"');
  });

  it('a passed day reads as passed, to the lead and to the person it is on', async () => {
    const { prisma } = theNakuruCheckIn();
    for (const d of ['2026-11-11', '2026-11-14']) await writeTheRisks({ prisma, anthropic: aModelWhoseCheckFindsNothing(aModelThatGivesToday()), history: async () => null }, 'g-stock', morning(d));
    const [barakas] = await theRisksAsThisReaderReadsThem(prisma, 'g-stock', { runsIt: true, participantId: null }, morning('2026-11-14'));
    expect(barakas.text).toBe(`${SAID} The latest useful day to act was Wednesday 11 November, so it needs acting on now. Imani is the one to act on it.`);
    const [imanis] = await theRisksAsThisReaderReadsThem(prisma, 'g-stock', { runsIt: false, participantId: 'p-imani' }, morning('2026-11-14'));
    expect(imanis.text).toBe(`${SAID} The latest useful day to act was Wednesday 11 November, so it needs acting on now. It is yours to act on.`);
    expect(barakas.text).not.toMatch(/Today, Saturday 14 November/);
  });

  /*
   * AND WHAT IT SAID WAS AT STAKE (recording 18, F2.6). Tunde's spare parts risk was kept with Thursday 7 January, the last day of free storage
   * at Apapa, and Tuesday's and Wednesday's lists said the demurrage from Friday. On Thursday, after his "approved", the rewrite kept the day
   * and said only that no approval letter was filed: the writer was told the day, never what the day was for.
   */
  it('the next write is shown what the kept risk said was at stake, and told it stands until the record ends it', async () => {
    const { prisma } = theNakuruCheckIn();
    seen.length = 0;
    const withAShortLine: any = answeringBothReadings({ extract: async (_s: string, messages: any[]) => {
      seen.push(String(messages[0].content));
      return { risks: [{ item: 'i-cold', says_to_the_lead: SAYS, says_to_the_team: SAYS, in_short: 'The dairy in the Nakuru cold room could spoil by 2026-11-11.', latest_useful_date: '2026-11-11', rests_on: 'record', who_acts: 'p-imani' }] };
    } });
    for (const d of ['2026-11-11', '2026-11-12']) await writeTheRisks({ prisma, anthropic: aModelWhoseCheckFindsNothing(withAShortLine), history: async () => null }, 'g-stock', morning(d));
    expect(seen[0]).not.toContain('whatItsRiskSaidWasAtStake');
    expect(seen[1]).toContain('"whatItsRiskSaidWasAtStake":"The dairy in the Nakuru cold room could spoil by Wednesday 11 November."');
    expect(THE_RISK_WRITER_PROMPT).toContain('Where an item shows what its risk said was at stake, that is still at stake, and is said, until something new on the record ends it');
  });

  it('a new thing on the record that changes the deadline moves it', async () => {
    const { prisma, items } = theNakuruCheckIn();
    await writeTheRisks({ prisma, anthropic: aModelWhoseCheckFindsNothing(aModelThatGivesToday()), history: async () => null }, 'g-stock', morning('2026-11-11'));
    await writeTheRisks({ prisma, anthropic: aModelWhoseCheckFindsNothing(aModelThatGivesToday({ day: '2026-11-17', by: 'the stock was moved to the Kisumu cold room until the repair on Tuesday 17 November' })), history: async () => null }, 'g-stock', morning('2026-11-12'));
    expect(theRiskKeptOn(items[0].fields)!.actBy).toBe('2026-11-17');
  });

  it('a risk written for the first time takes the day the model gives', () => {
    const reading = { itemIds: new Set(['i-cold']), people: new Set(['p-imani']), rules: new Map(), items: [{ id: 'i-cold', fields: {} }] };
    const held = onlyTheRisksThatHold([{ item: 'i-cold', says_to_the_lead: SAYS, latest_useful_date: '2026-11-11', rests_on: 'record', who_acts: 'p-imani' }], reading, morning('2026-11-11'));
    expect(held.get('i-cold')!.actBy).toBe('2026-11-11');
  });

  it('the reading hands no kept day for an item with no risk', async () => {
    const r = (await whatTheRiskWriterReads({ prisma: theNakuruCheckIn().prisma, anthropic: null, history: async () => null }, 'g-stock', morning('2026-11-11')))!;
    expect(r.content).not.toContain('itsRiskWasKeptWithTheLatestUsefulDay');
  });
});
