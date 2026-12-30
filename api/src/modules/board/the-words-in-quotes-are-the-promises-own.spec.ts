import { AMINA, A_RELEASED_REPORT, boardAs, answered, commitment } from './the-switchboards-sections-harness';

/**
 * WHAT IS IN QUOTATION MARKS IS WHAT THE PERSON SAID, AND HOW A PROMISE ENDED NAMES NOBODY WITHOUT THEIR WORDS (retest 26, D-01-R26-01,
 * D-02-R26-01).
 *
 * Kevin read, in Over time on his own board: "Their words were, "I will email you the written quote on Monday."" The stored words were
 * "I will email Kevin the written quote on Monday." The naming door turned his name in the stored row into "you", and the sentence then put
 * it in quotation marks. Achieng read "You get the PDF from me" of "Achieng gets the PDF from me". And a promise a correction settled read
 * "Wairimu Kamau said later that it was done", though the words were Achieng's, in Ask.
 */
const SETUP = (more: Record<string, unknown> = {}) => ({
  checkIns: [answered('p-rukia', 1), answered('p-baraka', 1)],
  commitments: [
    commitment('k1', 'p-rukia', 'I will email Amina the written quote on Monday.', { statedInSession: 1, saidWordForWord: true }),
    commitment('k2', 'p-baraka', 'I will deliver the Naivas order on Monday.', { statedInSession: 1, saidWordForWord: true, status: 'DONE', settledBy: 'SAID', settledAt: new Date('2026-09-03T10:00:00Z') }),
  ],
  report: {
    ...A_RELEASED_REPORT,
    overTime: {
      sessions: 1,
      commitments: [
        { id: 'k1', participantId: 'p-rukia', who: 'Participant B', what: 'I will email Amina the written quote on Monday.', theySaidIt: true, statedInSession: 1, status: 'UNKNOWN', restatedIn: [], saidWordForWord: true },
        { id: 'k2', participantId: 'p-baraka', who: 'Participant A', what: 'I will deliver the Naivas order on Monday.', theySaidIt: true, statedInSession: 1, status: 'DONE', settledBy: 'SAID', restatedIn: [], saidWordForWord: true },
      ],
      dependencies: [], patterns: [], gaps: [], stillOpen: [], cannotTellYou: [], toSettleFirst: [],
    },
  },
  ...more,
});

describe('Over time quotes the stored words, as Amina, who runs it, reads them', () => {
  it('her own name in Rukia\'s words stays her name inside the quotation marks', async () => {
    const b = await boardAs(SETUP() as any, ...AMINA);
    const said = (b.overTime?.commitments ?? []).map((c: any) => c.say).join(' ');
    expect(said).toContain('In check-in 1, Rukia Mwangi said, "I will email Amina the written quote on Monday."');
    expect(said).not.toContain('"I will email you');
    expect((b.overTime?.stillOpen ?? []).join(' ')).toContain('"I will email Amina the written quote on Monday."');
  });

  it('a promise settled with no words of Baraka\'s on record does not say Baraka said it', async () => {
    const b = await boardAs(SETUP() as any, ...AMINA);
    const said = (b.overTime?.commitments ?? []).map((c: any) => c.say).join(' ');
    expect(said).toContain('In check-in 1, Baraka Otieno said, "I will deliver the Naivas order on Monday." It is marked done, and the record does not say who marked it.');
    expect(said).not.toMatch(/Baraka Otieno said later/);
  });
});
