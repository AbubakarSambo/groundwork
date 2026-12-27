import { readFileSync } from 'fs';
import { join } from 'path';
import { whatTheRiskWriterReads, THE_RISK_WRITER_PROMPT, THE_TEAM_SENTENCE_PROMPT } from './the-risk-writer';

/**
 * WHAT BACKS A SPEND LINE IS READ FROM THE WHOLE RECORD (Msingi round 8, R8-3 and U-F; fix plan before round 9, group B).
 *
 * Baraka was told about ten times, on Today, the spend board, his mornings and in Ask, that "no receipt or note was filed" for the
 * KES 84,000 compressor and the KES 58,000 reefer standby at Nakuru. Fatuma's week 3 email said "Heavy one because of Nakuru: the reefer
 * standby and the compressor", and her sheet gives each supplier and its reference (BR-3308, KCH-1192). The writer was handed each item
 * with "Nothing is filed on it." written by code, from what was attached to that one item, and the sheet itself was left out because it
 * was filed on the week's spend. So the model said what the code had counted.
 *
 * Now nothing in code says an item has nothing behind it. The model is handed what Fatuma said, and every document the lead may read with
 * the items it is filed on, and it judges what backs each line from the whole record.
 */

const PACK = JSON.parse(readFileSync(join(__dirname, '../../../../tests/second-org/pack/manifest.json'), 'utf8'));
const FATUMAS_EMAIL = String(PACK.events.find((e: any) => e.id === 'w03-spend-01').text);

const BARAKA = 'u-baraka';
const PEOPLE = [
  { id: 'p-baraka', userId: BARAKA, nameGiven: null, leftAt: null, managingOnly: true, user: { firstName: 'Baraka' } },
  { id: 'p-fatuma', userId: 'u-fatuma', nameGiven: null, leftAt: null, managingOnly: false, user: { firstName: 'Fatuma' } },
];

/* Her sheet, as its rows read (tests/second-org/pack/week-03/spend/spend-w03.xlsx). */
const THE_SHEET = [
  'MSINGI FOODS (TEST) - DEPOT SPEND, WEEK 3 (16/11/2026 to 22/11/2026). Prepared by Fatuma Bello, Finance officer.',
  'Date | Depot | Payee | Description | Ref | Amount (KES)',
  '16/11/2026 | Nakuru | Kifaru Cold Haulage (TEST) | Reefer truck on standby two days, emergency cold storage | KCH-1192 | 58000',
  '17/11/2026 | Nakuru | Baridi Refrigeration (TEST) | Cold room compressor, parts and labour | BR-3308 | 84000',
  'Total this week 372700',
].join('\n');

const ITEMS = [
  { id: 'i-week3', kind: 'spend', name: 'Week 3 depot spend', stage: 'Logged', dueAt: null, ownerParticipantId: 'p-fatuma', sourceEntryId: null, fields: { Total: 'KES 372,700' } },
  { id: 'i-compressor', kind: 'spend', name: 'Nakuru cold room compressor', stage: 'Logged', dueAt: null, ownerParticipantId: 'p-fatuma', sourceEntryId: null, fields: { Amount: 'KES 84,000' } },
  { id: 'i-reefer', kind: 'spend', name: 'Nakuru reefer standby', stage: 'Logged', dueAt: null, ownerParticipantId: 'p-fatuma', sourceEntryId: null, fields: { Amount: 'KES 58,000' } },
];

