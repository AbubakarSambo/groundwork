import { factsAbout } from './the-facts-about-a-person';
import { aPersonAsTheWriterReadsIt, thePictureInstruction, theirWholeRecord } from './the-picture-in-plain-sentences';
import { theFactSaid } from '../account/the-facts-said';
import { whereItStandsInWords } from '../conversation/where-the-check-ins-work-stands';

/* Where an item stands, as the check-in's account says it (one-source plan, step 4, part 6: the report's own wording, with the stage before
   it, went). Each item here is known on its owner's word, with nothing filed. */
const asTheAccountSaysIt = (stage: string, whose: string, label: string) => theFactSaid({ fact: 'stands', ref: 'i' }, {
  /* Changed 26 December: the stage beside its sentence, as the account always carries it; the stand is said from the stage (8c8bd0c2a). */
  items: [{ id: 'i', stage, standsSaid: whereItStandsInWords(stage), known: 'their word', whose, files: [] }],
} as any, new Map([[whose, label]]));
import { theWholeCheckIn } from './the-whole-check-in-is-read';
import { theRoom, theRoomJudgementTemplate, THE_JUDGEMENT_ROOM_KEY } from './the-judgement-over-the-answers';
import { documentsSection } from './a-document-in-the-corpus';
import { aNameInTheirWordsIsTheLabel } from './a-name-in-their-words-is-the-label';

/**
 * THE WRITERS READ THE RECORD WHOLE: WHAT PEOPLE SAID AND THE DOCUMENTS THEY SENT (Msingi round 5, R5-7 and R5-3; U6, U10, U11, U12, U2, U3).
 *
 * Baraka's board said the record did not say what failed in the Nakuru cold room, that the Kisumu count was "Done since 10 November, three
 * days after the 7 November due date", that "Imani should finish the variance report template", that the record "does not name who Imani
 * Hassan is waiting on", and that Fatuma "has not stated the remaining November budget". Every one of those is contradicted by the words
 * and files on record. The finding per person and the judgement were handed a few picked lines and each item's stage with the day its row
 * moved; the synthesis was told a person's own sheet was "NOT their own words".
 *
 * These play the pack's own lines (tests/second-org/pack/manifest.json, weeks 1 and 2) and the readings the run kept of the documents, and
 * check what each writer is now handed. The finding and the judgement are written by the model from this; what reaches Baraka is the model's
 * sentence, so what is checked here is that nothing it needs is missing and nothing it is given says otherwise.
 */

/* The people in the stock check-in, by the labels a report is stored with. */
const NAMES = [
  { label: 'the initiator', name: 'Baraka Mutua' },
  { label: 'Participant A', name: 'Kito Dube' },
  { label: 'Participant B', name: 'Lerato Nkosi' },
  { label: 'Participant C', name: 'Tobi Adeyemi' },
  { label: 'Participant D', name: 'Imani Hassan' },
];
const asStored = (t: string) => aNameInTheirWordsIsTheLabel(t, NAMES);

