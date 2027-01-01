import { ANSWER_FROM_THE_DOCUMENTS_PROMPT, answerFromTheDocuments, theFiguresThatCannotBeChecked } from './a-question-is-answered-from-the-documents';
import { aModelWhoseCheckFindsNothing } from '../account/the-writers-check.stand-in';

/**
 * AN ANSWER IS NEVER WITHHELD FOR ONE FIGURE (Msingi round 3, A-new, 27 November 2026). Baraka asked what the depots had spent in November,
 * whether he had to do anything about the StockPro licence, and what the Nakuru cold room cost, and each time read only "I could not check one
 * of the figures in my answer against the record, so I have not given it." The model had read the sheets and the letter. The check threw the
 * whole answer away whenever a figure was not word for word in the record, unless it was the sum or product of exactly two held figures: so a
 * month's total over four sheets, a saving worked out by taking one figure from another, or a cost made of three lines lost a right answer.
 *
 * The model now says, in its workings, which record figures each worked-out figure comes from and how, and the check holds it to that. A part
 * whose figure still cannot be checked is left out alone, and the answer names the figure. The figures below are the pack's own (Msingi Foods,
 * made up), as the product reads a workbook: each sheet as CSV.
 */
const SHEET = (week: number, rows: string) => `--- Sheet: Week ${week} ---\n${rows}`;
const SPEND_W01 = SHEET(1, `"MSINGI FOODS (TEST) - DEPOT SPEND, WEEK 1 (02/11/2026 to 08/11/2026)",,,,,
Date,Depot,Payee,Description,Ref,Amount (KES)
02/11/2026,Nairobi,Total Kenya (TEST),Delivery van fuel,FV-1101,"42,300"
02/11/2026,Nakuru,Kifaru Cold Haulage (TEST),Reefer trip Nairobi to Nakuru,KCH-1171,"27,600"
03/11/2026,Kisumu,Lakeside Pallets (TEST),60 pallets,LP-0442,"54,000"
04/11/2026,Mombasa,Coastline Security (TEST),"Night guard, 1 to 15 Nov",CS-2290,"38,500"
04/11/2026,Nairobi,Casual loaders,"Six loaders, six days",CL-W45,"46,800"
05/11/2026,Nakuru,Rift Electricals (TEST),Label printer ribbons,RE-118,"9,650"
06/11/2026,Kisumu,Kifaru Cold Haulage (TEST),Trip Nairobi to Kisumu,KCH-1176,"41,200"
06/11/2026,Nairobi,Kenya Power (TEST),Depot electricity tokens,KP-88213,"26,900"
,,,Total this week,,"286,950"
,,,November depot budget,,"1,600,000"
,,,Spent before this week (from my earlier sheets),,0
,,,Spent to date,,"286,950"
,,,Remaining,,"1,313,050"`);
const SPEND_W02 = SHEET(2, `"MSINGI FOODS (TEST) - DEPOT SPEND, WEEK 2 (09/11/2026 to 15/11/2026)",,,,,
Date,Depot,Payee,Description,Ref,Amount (KES)
09/11/2026,Kisumu,Casual counters,"Stock count, Saturday 7 Nov",CC-W46,"33,600"
10/11/2026,Nakuru,Kifaru Cold Haulage (TEST),Reefer trip Nairobi to Nakuru (truck KDA 412X),KCH-1184,"27,600"
10/11/2026,Nakuru,Kifaru Cold Haulage (TEST),Reefer trip Nairobi to Nakuru (truck KDC 088M),KCH-1185,"27,600"
11/11/2026,Nairobi,Total Kenya (TEST),Delivery van fuel,FV-1109,"39,850"
11/11/2026,Kisumu,Lakeside Hotel (TEST),"Two Ledgerline trainers, three nights",LH-2209,"37,800"
11/11/2026,Mombasa,Coast Clearing Agents (TEST),"Port storage, scanner consignment",CCA-771,"18,400"
12/11/2026,Nakuru,Rift Electricals (TEST),Cold room door seal,RE-124,"12,750"
12/11/2026,Nairobi,Casual loaders,"Six loaders, six days",CL-W46,"46,800"
13/11/2026,Kisumu,Lakeside Pallets (TEST),35 pallets,LP-0451,"31,500"
13/11/2026,Nairobi,Kenya Power (TEST),Depot electricity tokens,KP-88377,"24,700"
13/11/2026,Mombasa,Bandari Forklift Hire (TEST),"Forklift hire, four days",BFH-0093,"38,750"
,,,Total this week,,"300,600"
,,,November depot budget,,"1,600,000"
,,,Spent before this week (from my earlier sheets),,"286,950"
,,,Spent to date,,"587,550"
,,,Remaining,,"1,012,450"`);
const SPEND_W03 = SHEET(3, `"MSINGI FOODS (TEST) - DEPOT SPEND, WEEK 3 (16/11/2026 to 22/11/2026)",,,,,
Date,Depot,Payee,Description,Ref,Amount (KES)
16/11/2026,Nakuru,Kifaru Cold Haulage (TEST),"Reefer truck on standby two days, emergency cold storage",KCH-1192,"58,000"
17/11/2026,Nakuru,Baridi Refrigeration (TEST),"Cold room compressor, parts and labour",BR-3308,"84,000"
17/11/2026,Nairobi,Total Kenya (TEST),Delivery van fuel,FV-1117,"41,600"
18/11/2026,Nairobi,Casual loaders,"Six loaders, six days",CL-W47,"46,800"
18/11/2026,Mombasa,Coast Clearing Agents (TEST),Port storage and standards inspection fee,CCA-779,"22,300"
19/11/2026,Kisumu,Kifaru Cold Haulage (TEST),Trip Nairobi to Kisumu,KCH-1196,"41,200"
19/11/2026,Mombasa,Coastline Security (TEST),"Night guard, 16 to 30 Nov",CS-2305,"38,500"
20/11/2026,Nairobi,Kenya Power (TEST),Depot electricity tokens,KP-88519,"25,400"
20/11/2026,Nakuru,Rift Electricals (TEST),Temperature data logger for the cold room,RE-131,"14,900"
,,,Total this week,,"372,700"
,,,November depot budget,,"1,600,000"
,,,Spent before this week (from my earlier sheets),,"587,550"
,,,Spent to date,,"960,250"
,,,Remaining,,"639,750"`);
const SPEND_W04 = SHEET(4, `"MSINGI FOODS (TEST) - DEPOT SPEND, WEEK 4 (23/11/2026 to 29/11/2026)",,,,,
Date,Depot,Payee,Description,Ref,Amount (KES)
23/11/2026,Mombasa,Coast Clearing Agents (TEST),Release and transport of scanners,CCA-786,"16,800"
23/11/2026,Nairobi,Total Kenya (TEST),Delivery van fuel,FV-1125,"40,900"
24/11/2026,Nakuru,County Government of Nakuru (TEST),Annual food premises inspection fee,NCG-INS-5521,"7,500"
25/11/2026,Nairobi,Casual loaders,"Six loaders, six days",CL-W48,"46,800"
25/11/2026,Kisumu,Casual counters,"Recount, Saturday 21 Nov",CC-W47,"16,800"
26/11/2026,Nakuru,Kifaru Cold Haulage (TEST),Reefer trip Nairobi to Nakuru,KCH-1203,"27,600"
27/11/2026,Kisumu,Lakeside Pallets (TEST),30 pallets,LP-0460,"27,000"
27/11/2026,Nairobi,Kenya Power (TEST),Depot electricity tokens,KP-88664,"25,100"
,,,Total this week,,"208,500"
,,,November depot budget,,"1,600,000"
,,,Spent before this week (from my earlier sheets),,"960,250"
,,,Spent to date,,"1,168,750"
,,,Remaining,,"431,250"`);
const RENEWAL_NOTICE = 'Sokoware Ltd (TEST). StockPro licence SP-MSF-0412, renewal notice. Your licence runs until 30 November 2026. It renews automatically on 1 December 2026 for 12 months at KES 1,180,000, for all depots, unless you give us written notice by 5 pm on Friday 20 November 2026.';
const RENEWAL_CONFIRMED = 'Dear Mr Mutua, As we did not receive notice by 20 November, your StockPro licence renews on 1 December 2026 for twelve months. Our invoice for KES 1,180,000 will follow. If you need only a short bridge while you finish moving depots, we can instead offer a one-off 30-day extension at KES 155,000, if you ask in writing by 30 November.';
const COLD_ROOM = [
  'Tobi Adeyemi, 16 November: Nakuru cold room compressor failed overnight, room is at 14. I am on my way. Kito is moving the dairy into a Kifaru reefer.',
  'Imani Hassan, 19 November: Nakuru write-off is KES 212,400, 1,416 cartons of yoghurt and mala. Destroyed yesterday with the county officer there.',
  'Kito Dube, 24 November: County inspection done, we passed. They want the temperature written twice a day from now.',
].join('\n');

