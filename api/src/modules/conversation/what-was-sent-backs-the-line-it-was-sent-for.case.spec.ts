import { theLinesTheFilesWereSentFor, proofAlreadyGiven } from './a-typed-reference-backs-its-line';
import { ConversationService } from './conversation.service';
import { withTheConfirmationsKept } from './confirmed-by-who-received-it';
import { howALineIsKnown } from '../reports/how-a-line-is-known';

/*
 * A FILE PROVES ONLY THE LINE IT WAS SENT FOR, AS THE READING SAYS (20-day run, retest 13, fix plan 13, Q2; D-12-R13-02). S3-12 Chemka
 * kiosk handover, Mercy's check-in 5cfd2c42. She sent the training register by email with her line about the training. Each re-read of her
 * check-in matched the register again to the open line sharing the most words with the last question asked before it, so it moved on to her
 * request "can you get the sub-county finance officer to sign the transfer form", which then stood proved, and to the clerk's word that the
 * officer is back on Tuesday. Lilian's board showed the register as what shows the transfer form.
 *
 * This replaces the earlier test of the word match (Hafsah, 12 October: a photo sent in answer to a question backs the line the question was
 * about). The rule stands, read now from the reading's own answer about which claim a file proves, never from shared words; the pin case went
 * with the word match, and a pin is read against every line by the documents' own read (anchorRecordToDocuments), as any document is.
 */
const TRAINING = 'The attendant training happened this morning at Chemka Primary. All four kiosk attendants came, one for each kiosk, and they each filled in a day of the register. The signed register is attached.';
const REQUEST = 'One thing I need from you: can you get the sub-county finance officer to sign the transfer form for the kiosk float before Wednesday?';
const MINUTES = 'Here are the minutes from the Chemka committee meeting on Friday, they name the three people who will sign on the account and the tariff they agreed.';
const CLERK = 'I also met the finance officer\'s clerk at church this morning, he says the officer is back in the office on Tuesday, so the transfer form can be signed then.';
const TURNS = [
  { id: 't-minutes', content: `Good afternoon Lilian. ${MINUTES} ${REQUEST}` },
  { id: 't-training', content: TRAINING },
  { id: 't-sunday', content: `Sunday update from my side. ${CLERK}` },
];
const FILES = [
  { id: 'doc-minutes', fileName: 'committee-minutes.txt', origin: 'conversation', uploaderNote: TURNS[0].content },
  { id: 'doc-register', fileName: 'training-register.txt', origin: 'typed', uploaderNote: TURNS[1].content },
];
/* Her reading: each claim proved only where the message it came from holds a file; the request is a wait, the clerk's word is her word. */
const READING: any = {
  messages: [{ n: 1, turnId: 't-minutes' }, { n: 2, turnId: 't-training' }, { n: 3, turnId: 't-sunday' }],
  claims: [
    { words: MINUTES, proof: 'proved', from: [1] },
    { words: 'The attendant training happened this morning at Chemka Primary.', proof: 'proved', from: [2] },
    { words: CLERK, proof: 'said', from: [3] },
  ],
  blockers: [{ words: REQUEST, from: [1] }],
};

