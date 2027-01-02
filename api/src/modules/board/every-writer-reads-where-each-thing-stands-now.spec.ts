import { whatTheRiskWriterReads } from './the-risk-writer';
import { whereEachThingStandsNow, whatProvesEachItemSaid, whatTheLeadAskedAndWhatCameInSaid } from './where-each-thing-stands-now';
import { theWholeCheckIn } from '../reports/the-whole-check-in-is-read';
import { theirWholeRecord } from '../reports/the-picture-in-plain-sentences';
import { theRoomJudgementTemplate } from '../reports/the-judgement-over-the-answers';
import { theRecordsPrompt } from './the-kind-of-work';

/**
 * EVERY WRITER READS WHERE EACH THING STANDS NOW (20-day run, retest 13, fix plan 13, Q1). The risk writer, the report and the judgement are
 * handed one builder's reading of each target, promise, item's proof and asked field, from each one's owner, and nothing of their own.
 * These play the bed's own records: D2U2 Kitengela yard (D-02-R13-01), R4-03 Masindi vaccine fridges (D-03-R12-01) and S3-12 Chemka kiosk
 * handover (D-12-R13-01, D-12-R13-04).
 */

const aPrisma = (tables: Record<string, any>) => new Proxy(tables, {
  get: (t, model: string) => t[model] ?? new Proxy({}, { get: (_x, method: string) => async () => (/^findMany|groupBy/.test(method) ? [] : /count/.test(method) ? 0 : null) }),
}) as any;

describe('D2U2 Kitengela yard, as Achieng (the lead) is warned: the risk writer reads the overtime at 730 within the limit and the timesheet promise done (D-02-R13-01)', () => {
  const ACHIENG = 'u-achieng';
  const PEOPLE = [
    { id: 'p-achieng', userId: ACHIENG, nameGiven: null, leftAt: null, managingOnly: false, user: { firstName: 'Achieng' } },
    { id: 'p-wairimu', userId: 'u-wairimu', nameGiven: null, leftAt: null, managingOnly: false, user: { firstName: 'Wairimu' } },
  ];
  const prisma = aPrisma({
    ground: { findUnique: async () => ({ id: 'g-d2u2', label: 'D2U2 Kitengela yard', organizationId: 'org', initiatorId: ACHIENG, brief: 'Keep yard overtime for the whole team under 900 dollars a week.', whatACompleteAnswerHolds: [], whoSeesTargets: 'THEIR_OWN', participants: PEOPLE }) },
    workItem: { findMany: async () => [{ id: 'b822de31', kind: 'incident', name: 'two late reefer vessels on Monday night', stage: null, dueAt: null, ownerParticipantId: null, fields: { Cause: 'Wairimu Kamau had 6 hours of reefer downtime this week because of the vessels.' }, sourceEntryId: null }] },
    groundObjective: { findMany: async () => [
      { name: 'Yard overtime a week', target: 900, count: 730, unit: 'dollars', direction: 'LIMIT', ownerParticipantId: null, isADecisionAboutAPerson: false },
      { name: 'Containers stuffed and sealed at Kitengela', target: 60, count: 60, unit: 'containers', direction: null, ownerParticipantId: 'p-hamid', isADecisionAboutAPerson: false },
    ] },
    groundCommitment: { findMany: async () => [
      { id: 'c-ts', text: "I'll have the timesheet totals", participantId: 'p-achieng', whenSaid: 'by Friday', whenSaidWordForWord: true, status: 'DONE', settledBy: 'SAID', settledAt: new Date('2027-01-16T05:07:30Z'), settledWords: 'Yes, overtime for the week totals 710 dollars on the signed timesheets.' },
    ] },
  });

  it('the lead\'s reading says where the overtime target and the timesheet promise stand now; the team\'s reading has the team\'s target and no promise', async () => {
    const reading = (await whatTheRiskWriterReads({ prisma } as any, 'g-d2u2', new Date('2027-01-17T01:00:00Z')))!;
    const said = reading.content.slice(reading.content.indexOf('WHERE EACH TARGET STANDS NOW'));
    console.log(`WHAT THE RISK WRITER IS HANDED FOR ACHIENG (from where each thing stands now):\n${said.split('\n').slice(0, 8).join('\n')}`);
    expect(reading.content).toContain('- Yard overtime a week: 730 dollars, against a limit of 900 dollars, so it is within the limit.');
    /* Changed 22 December 2026: the risk writer says a day in today's year without its year on purpose (fix plan 17, W4, D-03-R17-04). */
    /* Changed 24 December 2026 (the 20-day rebuild on 3ec7c5025): the lead is named by her real id, never "[lead]", which the writer copied into its sentences' refs and the cut then dropped for every reader. */
    expect(reading.content).toContain(`- [c-ts] [p-achieng] Achieng said they would "I'll have the timesheet totals", by Friday. It was done, as [p-achieng] Achieng said on Saturday 16 January, "Yes, overtime for the week totals 710 dollars on the signed timesheets."`);
    /* CHANGED (fix round 28, BA): settledAt is now the day it was done, and the words keep their own day, from the settling line; this stand-in
       record has no lines, so the words are given with no day rather than the day it was done. */
    expect(reading.forTheTeam).toContain('- Yard overtime a week: 730 dollars');
    /* Hamid's own target is his and the lead's: the team's reading says only that a count came in. */
    expect(reading.forTheTeam).not.toContain('Containers stuffed');
    expect(reading.forTheTeam).not.toContain('timesheet totals');
  });
});