const BARAKA = { organizationId: 'org-msingi', userId: 'u-baraka', groundId: 'g-spend' };
const DOCS = [
  { fileName: 'spend-w01.xlsx', content: SPEND_W01 },
  { fileName: 'spend-w02.xlsx', content: SPEND_W02 },
  { fileName: 'spend-w03.xlsx', content: SPEND_W03 },
  { fileName: 'spend-w04.xlsx', content: SPEND_W04 },
  { fileName: 'sokoware-renewal-notice.pdf', content: RENEWAL_NOTICE },
  { fileName: 'the email from Sokoware of 23 November', content: RENEWAL_CONFIRMED },
  { fileName: 'what the stock team said about the cold room', content: COLD_ROOM },
];
/* Baraka runs the check-in, so every file in it is his to open. */
const prisma = {
  ground: { findMany: jest.fn(async () => [{ id: 'g-spend', initiatorId: 'u-baraka', participants: [] }]) },
  groundDocument: { findMany: jest.fn(async () => DOCS.map((d) => ({ ...d, visibility: 'OPEN', participantId: null }))) },
};
/* The model's answer is given; what is checked is what the product lets Baraka read of it. */
const asks = (read: any, question: string) => answerFromTheDocuments({ prisma, engine: aModelWhoseCheckFindsNothing({ extract: jest.fn(async () => ({ found: true, ...read })) }) }, { ...BARAKA, question });

