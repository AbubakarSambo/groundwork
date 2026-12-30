import { thePromisesOf, thePromisesCounted } from '../grounds/the-promises-counted-once';
import { theTallySaid } from './the-switchboards-own-sections';
import { theirWholeRecord } from '../reports/the-picture-in-plain-sentences';
import { factsAbout } from '../reports/the-facts-about-a-person';
import { A_DOCUMENT_TAKEN_BACK } from '../reports/a-document-in-the-corpus';
import { BoardListener } from './board.listener';

/**
 * A FACT IS READ FROM ITS OWNER, NOT FROM A COPY (fix plan 23, CC2; retest 23 on days 02, 03 and 12).
 *
 * Each case is what a person read, from the bed, and what they read now.
 */
describe('Moses’s My work counts his promises as the board does (D-03-R21-01)', () => {
  /* His 16 January plan line was replaced on 19 January, and the promise that rested on it was gone. The board, reading the lines that stand,
     showed no kept promise; My work counted the replaced COMMITMENT line as a promise of his and read "promises kept 1 of 1". */
  const MOSES = 'p-moses';
  const lines = [
    { id: '9a60f866', participantId: MOSES, type: 'COMMITMENT', text: 'I will do three a week so the other nine are finished by around 26 February.', createdAt: new Date('2027-01-16T08:00:00Z'), replacedAt: new Date('2027-01-19T05:46:00Z'), disputedAt: null, participant: { groundId: 'g-r803' } },
  ];
  const prisma: any = {
    groundCommitment: { findMany: async () => [] },
    personObjective: { findMany: async () => [] },
    recordEntry: { findMany: async ({ where }: any) => lines.filter((l) => (where.replacedAt === null ? !l.replacedAt : true) && (where.disputedAt === null ? !l.disputedAt : true)) },
    itemEvidence: { findMany: async () => [] },
    goalVersion: { findMany: async () => [] },
    conversationTurn: { findMany: async () => [] },
    checkIn: { findMany: async () => [] },
  };

  it('a line replaced by a later word is no promise of his, so My work counts none kept', async () => {
    const counted = thePromisesCounted(await thePromisesOf(prisma, [MOSES], () => 'R8-03 Kakumiro water tank repairs', { groundId: 'g-r803' }));
    expect(counted).toEqual({ said: 0, kept: 0, notDone: 0, open: 0 });
  });
});

describe('Achieng’s promise to attach Powerline’s explanation carries only a word about it (D-02-R22-05)', () => {
  /* Musa's insurance line was kept on her promise. The reading now sees every kept line again, wherever it sits in the check-in's lines, and
     one it does not read as about the promise comes off; a replaced line is never read as what anybody says now. */
  const HER_PROMISE: any = { id: '95e95c38', participantId: 'p-achieng', text: "I'll attach it on Monday.", action: "Attach Powerline's explanation for the Kitengela yard genset in this chat on Monday", createdAt: new Date('2027-01-16T05:54:22Z'), saidSinceEntryId: '6b7fb97d' };
  const MUSAS = { id: '6b7fb97d', participantId: 'p-musa', text: 'The broker has not released the renewed insurance certificate PDF yet.', createdAt: new Date('2027-01-19T02:01:54Z'), standing: null };
  const newer = Array.from({ length: 60 }, (_, i) => ({ id: `l-${i}`, participantId: 'p-otieno', text: `Stacked row ${i}.`, createdAt: new Date(Date.UTC(2027, 0, 19, 5, i)), standing: null }));

  it('the kept line is handed to the reading though sixty newer lines came after it, and comes off when the reading says nothing of it', async () => {
    const asked: any[] = [];
    const prisma: any = {
      groundCommitment: { findMany: jest.fn(async () => [HER_PROMISE]), update: jest.fn(async ({ data }: any) => Object.assign(HER_PROMISE, data)) },
      recordEntry: { findMany: jest.fn(async ({ where }: any) => { asked.push(where); return where.id ? [MUSAS] : newer; }) },
      groundParticipant: { findMany: jest.fn(async () => []) },
    };
    const extract = jest.fn(async () => ({ said: [] }));
    expect(await new BoardListener(prisma, { extract } as any).readWhatWasSaidOfThePromises('g-d2u2')).toBe(1);
    expect((extract.mock.calls[0] as any[])[1][0].content).toContain('The broker has not released');
    expect(HER_PROMISE.saidSinceEntryId).toBeNull();
    /* Both reads are of the lines that stand. */
    expect(asked.every((w) => w.replacedAt === null)).toBe(true);
  });
});

describe('Mercy’s taken-back letters show nothing in the report body (D-12-R20-01)', () => {
  it('the writer reads a document she took back in the same sentence the risks and the documents read, never what it shows', () => {
    const facts = factsAbout({
      participantId: 'p-mercy', label: 'Participant B', isLead: false,
      said: [{ text: 'The two missing ID copies came in on Tuesday.', type: 'PROGRESS', session: 1 }],
      items: [],
      sent: [
        { called: 'the letter from Cooperative Bank confirming the Chemka account opening, 16 January', on: '2027-01-16', reads: ['A Chemka committee account opened at Kabarnet on 13 January.'], takenBack: true },
        { called: 'the minutes of the Chemka committee meeting, 16 January', on: '2027-01-16', reads: ['The minutes name three signatories.'] },
      ],
      targets: [],
    } as any, 1);
    const written = theirWholeRecord(facts as any).join('\n');
    expect(written).toContain(`the letter from Cooperative Bank confirming the Chemka account opening, 16 January. ${A_DOCUMENT_TAKEN_BACK}`);
    expect(written).not.toContain('opened at Kabarnet on 13 January');
    expect(written).toContain('What it shows: The minutes name three signatories.');
  });
});

describe('a promise called off is said apart from one not done (D-12-R23-04)', () => {
  it('Grace reads that her promise was called off, never "not done or dropped"', () => {
    expect(theTallySaid(0, 0, 0, 1)).toBe('None is done yet, and 1 was called off.');
    expect(theTallySaid(1, 1, 1, 1)).toBe('1 is done, 1 was not done, 1 was called off, and 1 is still open.');
    expect(theTallySaid(0, 0, 0, 1)).not.toMatch(/dropped/);
  });
});