describe('a file proves only the line it was sent for (D-12-R13-02, S3-12 as Lilian reads it)', () => {
  it('the register backs the training line it came with, the minutes back the minutes, and nothing backs the request or the clerk\'s word', () => {
    const sentFor = theLinesTheFilesWereSentFor(READING, TURNS, FILES);
    expect(sentFor.map((x) => [x.file.id, x.words, x.passage])).toEqual([
      ['doc-minutes', MINUTES, 'the document "committee-minutes.txt"'],
      ['doc-register', 'The attendant training happened this morning at Chemka Primary.', 'the document "training-register.txt"'],
    ]);
    expect(sentFor.some((x) => /transfer form/.test(x.words))).toBe(false);
  });

  it('read again, the stored lines take the anchor the reading gives, and the request and the clerk line lose the register an older guess gave them', async () => {
    const ROWS = [
      { id: 'l-minutes', text: MINUTES, anchoredDocumentId: 'doc-minutes', confirmedAt: null },
      { id: 'l-request', text: REQUEST, anchoredDocumentId: 'doc-register', confirmedAt: null },
      { id: 'l-training', text: TRAINING, anchoredDocumentId: null, confirmedAt: null },
      { id: 'l-clerk', text: CLERK, anchoredDocumentId: 'doc-register', confirmedAt: null },
    ];
    const updates: any[] = [];
    const service = Object.create(ConversationService.prototype) as any;
    service.prisma = {
      conversationTurn: { findMany: jest.fn(async () => TURNS) },
      groundDocument: { findMany: jest.fn(async () => FILES) },
      recordEntry: { findMany: jest.fn(async () => ROWS), update: jest.fn(async (a: any) => { updates.push(a); return a; }) },
    };
    service.logger = { warn: () => undefined };
    expect(await service.backTheLinesTheFilesWereSentFor('5cfd2c42', 'p-mercy', READING)).toBe(1);
    const byLine = new Map(updates.map((u) => [u.where.id, u.data]));
    expect(byLine.get('l-training')).toMatchObject({ anchoredDocumentId: 'doc-register', standing: 'proved', anchoredPassage: 'the document "training-register.txt"' });
    expect(byLine.get('l-request')).toMatchObject({ anchoredDocumentId: null, standing: 'said' });
    expect(byLine.get('l-clerk')).toMatchObject({ anchoredDocumentId: null, standing: 'said' });
    /* The minutes were already where the reading puts them: a re-read moves nothing. */
    expect(byLine.has('l-minutes')).toBe(false);
    /* What Lilian reads beside each line. */
    const said = (id: string) => howALineIsKnown({ type: 'PROGRESS', text: 'x', recallBased: true, ...byLine.get(id) } as any);
    console.log(`What Lilian reads beside the lines after the re-read:\n  training: ${said('l-training')}\n  transfer form request: ${said('l-request')}\n  clerk: ${said('l-clerk')}`);
    expect(said('l-training')).toBe('proven');
    expect(said('l-request')).not.toBe('proven');
  });

  it('notes written with an AI back no line, whatever they were sent with (Hafsah, 25 December 2026)', async () => {
    const update = jest.fn(async () => ({}));
    const service = Object.create(ConversationService.prototype) as any;
    service.prisma = {
      conversationTurn: { findMany: async () => TURNS },
      groundDocument: { findMany: async () => FILES.map((f: any) => ({ ...f, origin: 'generated', content: 'x' })) },
      recordEntry: { findMany: async () => [{ id: 'l-training', text: TRAINING, anchoredDocumentId: null, confirmedAt: null }], update },
    };
    service.logger = { warn: () => undefined };
    expect(await service.backTheLinesTheFilesWereSentFor('5cfd2c42', 'p-mercy', READING)).toBe(0);
    expect(await service.backTheLinesTheirDocumentsName('p-mercy')).toBe(0);
    expect(await service.documentsThatMayBack('p-mercy', 'g')).toEqual([]);
    expect(update).not.toHaveBeenCalled();
  });

  it('a request stands proved by no document, even one the documents\' own read put on it; a person who received it still confirms it', () => {
    const a: any = { ...READING, claims: [], blockers: [{ words: REQUEST, from: [1], proof: undefined }] };
    expect(withTheConfirmationsKept(a, [{ text: REQUEST, byDocument: true }])).toBeNull();
    expect(withTheConfirmationsKept(a, [{ text: REQUEST, byDocument: false }])!.blockers[0]).toMatchObject({ proof: 'proved' });
  });

  it('the session is handed the pin as already given', () => {
    const PIN = { id: 'doc-pin', fileName: 'Location pin shared at 10:42 on Tuesday 13 October', origin: null, content: 'The pin is named Keroka Agrovet.' };
    expect(proofAlreadyGiven([], [PIN as any])).toContain('- already given: a location pin shared at 10:42 on Tuesday 13 October');
  });
});