const Q1 = 'What have the depots spent in November so far, and how much of the budget is left?';
const Q1_READ = {
  lead: 'The depots have spent KES 1,207,500 in November so far, so KES 392,500 of the KES 1,600,000 budget is left.',
  points: [
    'Fatuma’s sheets say KES 1,168,750, because the week 2 total of KES 300,600 leaves out the KES 38,750 forklift hire, so week 2 is really KES 339,350.',
    'The biggest single costs were the Nakuru cold room compressor at KES 84,000 and the reefer standby at KES 58,000, in spend-w03.xlsx.',
  ],
  offer: 'I can go through each week’s lines, one by one.',
  workings: [
    { figure: 'KES 1,207,500', from: ['KES 286,950', 'KES 339,350', 'KES 372,700', 'KES 208,500'], by: 'adding' },
    { figure: 'KES 339,350', from: ['KES 300,600', 'KES 38,750'], by: 'adding' },
    { figure: 'KES 392,500', from: ['KES 1,600,000', 'KES 1,207,500'], by: 'taking away' },
  ],
};
const Q3 = 'Do I need to do anything about the StockPro licence?';
const Q3_READ = {
  lead: 'Yes, StockPro renews on 1 December for twelve months at KES 1,180,000, because nobody gave notice by 20 November.',
  points: [
    'Sokoware will take a one-off 30-day extension at KES 155,000 instead, if you ask in writing by 30 November, as their email of 23 November says.',
    'That saves KES 1,025,000 against the full renewal, and it covers Mombasa until its move on 4 December.',
  ],
  offer: '',
  workings: [{ figure: 'KES 1,025,000', from: ['KES 1,180,000', 'KES 155,000'], by: 'taking away' }],
};
const Q5 = 'Is the Nakuru cold room sorted, and what did it cost us in the end?';
const Q5_READ = {
  lead: 'Yes, the Nakuru cold room is sorted, and it cost KES 354,400 in the end.',
  points: [
    'The compressor was replaced on 17 November, and the county inspection on 24 November was passed.',
    'The KES 354,400 is the KES 212,400 write-off, the KES 58,000 reefer standby and the KES 84,000 compressor, and the KES 14,900 data logger came on top.',
  ],
  offer: '',
  workings: [{ figure: 'KES 354,400', from: ['KES 212,400', 'KES 58,000', 'KES 84,000'], by: 'adding' }],
};