describe('R4-03 Masindi vaccine fridges, as everybody reads the report: nobody gave a fridge count, and the writer is told so (D-03-R12-01)', () => {
  const FRAME = [
    { id: 'clinic', asks: 'Which Masindi clinic are you reporting on?' },
    { id: 'fridge-status', asks: 'How are the cold chain fridges at the clinic doing?' },
    { id: 'fridges-working', asks: 'How many cold chain fridges at the clinic are working fine?' },
    { id: 'fridges-with-problems', asks: 'How many cold chain fridges at the clinic are not working or have a problem?' },
  ];
  const prisma = aPrisma({
    ground: { findUnique: async () => ({ whatACompleteAnswerHolds: FRAME }) },
    checkIn: { findMany: async () => [{ sessionNumber: 1, theirAnswerFitted: { participantId: 'p-ruth', values: [
      { fieldId: 'clinic', value: 'Kigulya clinic', said: 'the Kigulya fridge is holding 4 degrees again.' },
      { fieldId: 'fridge-status', value: 'All working fine', option: 'All working fine', said: 'All four clinics read between 3 and 6 degrees this morning.' },
    ] } }] },
  });

  it('each question goes with what came in for it, and the two counts with "nothing has come in for this yet"', async () => {
    const now = await whereEachThingStandsNow(prisma, 'g-r403');
    const asked = whatTheLeadAskedAndWhatCameInSaid(now.asked, (pid) => (pid === 'p-ruth' ? 'Participant A' : null))!;
    const handed = theWholeCheckIn([{ id: 'i-fridge', kind: 'incident', name: 'the fridge at Kigulya clinic', stage: null, dueAt: null, fields: { Site: 'Kigulya' }, ownerLabel: null, stands: null }], { brief: 'Weekly cold chain report from the Masindi clinics.' }, 1, { asked });
    console.log(`WHAT THE REPORT IS HANDED ABOUT THE LEAD'S QUESTIONS:\n${asked}`);
    expect(handed).toContain('- "How many cold chain fridges at the clinic are working fine?": nothing has come in for this yet.');
    expect(handed).toContain('- "How many cold chain fridges at the clinic are not working or have a problem?": nothing has come in for this yet.');
    expect(handed).toContain('- "How are the cold chain fridges at the clinic doing?": Participant A answered "All working fine", in their words "All four clinics read between 3 and 6 degrees this morning."');
    expect(handed).not.toContain('The answers she asked for');
  });
});

describe('S3-12 Chemka kiosk handover, as Lilian reads the judgement: the account is proven, whoever\'s line is only their word (D-12-R13-01)', () => {
  const ITEMS = [
    { id: 'i-account', name: 'account at the Kabarnet branch of the cooperative bank', sourceEntryId: 'l-mercy-letter' },
    { id: 'i-chemka2', name: 'Chemka 2', sourceEntryId: 'l-peter-chemka2' },
  ];
  const prisma = aPrisma({
    recordEntry: { findMany: async () => [{ id: 'l-mercy-letter', standing: 'proved', anchoredDocumentId: 'd-letter', confirmedAt: null, participantId: 'p-mercy', createdAt: new Date('2027-01-16T08:49:47Z') }] },
    itemEvidence: { findMany: async (q: any) => (q?.where?.documentId ? [{ workItemId: 'i-other', documentId: 'd-letter', readAs: 'The stamped bank letter', countsAs: null, shows: null, createdAt: new Date('2027-01-15T23:46:15Z'), participantId: 'p-mercy' }] : []) },
  });

  it('the judgement is handed the account as proven by the bank letter, Chemka 2 as resting on what people said, and Peter\'s line as his word', async () => {
    const now = await whereEachThingStandsNow(prisma, 'g-s312', ITEMS);
    const proven = whatProvesEachItemSaid(ITEMS, now.proof)!;
    console.log(`WHAT THE JUDGEMENT IS HANDED ABOUT PROOF:\n${proven}`);
    expect(proven).toContain('- account at the Kabarnet branch of the cooperative bank: proven by the stamped bank letter.');
    expect(proven).toContain('- Chemka 2: nothing on the record proves it yet; it rests on what people said.');
    const peters = theirWholeRecord({ everythingTheySaid: [{ day: '14 January', text: 'The committee has not opened the bank account', standing: 'said' }], whatTheySent: [] } as any);
    expect(peters.join('\n')).toContain('"The committee has not opened the bank account", their word');
    expect(peters.join('\n')).not.toContain('nothing on record to show it');
    expect(theRoomJudgementTemplate()).toContain('WHAT PROVES EACH ITEM says, from every document and confirmation on the record whoever sent it');
  });
});

describe('S3-12, as Lilian reads Chemka 2: a line that says something was fixed is read as progress on its item (D-12-R13-04)', () => {
  it('the item reader is told to give the detail a fix changed again, as it stands now', () => {
    expect(theRecordsPrompt("an office's open items")).toContain('A line that says something on an item was fixed, done or changed is progress on that item, whatever else it asks for or waits on');
  });
});
