import { readFileSync } from 'fs';
import { join } from 'path';
import { theQuestionADifferenceAsks, thisReplyRaisesIt } from './a-document-that-disagrees-is-asked-once';
import { A_FILES_OWN_REPLY_PROMPT } from './a-files-own-reply';
import { THE_ASSESSMENT_PROMPT, type TheAssessment } from './the-assessment';
import { theRecordLinesIn } from './the-record-from-the-assessment';
import { theFactsIn, aFactAsALine } from './the-facts-on-record';

/**
 * TWO FIXES FROM GROUP 8 (Halden round 3).
 *
 * "WHICH DATE IS RIGHT?" NAMES BOTH (scoring-a). Musa was asked "Which date is right?" about the 041 certificate and was never told which
 * two dates. The question is now written once, from the record: what he said and the day he said it, the document by its readable name, and
 * what it says.
 *
 * A READING CAN BE PROVED WHILE A JUDGEMENT ABOUT IT IS NOT (M14). Kito's "Temps were 6, 7 and 8 degrees. It's normal when it's hot", sent
 * with the logger photo, was stored as proved, judgement and all. The assessment now reads one claim to an item, each with its own proof, so
 * the reading and the judgement are two lines of the record, each with its own standing. Every reader of a line's standing is unchanged.
 *
 * Changed 2 December 2026 (review of group 8). The question named the sender of a shared file to anybody ("Ebele's bill of lading ..."),
 * while Ask names nobody to a person who did not send it. It now names a file through the one rule Ask uses
 * (theDocumentAsThisReaderMayNameIt): the sender's name only to whoever runs the check-in, or to the sender. Musa's case now reads "The bill
 * of lading for the girth gear"; the case for his own file gives the file his own place, as a file he sent has.
 */
describe('"Which is right?" names both, and where each came from', () => {
  const line = { text: 'The ship arrives on 12 November.', documentSays: 'ETA 15 November.', createdAt: '2026-11-03T10:00:00Z' };
  const bill = { fileName: 'bill of lading.pdf', participantId: 'p-ebele', createdAt: '2026-11-05T09:00:00Z', holds: { called: 'bill of lading for the girth gear', sentBy: { participantId: 'p-ebele', name: 'Ebele Dagogo Tamuno' }, sentOn: '2026-11-05T09:00:00Z' } };

  it('Musa reads both dates, the day he said his, and the document by its name, with nobody\'s name on a file he did not send', () => {
    const asked = theQuestionADifferenceAsks(line, bill, { participantId: 'p-musa', isLead: false })!;
    expect(asked).toBe('On 3 November you said "The ship arrives on 12 November". The bill of lading for the girth gear, 5 November, says "ETA 15 November". Which is right?');
    expect(asked).not.toContain('Ebele');
    expect(asked).not.toMatch(/^Which date is right\?$/);
    /* And the reply that asks it is recognised as having asked it, so it is asked once. */
    expect(thisReplyRaisesIt(asked, { id: 'e-1', text: line.text, documentSays: line.documentSays })).toBe(true);
  });

  it('his own file is "your", and a document read before it had a name is called by the name it was sent with', () => {
    expect(theQuestionADifferenceAsks(line, { ...bill, participantId: 'p-musa', holds: { ...bill.holds, sentBy: { participantId: 'p-musa', name: 'Musa Bello' } } }, { participantId: 'p-musa', isLead: false }))
      .toContain('Your bill of lading for the girth gear, 5 November, says "ETA 15 November".');
    expect(theQuestionADifferenceAsks(line, { fileName: 'BL-0415.pdf', participantId: 'p-ebele' }, { participantId: 'p-musa', isLead: false })).toContain('BL-0415.pdf says "ETA 15 November".');
  });

  it('Ebele, who runs the check-in, reads the sender\'s name on a file Musa sent, as Ask names it to her', () => {
    const musas = { ...bill, participantId: 'p-musa', holds: { ...bill.holds, sentBy: { participantId: 'p-musa', name: 'Musa Bello' } } };
    expect(theQuestionADifferenceAsks(line, musas, { participantId: 'p-ebele', isLead: true }))
      .toBe('On 3 November you said "The ship arrives on 12 November". Musa\'s bill of lading for the girth gear, 5 November, says "ETA 15 November". Which is right?');
    /* Chinedu, who neither runs it nor sent it, reads no name. */
    expect(theQuestionADifferenceAsks(line, musas, { participantId: 'p-chinedu', isLead: false })).toContain('The bill of lading for the girth gear, 5 November, says');
  });

  it('the conversation is given the question in those words, and the fixed "put the two side by side" is gone', () => {
    const src = readFileSync(join(__dirname, 'conversation.service.ts'), 'utf8');
    expect(src).toContain('theQuestionADifferenceAsks(r, docs.find((d) => d.id === r.documentSaysId) ?? null, { participantId: checkIn.participantId, isLead: (ground as any).initiatorId === checkIn.participant.userId })');
    expect(src).not.toContain('put the two side by side');
    expect(A_FILES_OWN_REPLY_PROMPT).toContain('Never ask "Which date is right?" without the dates.');
  });
});

describe("Kito's reading is proved, and his judgement about it is his word", () => {
  const a = {
    about: { groundId: 'g-msingi', checkInId: 'c-kito', participantId: 'p-kito', who: 'Kito', isTheLead: false, sessionNumber: 3, endedAt: '2026-11-12T10:00:00Z' },
    messages: [{ n: 1, where: 'check-in' }],
    claims: [
      { id: 'i1', words: 'Temps were 6, 7 and 8 degrees.', from: [1], claim: 'The cold room read 6, 7 and 8 degrees', proof: 'proved', proofIs: 'the logger photo', whoMaySee: 'the people in this check-in' },
      { id: 'i2', words: "It's normal when it's hot.", from: [1], claim: 'The readings are normal in hot weather', proof: 'said', whoMaySee: 'the people in this check-in' },
    ],
  } as unknown as TheAssessment;

  it('the assessment is told one claim to an item, each with its own proof, with this very case', () => {
    expect(THE_ASSESSMENT_PROMPT).toContain('A reading or a fact and what they make of it are two claims, each with its own `proof`');
    expect(THE_ASSESSMENT_PROMPT).toContain('"That\'s good for the season" is their judgement, said, unless something shows it too');
  });

  it('they are two lines of the record, one proved and one said', () => {
    expect(theRecordLinesIn(a, () => true).map((l) => [l.text, l.standing])).toEqual([
      ['Temps were 6, 7 and 8 degrees.', 'proved'],
      ["It's normal when it's hot.", 'said'],
    ]);
  });

  it('what the lead and Ask read says the reading is proven and the judgement is his word', () => {
    const lines = theFactsIn(a, { kind: 'the lead', judgements: false }).map((f) => aFactAsALine(f, () => '12 November'));
    expect(lines).toEqual([
      '- 12 November, Kito said, claims, proven: Temps were 6, 7 and 8 degrees. (The cold room read 6, 7 and 8 degrees, proof the logger photo)',
      "- 12 November, Kito said, claims, their word: It's normal when it's hot. (The readings are normal in hot weather)",
    ]);
  });
});
