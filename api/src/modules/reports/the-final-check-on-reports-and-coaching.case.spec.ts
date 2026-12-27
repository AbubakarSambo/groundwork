import { ReportsService } from './reports.service';
import { everyLineTheFinalCheckPasses } from '../conversation/the-final-check';
import { whatTheRecordHolds } from '../conversation/what-the-record-holds';

/*
 * THE FINAL CHECK ON A REPORT BEFORE IT IS STORED, AND ON COACHING AS IT IS SERVED (quality runs 1 and 2). Without it, the label below
 * is stored or served as written.
 *
 * These tests used to assert that "twelve refills a year across forty shops" was cut as a number the record's texts did not hold. Step 5
 * of the one-source plan (24 December 2026) deleted that list: on the 20-day rebuild it cut mostly true lines, like the maize tonnes and
 * the wait since 14 January below, which a person now reads whole. A label on a person is still removed.
 */
const quiet = { warn: () => undefined, log: () => undefined };
const prisma = {
  groundParticipant: { findMany: async () => [
    { id: 'p-h', partyType: 'PARTICIPANT', nameGiven: 'Hassan Mwenda', createdAt: new Date('2026-10-01'), user: { firstName: 'Hassan', lastName: 'Mwenda' } },
    { id: 'p-e', partyType: 'INITIATOR', nameGiven: 'Esther Wanjiru', createdAt: new Date('2026-09-30'), user: { firstName: 'Esther', lastName: 'Wanjiru' } },
  ] },
  groundDependency: { findMany: async () => [] },
  recordEntry: { findMany: async () => [{ participantId: 'p-h', text: 'I restock the shops in Kisii once a month.' }] },
  ground: { findUnique: async () => ({ brief: 'Sell kits in Kisii.', label: 'Kits', participants: [], objectives: [{ name: 'kits a week', target: '8' }] }) },
};

describe('a report before it is stored', () => {
  it('keeps the true counts and loses the label on a person', async () => {
    const stored = {
      sharedPicture: 'By Friday, 330 of the 400 maize tonnes had arrived at the Kitale store. 3 of 4 people checked in this week.',
      findings: ['Hassan Mwenda is stuck and not chasing.', 'You restock the shops in Kisii once a month.'],
      overTime: { line: '3 of 4 people checked in this week.' },
    };
    const held = await whatTheRecordHolds(prisma, { groundId: 'g-1', value: stored, codeWrote: { overTime: stored.overTime } });
    const r = everyLineTheFinalCheckPasses(stored, held, { log: quiet });
    expect(r.value.sharedPicture).toBe('By Friday, 330 of the 400 maize tonnes had arrived at the Kitale store. 3 of 4 people checked in this week.');
    expect(r.value.findings).toEqual(['You restock the shops in Kisii once a month.']);
    expect(r.value.overTime).toEqual({ line: '3 of 4 people checked in this week.' });
  });
});

describe('coaching as it is served', () => {
  it('Hassan reads his own true lines and not the label', () => {
    const svc: any = Object.create(ReportsService.prototype);
    svc.logger = quiet;
    const blame = { people: ['Hassan Mwenda', 'Esther Wanjiru'], lead: 'Esther Wanjiru', waits: [], theirOwnWords: [{ name: 'Hassan Mwenda', text: 'I restock the shops in Kisii once a month.' }], speaker: { name: 'Hassan Mwenda', isTheReader: true } };
    const note = { text: 'You are a blame shifter. Since Thursday 14 January, you have been waiting on Esther Wanjiru for the price list. You restock the shops in Kisii once a month, so ask Esther Wanjiru what else would help.' };
    const served = svc.readAsItWillBeRead(note, 'g-1', 'the coaching note', ['I restock the shops in Kisii once a month.'], blame);
    console.log(`HASSAN READS: ${served.text}`);
    expect(served.text).toBe('Since Thursday 14 January, you have been waiting on Esther Wanjiru for the price list. You restock the shops in Kisii once a month, so ask Esther Wanjiru what else would help.');
  });
});