/* The pack's lines, as the record keeps them (record_entries in gw_sweep_msingi_r3b), each on the day it was said. */
const KITO = [
  { text: 'Nakuru is live on Ledgerline since Monday. Pickers are using the scanners fine. Small issue, the receiving screen is slow in the morning rush.', type: 'PROGRESS', session: 1, on: new Date('2026-11-04T07:05:00Z') },
  { text: 'Ledgerline fine this week.', type: 'PROGRESS', session: 2, on: new Date('2026-11-11T06:20:00Z') },
  { text: 'Cold room is a bit warm, 9 to 11.', type: 'PROGRESS', session: 2, on: new Date('2026-11-11T06:20:00Z') },
  { text: "It's normal when it's hot, the compressor is old.", type: 'PROGRESS', session: 2, on: new Date('2026-11-11T06:20:00Z') },
  { text: 'Yoghurt and milk are moving fast anyway.', type: 'PROGRESS', session: 2, on: new Date('2026-11-11T06:20:00Z') },
  { text: 'About 2.3m of dairy in there.', type: 'PROGRESS', session: 2, on: new Date('2026-11-11T06:50:00Z') },
  { text: 'County health people are coming on the 24th for the yearly inspection.', type: 'PROGRESS', session: 2, on: new Date('2026-11-11T06:50:00Z') },
];
/* What the run read from Kito's photo of the cold room log (ground_documents.assessment.suggests). */
const KITOS_PHOTO = {
  called: 'the photo of the Nakuru Depot Cold Room 1 temp log, 11 November',
  on: '2026-11-11T06:20:54.402Z',
  reads: [
    'This is a temperature log for Nakuru Depot Cold Room 1 covering 5 to 10 November and signed by KD.',
    'It looks like readings stayed within the 2 to 6 C target on 5 and 6 November, then rose above range from 7 to 10 November and reached 11 C.',
    'Notes at the bottom state that the compressor is noisy at night and that a door seal has been ordered.',
  ],
};
const LERATO = [
  { text: 'Kisumu count is planned for Saturday 7th, all hands.', type: 'PROGRESS', session: 1, on: new Date('2026-11-04T07:40:00Z') },
  { text: 'Mombasa scanners have shipped, they are at the port.', type: 'PROGRESS', session: 1, on: new Date('2026-11-04T07:40:00Z') },
  { text: 'Kisumu stock count done and loaded into Ledgerline on Saturday. Going live today.', type: 'PROGRESS', session: 1, on: new Date('2026-11-09T05:30:00Z') },
  { text: 'Kisumu is running.', type: 'PROGRESS', session: 2, on: new Date('2026-11-11T09:30:00Z') },
  { text: 'Mombasa waiting for scanners.', type: 'WORRY', session: 2, on: new Date('2026-11-11T09:30:00Z') },
];
/* The Kisumu count as the board kept it: planned, then Done on the day the row moved, 10 November, against a due day of 7 November. */
const KISUMU_COUNT = {
  kind: 'depot task', name: 'Kisumu count', stage: 'Done', stands: asTheAccountSaysIt('Done', 'p-lerato', 'Participant B'), dueAt: new Date('2026-11-07T00:00:00Z'), ownerLabel: 'Participant B',
  fields: { _stages: [{ stage: 'Planned', on: '2026-11-04T20:01:00.000Z', by: 'check-in' }, { stage: 'Done', on: '2026-11-10T09:00:00.000Z', by: 'check-in' }] },
};
const IMANI = [
  { text: 'I built the variance report template. I will run it after each depot count, Nakuru first.', type: 'COMMITMENT', session: 1, on: new Date('2026-11-04T13:00:00Z') },
  { text: 'Nakuru variance after the first week is 0.8 percent, good.', type: 'PROGRESS', session: 2, on: new Date('2026-11-11T12:10:00Z') },
  { text: 'Kisumu report next week, I am waiting for the count file from Lerato.', type: 'COMMITMENT', session: 2, on: new Date('2026-11-11T12:10:00Z') },
];
const THE_TEMPLATE = { kind: 'depot task', name: 'variance report template', stage: 'In progress', stands: asTheAccountSaysIt('In progress', 'p-imani', 'Participant D'), fields: {} };

const kito = () => factsAbout({ participantId: 'p-kito', label: 'Participant A', isLead: false, said: KITO.map((l) => ({ ...l, text: asStored(l.text) })), targets: [], sent: [KITOS_PHOTO] }, 2)!;
const lerato = () => factsAbout({ participantId: 'p-lerato', label: 'Participant B', isLead: false, said: LERATO, targets: [] }, 2)!;
const imani = () => factsAbout({ participantId: 'p-imani', label: 'Participant D', isLead: false, said: IMANI.map((l) => ({ ...l, text: asStored(l.text) })), targets: [] }, 2)!;

