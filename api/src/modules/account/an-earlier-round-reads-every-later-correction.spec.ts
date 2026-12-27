import { readFileSync } from 'node:fs';
import { join } from 'node:path';
import { theSentencesKeptIn, theFactsFilledIn, theDifferencesHeld, type ASaid } from './the-facts-said';
import type { TheAccount } from './the-account';

/**
 * AN EARLIER ROUND READS THE FACTS AS THEY STOOD, WITH EVERY LATER CORRECTION IN THEM (retest 31, D-02-R31-03).
 *
 * Achieng put her insurance line right: Pioneer only confirmed on the phone, and the PDF never came to her. The judgement, the board, Today
 * and the report followed. Round 1 and the board's "Over time" still said "you said the renewed yard insurance certificate arrived on Friday
 * 15 January", and round 1's still open list "You said the certificate arrived Friday 15 January while Musa Kiprono said Pioneer still held
 * it". Round 1 was kept as words, because a check had changed one of its sentences, and its difference was kept with nothing that read the
 * record again. Now a picture keeps what each sentence is about whatever a check changed, and a difference is served only while the record
 * holds the lines its sides cite.
 */
const NOW = new Date('2027-01-21T20:00:00Z');
const aLine = (id: string, participantId: string, text: string, on: string) => ({ id, participantId, text, type: 'PROGRESS', recallBased: null, saidWordForWord: true, createdAt: new Date(on), checkInId: 'c', sessionNumber: 1, standing: 'said' });
const anAccount = (lines: ReturnType<typeof aLine>[]): TheAccount => ({
  groundId: 'g', asOf: NOW, items: [], waits: [], promises: [], targets: [], documents: [], people: [], lines,
  checkIn: { counts: {} }, wall: { whoSeesTargets: 'THEIR_OWN' }, readByAnAdminOutside: false,
} as unknown as TheAccount);

const LANDED = aLine('l-landed', 'p-achieng', 'The certificate itself landed yesterday afternoon, Friday, so that one is closed.', '2027-01-16T01:44:10Z');
const NOT_YET = aLine('l-musa', 'p-musa', 'The broker has not released the renewed insurance certificate PDF yet.', '2027-01-19T02:01:54Z');
const BOOK = aLine('l-book', 'p-faith', 'I need a new gate book before Friday.', '2027-01-17T09:00:00Z');
const said = (ref: string) => ({ fact: 'said' as const, ref });

/* What the writer wrote, and what the checks after it left: the quote pass changed the first sentence's words. */
const WRITTEN: ASaid[] = [
  { about: [said('l-landed'), said('l-musa')], says: 'On Saturday 16 January, the initiator said the renewed yard insurance certificate arrived on Friday 15 January, while Participant B said "Pioneer has not released the PDF".' },
  { about: [said('l-book')], says: 'Participant F asked for a new gate book.' },
];
const FINAL = 'All ten people have answered.\n\nOn Saturday 16 January, the initiator said the renewed yard insurance certificate arrived on Friday 15 January, while Participant B said Pioneer has not released the PDF yet. Participant F asked for a new gate book.';

describe('a picture a check changed keeps what its sentences were about', () => {
  const kept = theSentencesKeptIn(FINAL, [{ about: [], says: 'All ten people have answered.' }, { about: [], says: '\n\n' }, ...WRITTEN], anAccount([LANDED, NOT_YET, BOOK]))!;

  it('as parts, never as bare words', () => {
    expect(kept).not.toBeNull();
    expect(kept.find((p) => p.says.includes('certificate arrived'))?.about).toEqual([said('l-landed'), said('l-musa')]);
    expect(kept.find((p) => p.says.includes('gate book'))?.about).toEqual([said('l-book')]);
  });

  it('which read back as the words the checks left, while the record holds them', () => {
    expect(theFactsFilledIn(kept, anAccount([LANDED, NOT_YET, BOOK]))).toBe(FINAL);
  });

  it('and once Achieng takes her line back, the sentence that said it is not said again, on that round or any', () => {
    expect(theFactsFilledIn(kept, anAccount([NOT_YET, BOOK]))).toBe('All ten people have answered.\n\nParticipant F asked for a new gate book.');
  });

  it('a sentence a check took out goes, and a picture with none of the writer\'s sentences left is kept as words', () => {
    const cut = theSentencesKeptIn('All ten people have answered. Participant F asked for a new gate book.', [{ about: [], says: 'All ten people have answered.' }, ...WRITTEN], anAccount([LANDED, NOT_YET, BOOK]))!;
    expect(theFactsFilledIn(cut, anAccount([NOT_YET, BOOK]))).toBe('All ten people have answered. Participant F asked for a new gate book.');
    expect(theSentencesKeptIn('Nobody has checked in yet, out of ten people.', WRITTEN, anAccount([LANDED, NOT_YET, BOOK]))).toBeNull();
  });
});

describe('a difference is served only while the record holds the lines its sides cite', () => {
  const INSURANCE = { topic: 'The initiator said the certificate arrived Friday 15 January while Participant B said Pioneer still held it.', positions: [{ participantLabel: 'the initiator', lines: ['l-landed'], says: 'it arrived' }, { participantLabel: 'Participant B', lines: ['l-musa'], says: 'Pioneer still holds it' }] };
  const KEPT_BEFORE = { topic: 'A difference kept before sides cited their lines.', positions: [{ participantLabel: 'the initiator', view: 'x' }] };

  it('kept while both sides stand', () => {
    expect(theDifferencesHeld([INSURANCE, KEPT_BEFORE], anAccount([LANDED, NOT_YET]))).toEqual([INSURANCE, KEPT_BEFORE]);
  });

  it('and not once one side\'s line is taken back', () => {
    expect(theDifferencesHeld([INSURANCE, KEPT_BEFORE], anAccount([NOT_YET]))).toEqual([KEPT_BEFORE]);
  });
});

describe('every round and the report are kept as parts, and served through the one filler', () => {
  const SRC = (f: string) => readFileSync(join(__dirname, '..', f), 'utf8').replace(/\/\*[\s\S]*?\*\//g, '').replace(/^\s*\/\/.*$/gm, '');

  it('the write keeps the parts the checks left, and no longer gives them up', () => {
    const reports = SRC('reports/reports.service.ts');
    expect(reports).toMatch(/return theSentencesKeptIn\(String\(result\.sharedPicture \?\? ''\), \[\.\.\.productHalfParts, \.\.\.parts\], theSharedAccount\)/);
    expect(reports).not.toMatch(/a check changed the shared picture's sentences, so it is kept as the words it was left in/);
  });

  it('and the filler holds the differences to the account, for the round\'s own day', () => {
    expect(SRC('account/the-facts-said.ts')).toMatch(/const held = differences \? theDifferencesHeld\(differences, cut\)/);
    expect(SRC('account/the-facts-said.ts')).toMatch(/\.\.\.\(differences \? \{ divergences: held \} : \{\}\)/);
  });
});