function theSpendCheckIn() {
  const tables: Record<string, any> = {
    ground: {
      findUnique: async () => ({ id: 'g-spend', label: "Depots' spend", organizationId: 'org-msingi', initiatorId: BARAKA, brief: 'Keep the depots inside the November budget.', whatACompleteAnswerHolds: null, whoSeesTargets: 'THEIR_OWN', participants: PEOPLE }),
    },
    workItem: { findMany: async () => ITEMS },
    recordEntry: {
      findMany: async () => [{
        id: 'e-fatuma', participantId: 'p-fatuma', text: FATUMAS_EMAIL, type: 'PROGRESS', aboutParticipantId: null, standing: null, disputedAt: null,
        createdAt: new Date('2026-11-20T12:50:00Z'), checkIn: { completedAt: new Date('2026-11-20T13:00:00Z') },
      }],
    },
    groundContextItem: {
      findMany: async () => [{ id: 'rule-1', kind: 'WAY_OF_WORKING', text: 'Each Friday the weekly depot spend includes the receipts or notes behind anything unusual.', saidAs: null, audience: 'EVERYONE' }],
    },
    groundDocument: {
      findMany: async () => [{ id: 'd-sheet', fileName: 'spend-w03.xlsx', participantId: 'p-fatuma', visibility: 'OPEN', holds: { called: 'spend-w03.xlsx' }, synthesis: null, content: THE_SHEET, createdAt: new Date('2026-11-20T12:50:00Z') }],
    },
    itemEvidence: {
      /* The sheet is filed on the week's spend, and on nothing else. */
      /* One filing, as the one owner of proof reads filings (theFilingsOnItems) for both the documents sent and the items. */
      findMany: async () => [{ documentId: 'd-sheet', workItemId: 'i-week3', readAs: 'The week 3 depot spend sheet', countsAs: null }],
    },
    organization: { findUnique: async () => ({ timeZone: 'Africa/Nairobi' }) },
  };
  return new Proxy(tables, {
    get: (t, model: string) => t[model] ?? new Proxy({}, { get: (_x, method: string) => async () => (/^findMany|groupBy/.test(method) ? [] : /count/.test(method) ? 0 : null) }),
  }) as any;
}

describe("Fatuma's week 3 spend, as the risk writer is handed it on Monday 23 November", () => {
  const read = () => whatTheRiskWriterReads({ prisma: theSpendCheckIn(), anthropic: null, history: async () => null }, 'g-spend', new Date('2026-11-23T03:00:00Z'));

  /* Changed 24 December 2026 (one-source plan, step 4, part 1): the writer reads the account as JSON, so each item is an entry with its files. */
  const theItemsGiven = (content: string) => JSON.parse(content.split('\n').find((l) => l.startsWith('{"items"'))!).items;
  it('no line of the record says, in code, that nothing is filed behind the compressor or the reefer', async () => {
    const reading = (await read())!;
    for (const id of ['i-compressor', 'i-reefer']) {
      const item = theItemsGiven(reading.content).find((i: any) => i.id === id);
      expect(item).toBeDefined();
      expect(JSON.stringify(item)).not.toMatch(/nothing is filed|no receipt|no note/i);
    }
    expect(reading.content).not.toMatch(/Nothing is filed on it/);
    expect(reading.forTheTeam).not.toMatch(/Nothing is filed on it/);
  });

  it('her own note is handed over with its day, and her sheet with each supplier reference and the item it is filed on', async () => {
    const reading = (await read())!;
    const said = JSON.parse(reading.content.split('\n').find((l) => l.startsWith('{"items"'))!).said;
    expect(said).toContainEqual(expect.objectContaining({ by: '[p-fatuma] Fatuma', on: 'Friday 20 November', said: expect.stringContaining('Hi Baraka, Week 3 is KES 372,700. Heavy one because of Nakuru: the reefer standby and the compressor.') }));
    /* The sheet is named on the item it is filed on, by the account, and what it says is listed by the same id. */
    expect(theItemsGiven(reading.content).find((i: any) => i.id === 'i-week3').files).toContainEqual(expect.objectContaining({ id: 'd-sheet' }));
    const sheet = reading.content.split('\n').find((l) => l.startsWith('- [d-sheet]'))!;
    console.log(`WHAT THE MODEL IS HANDED FOR THE SHEET: ${sheet.slice(0, 400)}`);
    expect(sheet).toContain('BR-3308');
    expect(sheet).toContain('KCH-1192');
    /* The lead's rule is there, so the model weighs it against what she gave. */
    expect(reading.content).toContain('Each Friday the weekly depot spend includes the receipts or notes behind anything unusual.');
  });

  it('the model is told what backs a line can be anywhere on the record, and a note in her own words is the note the rule asks for', () => {
    expect(THE_RISK_WRITER_PROMPT).toContain('What backs a thing can be anywhere on the record, not only filed on its own item');
    expect(THE_RISK_WRITER_PROMPT).toContain('a note in the person\'s own words, or a reference on the sheet, is that note: say something is missing only where nothing on the record gives it.');
    expect(THE_TEAM_SENTENCE_PROMPT).toContain('Say something is missing only where nothing you are given holds it.');
  });
});