describe('the finding per person is written from everything the person said and sent (U11, U6, U12)', () => {
  it('hands the writer every one of Kito\'s lines with its day, the compressor included, and what his photo shows', () => {
    const lines = aPersonAsTheWriterReadsIt(kito(), () => 'Kito Dube');
    expect(lines).toContain('  everything they said, oldest first, each with the day they said it:');
    expect(lines).toContain('    on 11 November, "It\'s normal when it\'s hot, the compressor is old"');
    expect(lines).toContain('    on 11 November, "About 2.3m of dairy in there"');
    expect(lines).toContain('  a document they sent on 11 November, the photo of the Nakuru Depot Cold Room 1 temp log, 11 November. What it shows:');
    expect(lines).toContain('Notes at the bottom state that the compressor is noisy at night and that a door seal has been ordered.');
  });

  it('hands the writer Imani\'s own "I built the variance report template", and her wait on Lerato by Lerato\'s label', () => {
    const lines = aPersonAsTheWriterReadsIt(imani(), () => 'Imani Hassan');
    expect(lines).toContain('    on 4 November, "I built the variance report template. I will run it after each depot count, Nakuru first"');
    expect(lines).toContain('    on 11 November, "Nakuru variance after the first week is 0.8 percent, good"');
    expect(lines).toContain('    on 11 November, "Kisumu report next week, I am waiting for the count file from Participant B"');
  });

  it('tells the writer that the words and the documents hold over a stage, and when something happened is the day it was said to happen', () => {
    const said = thePictureInstruction({ peopleAnswered: 4, peopleExpected: 4, differenceTopics: [], aboutOnePerson: false });
    expect(said).toContain('THEIR WORDS AND THEIR DOCUMENTS ARE THE RECORD.');
    expect(said).toContain('never the day an item was written down');
    expect(said.replace(/\s+/g, ' ')).toContain('Never write that the record does not say something that one of their lines or documents says.');
  });
});

describe('a stage is given with no day, because the day a row moved is not the day it happened (U10)', () => {
  /* Changed in the one-source plan, step 4, part 6: said as the account says it, with how it is known, in place of the stage before it. */
  it('gives the Kisumu count as done, as Lerato said, never "since 10 November"', () => {
    const f = lerato();
    /* Changed 24 December 2026 (one-source plan, step 4): where the count stands is the account's, handed to the writer by its id beside the
       person (theItemsAsAWriterReadsThem), never said in words here for the writer to copy. */
    const lines = aPersonAsTheWriterReadsIt(f, () => 'Lerato Nkosi');
    expect(lines).not.toMatch(/where their items stand/);
    expect(lines).not.toMatch(/10 November/);
    /* The day it happened is in Lerato's own words, given with the day she said them. */
    expect(lines).toContain('    on 9 November, "Kisumu stock count done and loaded into Ledgerline on Saturday. Going live today"');
  });

  it('and the synthesis reads the count the same way, with its due day and no day the row moved', () => {
    const block = theWholeCheckIn([KISUMU_COUNT as any], { brief: null }, 2);
    expect(block).toContain("- depot task: Kisumu count, Participant B's, done, as Participant B said, with nothing filed that shows it yet, due 2026-11-07");
    expect(block).not.toMatch(/since 10 November/);
  });
});

describe('the judgement is given the same record, so what this cannot tell you is not something the record says (U11, U12)', () => {
  const room = () => theRoom([
    { who: 'Participant A', isLead: false, role: 'depot supervisor at Nakuru', finding: 'Participant A logged the cold room on 11 November.', patterns: [], openCommitments: [], record: theirWholeRecord(kito()) },
    { who: 'Participant D', isLead: false, role: 'operations analyst', finding: 'Participant D is waiting on the Kisumu report.', patterns: [], openCommitments: [], record: theirWholeRecord(imani()) },
  ], [], 2);

  it('carries Kito\'s compressor and his photo\'s notes, and Imani\'s wait on Lerato, into each person\'s block', () => {
    const block = room();
    const kitos = block.slice(block.indexOf('--- Participant A'), block.indexOf('--- Participant D'));
    expect(kitos).toContain('"It\'s normal when it\'s hot, the compressor is old"');
    expect(kitos).toContain('the compressor is noisy at night and that a door seal has been ordered');
    const imanis = block.slice(block.indexOf('--- Participant D'));
    expect(imanis).toContain('"Kisumu report next week, I am waiting for the count file from Participant B"');
    expect(imanis).toContain('"I built the variance report template. I will run it after each depot count, Nakuru first"');
  });

  it('is told the words and documents are the record, in the words that are seeded and so run', () => {
    const template = theRoomJudgementTemplate();
    expect(template).toContain('THEIR WORDS AND THEIR DOCUMENTS ARE THE RECORD.');
    expect(template).toContain('Never put in what this cannot tell you something one of their lines or documents says');
    /* The version that runs: the seed for the stored prompt is this template, and a start makes a changed seed the active version. */
    const { SEED_PROMPTS } = require('../conversation/prompt-library');
    const seeded = (SEED_PROMPTS as { key: string; content: string }[]).find((p) => p.key === THE_JUDGEMENT_ROOM_KEY);
    expect(seeded?.content).toBe(template);
  });
});

