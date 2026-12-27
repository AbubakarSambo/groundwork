import { rebuildThePersonsRecords, readThePersonsRecord } from './the-persons-record-store';
import { theRecordInWords } from './the-persons-record-in-words';
import { aPersonRecordTable } from './the-persons-record-bed';
import { THE_LEAD, thePerson, theReader } from '../conversation/who-may-read-a-line';

/**
 * ONE RECORD FOR EACH PERSON, KEPT WHOLE, READ BY EACH READER AS THE OWNER LETS THEM (one-source audit, R1, 20 December).
 *
 * The person's record is one stored row served to the person and to the lead. R1 built it from the person's lines as the person may read
 * them, so a line the assessment read as "cannot be true" left the record for the lead too, and her view of Wanjiru narrowed. The row is
 * now built from every line of theirs, as the lead reads them, with each line's standing kept, and each reader is served what
 * who-may-read-a-line.ts lets them read: the lead all of it, Wanjiru none of the line that cannot be true.
 */
const LEAD_USER = 'u-lead';
const WANJIRU = 'p-wanjiru';
const MONDAY = new Date('2026-12-14T09:00:00Z');
const NOW = new Date('2026-12-15T18:00:00Z');

function theCheckIn() {
  const lines = [
    { id: 'l-kilele', participantId: WANJIRU, checkInId: 'c1', type: 'PROGRESS', text: 'Kilele Stores paid the March invoice.', createdAt: MONDAY, standing: null, aboutParticipantId: null },
    { id: 'l-baraka', participantId: WANJIRU, checkInId: 'c1', type: 'PROGRESS', text: 'Baraka Traders paid in full.', createdAt: MONDAY, standing: 'cannot be true', aboutParticipantId: null },
  ];
  const asked: any[] = [];
  const personRecord = aPersonRecordTable();
  const prisma: any = {
    ground: {
      findUnique: jest.fn(async () => ({
        id: 'g1', label: 'Collections', organizationId: null, kindOfWork: null, initiatorId: LEAD_USER, cadence: 'WEEKLY', organization: { timeZone: 'Africa/Nairobi' },
        participants: [{ id: WANJIRU, userId: 'u-wanjiru', managingOnly: false, joinedAt: new Date('2026-12-01T00:00:00Z'), user: { firstName: 'Wanjiru', lastName: 'Kamau' } }],
      })),
    },
    checkIn: { findMany: jest.fn(async () => [{ id: 'c1', participantId: WANJIRU, sessionNumber: 1, status: 'COMPLETED', availableFrom: new Date('2026-12-14T05:00:00Z'), createdAt: new Date('2026-12-14T05:00:00Z'), completedAt: MONDAY, specificityLevel: 'specific', _count: { turns: 1 },
      /* The read holds each of her claim lines as her own work done (retest 26, cause P). */
      sessionReport: { kind: 'assessment', version: 1, claims: lines.map((l: any) => ({ words: l.text, isWork: true })) } }]) },
    recordEntry: { findMany: jest.fn(async (q: any) => { asked.push(q.where); return lines; }) },
    personRecord,
  };
  return { prisma, asked };
}

async function whatEachReads() {
  const { prisma, asked } = theCheckIn();
  await rebuildThePersonsRecords(prisma, 'g1', NOW);
  const read = async (reader: any, self: boolean) => {
    const stored = await readThePersonsRecord(prisma, WANJIRU, reader);
    const words = theRecordInWords(stored!.record, stored!.coaching, { self, firstName: 'Wanjiru' }, 'Collections');
    return { stored: stored!, text: [words.heading, words.note, ...words.parts.flatMap((x) => [x.heading, x.says, x.toChange ?? '', ...x.evidence])].filter(Boolean).join('\n') };
  };
  return { asked, lead: await read(THE_LEAD, false), wanjiru: await read(theReader(false, WANJIRU), true) };
}

describe('the person\'s record is kept whole, and each reader reads what the owner of who may read a line lets them', () => {
  it('the record is built from every line of hers, as the lead reads them, with each line\'s standing kept', async () => {
    const { asked, lead } = await whatEachReads();
    expect(asked[0].NOT).toBeUndefined();
    expect(lead.stored.record.lines?.['l-baraka']?.standing).toBe('cannot be true');
  });

  it('the lead reads both of Wanjiru\'s claims, the one read as cannot be true included, as she did before R1', async () => {
    const { lead } = await whatEachReads();
    console.log(`WHAT THE LEAD READS\n${lead.text}`);
    expect(lead.stored.record.summary.claims).toBe(2);
    expect(lead.text).toContain('Kilele Stores paid the March invoice.');
    expect(lead.text).toContain('Baraka Traders paid in full.');
  });

  it('Wanjiru reads her own record without the line read as cannot be true, and its counts agree with what she reads', async () => {
    const { wanjiru } = await whatEachReads();
    console.log(`WHAT WANJIRU READS\n${wanjiru.text}`);
    expect(wanjiru.stored.record.summary.claims).toBe(1);
    expect(wanjiru.text).toContain('Kilele Stores paid the March invoice.');
    expect(wanjiru.text).not.toContain('Baraka');
    /* Nothing of the line she may not read is served to her, not even its standing. */
    expect(JSON.stringify(wanjiru.stored.record)).not.toContain('cannot be true');
  });

  it('the person is read as a person, and as the lead only where she runs the check-in', () => {
    expect(theReader(false, WANJIRU)).toEqual(thePerson(WANJIRU));
    expect(theReader(true, WANJIRU)).toEqual(THE_LEAD);
  });
});
