/**
 * ASK'S LANES DO WHAT WAS ASKED (20-day run, fix round 2, C3), proved on what the person reads and what is written.
 *
 * D-13-06. Clare's "OK, yes that's right, go ahead and approve it." is the fixed yes, word for word; other words beside a yes still are not.
 * D-06-R1-03. A Desk document is read in its own words (its knowledge cards), so Riaan reads "Working day 1 (1 February)", not the summary.
 * D-06-R1-04. Who can read the Desk is given with it.
 * D-04-R1-01. Harriet's "Daniel's yield sheet reached me" confirms Daniel's line, by her, never her own.
 */
import { theFixedYes } from './a-yes-that-moves-money';
import { GUIDE_BY_KEY } from './what-the-assistant-can-do';
import { UNDERSTAND_PROMPT } from './ask-understands-with-the-model';
import { WHAT_A_MESSAGE_IS_PROMPT } from './who-a-message-is-for';
import { theDeskTheyMayRead } from './a-question-is-answered-from-the-documents';
import { theCorrectionAsked, theVerdictMadeSafe, type WhatTheRecordHolds } from './a-correction-is-checked-like-a-claim';

describe('D-13-06: a longer yes is the fixed yes', () => {
  it.each(["OK, yes that's right, go ahead and approve it.", 'Yes, that is right, thank you.', 'yes', 'Yes, approve it.'])('"%s" approves', (t) => expect(theFixedYes(t)).toBe(true));
  it.each(['Yes, but make it 12,000.', 'Sure, why not, send it to Brian instead', 'approve it for 10,000', 'Yes if Brian agrees'])('"%s" does not', (t) => expect(theFixedYes(t)).toBe(false));
});

describe('D-06-R1-03 and D-06-R1-04: the Desk is read in its own words, with who may read it', () => {
  const prisma: any = {
    deskDocument: { findMany: jest.fn(async () => [{ id: 'd1', key: 'r06-close', title: 'R06 month end close calendar', summary: 'A calendar for the month end close.', text: null, forEveryone: true, addedByUserId: 'u-admin', createdAt: new Date('2027-01-10') }]) },
    knowledgeCard: { findMany: jest.fn(async () => [
      { key: 'r06-close#1', body: 'Working day 2 (2 February): payables closed by Sipho.' },
      { key: 'r06-close#0', body: "Working day 1 (1 February): accruals posted by Riaan Botha's team." },
    ]) },
    organizationMembership: { findUnique: jest.fn(async () => ({ role: 'MEMBER' })) },
    user: { findUnique: jest.fn(async () => ({ id: 'u-riaan' })) },
    groundParticipant: { findMany: jest.fn(async () => []) },
    ground: { findMany: jest.fn(async () => []) },
  };
  it('gives Riaan the calendar\'s words in order, and who reads the Desk', async () => {
    const docs = await theDeskTheyMayRead(prisma, { organizationId: 'org', userId: 'u-riaan' });
    /* Changed for the 21 December demo run, F5.E6: a document is handed to the model as it stands in a sentence, with its "the". */
    const calendar = docs.find((d) => d.called === 'the Desk document “R06 month end close calendar”');
    console.log(`RIAAN'S ASK READS\n${calendar?.content}\n${docs.map((d) => d.content).pop()}`);
    expect(calendar?.content).toBe("Working day 1 (1 February): accruals posted by Riaan Botha's team.\n\nWorking day 2 (2 February): payables closed by Sipho.");
    expect(docs.find((d) => d.fileName === 'WHO CAN READ THE DESK')?.content).toMatch(/^Everyone in the organisation can read every document on the Desk\./);
  });
});

/* D-06-R1-04, retest 4: Thandiwe asked twice who can read a Desk document and was given the steps to add one both times. The model placed her
   question on adding a document for everyone, and a question placed on something not done by telling Ask ran it. Adding one is done by
   telling Ask (the file, then her yes), so a question about it is answered from the Desk, and asking how still starts it. */
describe('D-06-R1-04: a question about the Desk is answered, not met with the steps to add a document', () => {
  it('adding a document for everyone is done by telling Ask, and asking how starts it', () => {
    const g = GUIDE_BY_KEY.get('a_document_for_everyone')!;
    expect(g.doneByTellingMe).toBe(true);
    expect(g.askingHowStartsIt).toBe(true);
  });

  /* Retest 6 (D-06-R6-02): Sipho's "If I put our supplier payment policy on the Desk, will Megan and Kagiso be able to open it, or only the leads?"
     was read as asking how to add one, and he read the steps. Both readings of a message (Ask's own and the one reading of every message) are told
     that a question about what would follow is a question, so it is answered from the Desk's own "who can read the Desk". */
  it('both readings of a message are told that asking what would follow from doing something is a question, not how to do it', () => {
    const sentence = 'A question about what would follow if they did something, such as who could then open or read it, is a question too, not this and not wants';
    expect(UNDERSTAND_PROMPT).toContain(sentence);
    expect(WHAT_A_MESSAGE_IS_PROMPT).toContain(sentence);
  });
});

describe('D-04-R1-01: a lead confirms what reached her', () => {
  const record: WhatTheRecordHolds = {
    promises: [], lines: [{ id: 'own-1', text: 'Pieter is behind on the field plan', checkIn: 'D2T Field plan', on: 'Monday 11 January', proof: false }], numbers: [], documents: [], firstName: 'Harriet',
    received: [{ id: '4eeb6b54', who: 'Daniel Mwangi', says: 'I sent the borehole yield sheet to Harriet', checkIn: 'Borehole check-in', on: 'Tuesday 12 January', byParticipantId: 'p-harriet' }],
  };
  it('is handed Daniel\'s line to confirm, and only a backed verdict confirms it', () => {
    expect(theCorrectionAsked("Daniel's yield sheet did reach me on 12 January, I have it.", record)).toContain('- 4eeb6b54: Daniel Mwangi said "I sent the borehole yield sheet to Harriet" in Borehole check-in');
    const backed = theVerdictMadeSafe({ verdict: 'backed', found: "Daniel's line about the yield sheet now shows you confirmed it.", received: ['4eeb6b54', 'own-1'] }, record);
    expect(backed?.received).toEqual(['4eeb6b54']);
    expect(theVerdictMadeSafe({ verdict: 'needs_proof', found: 'Which sheet?', received: ['4eeb6b54'] }, record)?.received).toEqual([]);
  });
});