describe('what a person\'s own sheet states, they have stated (U2, U3)', () => {
  /* What the run read from Fatuma's week 1 sheet, which she prepared and sent. */
  const FATUMAS_SHEET = {
    fileName: 'the depot spend sheet for week 1, 6 November',
    attachedBy: 'Participant A',
    suggests: [
      'This is a Week 1 depot spend spreadsheet for Msingi Foods (TEST) covering 2 November 2026 to 8 November 2026, prepared by Finance officer Participant A.',
      'It shows eight depot expenses totaling KES 286,950 across Nairobi, Nakuru, Kisumu, and Mombasa, each listed with a date, payee, and reference.',
      'It shows a November depot budget of KES 1,600,000, with no earlier spend recorded and KES 1,313,050 remaining.',
    ],
    uploaderNote: null,
  };

  it('puts the remaining budget her sheet states in front of the report, and tells it that her sheet is her account', () => {
    const said = documentsSection([FATUMAS_SHEET]);
    expect(said).toContain('KES 1,313,050 remaining');
    expect(said).toContain('a document a person sent is part of what they told us: what their own sheet, log or note states, they have stated, and it is never something they have not said or not given');
    expect(said).not.toMatch(/NOT their own words/);
  });
});

/**
 * EACH ITEM THAT CARRIES WEIGHT, NOT EVERY ITEM (Msingi round 8, R8-8). Told to say how "each item that is not done" stands, the writers
 * made Kito's one line of 4 November, the slow receiving screen, an action three weeks on: "Kito needs to confirm ... the Nakuru receiving
 * screen this week". The item is still given (it is on the board); which items carry weight is the writer's judgement, and it is told so.
 */
describe('the writers are told to judge which open items carry weight (R8-8)', () => {
  const THE_SCREEN = { kind: 'depot task', name: 'Nakuru receiving screen slow in the morning rush', stage: 'Open', stands: asTheAccountSaysIt('Open', 'p-kito', 'Participant A'), dueAt: null, ownerLabel: 'Participant A', fields: {} };
  const MOMBASA = { kind: 'depot task', name: 'Mombasa cutover', stage: 'In progress', stands: asTheAccountSaysIt('In progress', 'p-c', 'Participant C'), dueAt: new Date('2026-12-04T00:00:00Z'), ownerLabel: 'Participant C', fields: {} };

  it('gives both items, and asks for the ones that carry weight for what the check-in tracks, never every one as somebody\'s step', () => {
    const block = theWholeCheckIn([MOMBASA as any, THE_SCREEN as any], { brief: 'We are moving our four depots off our old stock system and onto a new one from Ledgerline.' }, 4);
    expect(block).toContain("- depot task: Nakuru receiving screen slow in the morning rush, Participant A's, open, as Participant A last said");
    expect(block).toContain("- depot task: Mombasa cutover, Participant C's, under way, as Participant C said, with nothing filed that shows it yet, due 2026-12-04");
    expect(block).toContain('Say how each item that is not done and carries weight for what this check-in tracks stands');
    expect(block).toContain('leave it out of the report and never make it anybody\'s next step.');
    expect(block).not.toContain('Say how each item that is not done stands,');
  });
});