/* Changed 26 December 2026 (recording 18, F3.7): each point is a paragraph of its own. */
describe('what Baraka reads (Msingi round 3, Q1, Q3 and Q5)', () => {
  it('Q1: the month’s spend over four sheets, KES 1,207,500, and what is left of the budget', async () => {
    expect(await asks(Q1_READ, Q1)).toBe([
      'The depots have spent KES 1,207,500 in November so far, so KES 392,500 of the KES 1,600,000 budget is left.',
      'Fatuma’s sheets say KES 1,168,750, because the week 2 total of KES 300,600 leaves out the KES 38,750 forklift hire, so week 2 is really KES 339,350.\n\nThe biggest single costs were the Nakuru cold room compressor at KES 84,000 and the reefer standby at KES 58,000, in spend-w03.xlsx.',
      'I can go through each week’s lines, one by one.',
    ].join('\n\n'));
  });

  it('Q3: StockPro renews for KES 1,180,000 because no notice was given by 20 November, and the extension saves KES 1,025,000', async () => {
    expect(await asks(Q3_READ, Q3)).toBe([
      'Yes, StockPro renews on 1 December for twelve months at KES 1,180,000, because nobody gave notice by 20 November.',
      'Sokoware will take a one-off 30-day extension at KES 155,000 instead, if you ask in writing by 30 November, as their email of 23 November says.\n\nThat saves KES 1,025,000 against the full renewal, and it covers Mombasa until its move on 4 December.',
    ].join('\n\n'));
  });

  it('Q5: the cold room cost, KES 354,400 from three lines on two records', async () => {
    expect(await asks(Q5_READ, Q5)).toBe([
      'Yes, the Nakuru cold room is sorted, and it cost KES 354,400 in the end.',
      'The compressor was replaced on 17 November, and the county inspection on 24 November was passed.\n\nThe KES 354,400 is the KES 212,400 write-off, the KES 58,000 reefer standby and the KES 84,000 compressor, and the KES 14,900 data logger came on top.',
    ].join('\n\n'));
  });

  it('none of the three is withheld any more', async () => {
    for (const [read, q] of [[Q1_READ, Q1], [Q3_READ, Q3], [Q5_READ, Q5]] as const) {
      expect(await asks(read, q)).not.toMatch(/I could not check/);
    }
  });
});

/*
 * CHANGED for R11-14 (channels month, run 11). Faith asked about meter readings and read first "I could not check some figures in my answer
 * against the record, so I have left out the part that gives them.", then "That sheet from Monday 25 January ...", pointing at a lead that
 * was gone. A person never reads about Groundwork's own checks. The model is asked once to write the answer again without the figure; what
 * still cannot be carried is left out with no word about it, and the answer reads whole. These cases were "left out alone, and named".
 */
