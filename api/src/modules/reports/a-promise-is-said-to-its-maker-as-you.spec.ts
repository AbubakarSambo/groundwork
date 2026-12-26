import { overTimeForThisReader } from './what-the-record-shows-over-time';

/**
 * A PROMISE IS SAID TO THE PERSON WHO MADE IT AS "YOU" BY ITS OWN SENTENCE (fix plan 15, U7). The report's sentence was built with the
 * person's label ("Participant A said they would send ...") and the label was swapped for "you" when served, so the person read "you said
 * they would". Each reader below is served the report's commitments as they read them, before names go in.
 */
const STORED: any = {
  sessions: 2,
  commitments: [
    { id: 'k1', participantId: 'p-hamid', who: 'Participant A', what: 'send the empties list to Maersk', action: null, when: 'by Thursday the 21st', statedInSession: 1, saidIn: 'In check-in 1', restatedIn: [], status: 'UNKNOWN', theySaidIt: true, saidWordForWord: true, whenSaidWordForWord: true, say: 'stored' },
    { id: 'k2', participantId: 'p-musa', who: 'Participant B', what: 'send the renewed insurance PDF', action: null, when: 'on Tuesday', statedInSession: 1, saidIn: 'In check-in 1', restatedIn: [], status: 'UNKNOWN', theySaidIt: true, saidWordForWord: true, whenSaidWordForWord: true, say: 'stored' },
  ],
  dependencies: [], patterns: [], gaps: [], stillOpen: [], toSettleFirst: [], cannotTellYou: [],
};

describe('a promise as each reader reads it', () => {
  it('Hamid reads his own promise as "you said you would", and never "you said they would"', () => {
    const served = overTimeForThisReader(STORED, { isLead: false, participantId: 'p-hamid' })!;
    expect(served.commitments).toHaveLength(1);
    expect(served.commitments[0].say).toMatch(/^In check-in 1, you said you would send the empties list to Maersk by Thursday the 21st\./);
    expect(JSON.stringify(served)).not.toMatch(/you said they would|Participant B/);
  });

  it('the lead reads each person by their label, swapped for their name when served, with "they"', () => {
    const served = overTimeForThisReader(STORED, { isLead: true, participantId: 'p-achieng' })!;
    expect(served.commitments.map((c: any) => c.say)).toEqual([
      expect.stringMatching(/^In check-in 1, Participant A said they would send the empties list to Maersk/),
      expect.stringMatching(/^In check-in 1, Participant B said they would send the renewed insurance PDF/),
    ]);
  });

  it('a lead who made a promise herself reads it as "you said you would"', () => {
    const served = overTimeForThisReader({ ...STORED, commitments: [{ ...STORED.commitments[0], participantId: 'p-achieng', who: 'Participant C' }] }, { isLead: true, participantId: 'p-achieng' })!;
    expect(served.commitments[0].say).toMatch(/^In check-in 1, you said you would send the empties list/);
  });
});