describe('a figure that cannot be checked is never said, and never talked about', () => {
  it('a made-up figure is still not given: its point goes, the StockPro answer stays, and nothing is said about it', async () => {
    const said = await asks({ ...Q3_READ, points: [...Q3_READ.points, 'Sokoware also charges a late fee of KES 45,000.'] }, Q3);
    expect(said).toBe([
      'Yes, StockPro renews on 1 December for twelve months at KES 1,180,000, because nobody gave notice by 20 November.',
      'Sokoware will take a one-off 30-day extension at KES 155,000 instead, if you ask in writing by 30 November, as their email of 23 November says.\n\nThat saves KES 1,025,000 against the full renewal, and it covers Mombasa until its move on 4 December.',
    ].join('\n\n'));
    expect(said).not.toMatch(/late fee|could not check|left out/);
  });

  it('a working whose sum does not come out is a made-up figure too: the lead goes, and the first part that holds leads', async () => {
    const wrong = { ...Q5_READ, lead: 'Yes, the Nakuru cold room is sorted, and it cost KES 369,300 in the end.', workings: [{ figure: 'KES 369,300', from: ['KES 212,400', 'KES 58,000', 'KES 84,000'], by: 'adding' }] };
    const said = await asks(wrong, Q5);
    expect(said.split('\n\n')[0]).toBe('The compressor was replaced on 17 November, and the county inspection on 24 November was passed.');
    expect(said).not.toMatch(/it cost KES 369,300|could not check|left out/);
  });

  it('a total given with no working is left out, and only what rests on it goes with it', async () => {
    const said = await asks({ ...Q1_READ, workings: [] }, Q1);
    expect(said.split('\n\n')[0]).toBe('The biggest single costs were the Nakuru cold room compressor at KES 84,000 and the reefer standby at KES 58,000, in spend-w03.xlsx.');
    expect(said).not.toMatch(/have spent KES 1,207,500|could not check|left out/);
  });

  it('an answer whose only figure is made up is not given, and he reads plainly what the record does not hold', async () => {
    expect(await asks({ lead: 'The depots have spent KES 1,250,000 in November so far.', points: [], workings: [] }, Q1))
      .toBe('The record does not hold the figures that would answer that.');
  });

  it('the model is asked once to write it again without the figure, and the rewrite is what he reads', async () => {
    const reads: string[] = [];
    const extract = jest.fn(async (_system: string, history: any[]) => {
      reads.push(String(history[0]?.content ?? ''));
      return reads.length === 1
        ? { found: true, lead: 'Yes, the Nakuru cold room is sorted, and it cost KES 369,300 in the end.', points: ['That sheet shows the compressor was replaced on 17 November.'], offer: '', workings: [] }
        : { found: true, lead: 'Yes, the Nakuru cold room is sorted: the compressor was replaced on 17 November and the inspection on 24 November was passed.', points: [], offer: '', workings: [] };
    });
    const said = await answerFromTheDocuments({ prisma, engine: aModelWhoseCheckFindsNothing({ extract }) }, { ...BARAKA, question: Q5 });
    console.log(`WHAT BARAKA READS\n${said}`);
    expect(extract).toHaveBeenCalledTimes(2);
    expect(reads[1]).toContain('These figures in your answer are not in the record and cannot be worked out from it: KES 369,300. Write the answer again without them.');
    expect(said).toBe('Yes, the Nakuru cold room is sorted: the compressor was replaced on 17 November and the inspection on 24 November was passed.');
  });

  it('an answer whose figures all hold is written once', async () => {
    const extract = jest.fn(async () => ({ found: true, ...Q5_READ }));
    await answerFromTheDocuments({ prisma, engine: aModelWhoseCheckFindsNothing({ extract }) }, { ...BARAKA, question: Q5 });
    expect(extract).toHaveBeenCalledTimes(1);
  });
});

describe('which figures the record can carry', () => {
  it('a day beside its month is a date, not an amount, and an amount beside a word that only looks like one is still checked', () => {
    expect(theFiguresThatCannotBeChecked('The signed letter was promised by 10 December, and the move is on Dec 4th.', [{ content: 'Letter due 10/12/2026.' }])).toEqual([]);
    expect(theFiguresThatCannotBeChecked('There are 40 markets.', [{ content: 'Letter due 10/12/2026.' }])).toEqual(['40']);
  });

  it('a working cannot lean on itself', () => {
    expect(theFiguresThatCannotBeChecked('It is KES 500,000.', [{ content: SPEND_W01 }], '', [{ figure: 'KES 500,000', from: ['KES 500,000', '0'], by: 'adding' }])).toEqual(['KES 500,000']);
  });

  it('the standing summary and what a reading was made from are read for the check too', () => {
    expect(theFiguresThatCannotBeChecked('It is KES 212,400.', [{ content: 'A short reading.', standing: 'Write-off KES 212,400.' }])).toEqual([]);
    expect(theFiguresThatCannotBeChecked('It is KES 212,400.', [{ content: 'A short reading.', mayBeQuoted: ['Nakuru write-off is KES 212,400.'] }])).toEqual([]);
  });

  /* 31 December 2026: "whats 15% of 90 million" was told "that is not in the record here". */
  it('a sum they ask for is worked out from their own figures, and the result holds', () => {
    for (const figure of ['13.5 million', '13,500,000']) expect(theFiguresThatCannotBeChecked(`That is ${figure}.`, [], 'whats 15% of 90 million', [{ figure, from: ['15%', '90 million'], by: 'multiplying' }])).toEqual([]);
    expect(ANSWER_FROM_THE_DOCUMENTS_PROMPT).toContain('such as a capital city or a sum, is answered in a few words');
  });
});
