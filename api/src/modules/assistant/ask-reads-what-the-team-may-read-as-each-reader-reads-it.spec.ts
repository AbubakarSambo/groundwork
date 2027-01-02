import { theRecordTheyMayRead } from './a-question-is-answered-from-the-documents';
import { aLineOfNewsWritten } from '../conversation/a-correction-is-kept-on-its-item';

/**
 * ASK READS WHAT THE TEAM MAY READ, AS EACH READER MAY READ IT (retest 24, DD4; Hafsah, 22 December, items 2 and 4).
 *
 * - D-08-R24-02 and D-03-R24-02: a person read only their own words and the report in Ask, so a lead's fact about the work ("The district has
 *   moved the water committee meeting to Friday 29 January.") reached nobody on the team, and a colleague's words reached nobody either.
 * - D-03-R24-01: a line said in Ask after the report was written was read only once the report was written again.
 * - D-12-R24-01: a peer was told nobody was waiting, because who waits on whom was built for the lead alone.
 * - D-08-R23-01: Ask listed an item whose line a later read took away, which the board leaves out.
 *
 * The record lines are filtered by the very where clause each read sends, as the database would; nothing here decides who may read what.
 * What a person reads is checked in the words Ask is handed.
 */
const NOW = new Date('2027-01-19T15:00:00Z');
const GROUND = { id: 'g-r803', label: 'R8-03 Kakumiro water tank repairs', status: 'ACTIVE', initiatorId: 'u-patrick', createdByUserId: 'u-patrick', createdAt: new Date('2027-01-10T09:00:00Z'), startsAt: null, endsAt: null, timelineDays: null, runsUntilEnded: true, cadence: 'WEEKLY', chaseAfterDays: [1], chasingStopped: false, tellTheLead: true, cadenceAnchorDay: 1, whoSeesTargets: 'THEIR_OWN', kindOfWork: 'a funded project' };
const PEOPLE = [
  { id: 'p-patrick', userId: 'u-patrick', leftAt: null as Date | null, first: 'Patrick', last: 'Ssempa', partyType: 'INITIATOR' },
  { id: 'p-moses', userId: 'u-moses', leftAt: null as Date | null, first: 'Moses', last: 'Okwir', partyType: 'PARTICIPANT' },
  { id: 'p-joy', userId: 'u-joy', leftAt: null as Date | null, first: 'Joy', last: 'Achen', partyType: 'PARTICIPANT' },
  { id: 'p-kevin', userId: 'u-kevin', leftAt: new Date('2027-01-15T09:00:00Z') as Date | null, first: 'Kevin', last: 'Mutua', partyType: 'PARTICIPANT' },
];
const REPORT_WRITTEN = new Date('2027-01-19T11:00:00Z');
type Line = { id: string; participantId: string; checkInId: string | null; aboutParticipantId: string | null; type: string; text: string; createdAt: Date; disputedAt: Date | null; replacedAt: Date | null; standing: string | null; saidWordForWord: boolean };
const line = (l: Partial<Line> & Pick<Line, 'id' | 'participantId' | 'text'>): Line => ({ checkInId: null, aboutParticipantId: null, type: 'PROGRESS', createdAt: new Date('2027-01-18T10:00:00Z'), disputedAt: null, replacedAt: null, standing: 'said', saidWordForWord: true, ...l });
const THE_DISTRICT = 'The district has moved the water committee meeting to Friday 29 January.';
const A_REMARK = 'Moses is sloppy with his paperwork and needs watching.';
const JOYS_TANK = 'I repaired the Kasambya tank on Monday and it holds water now.';
const JOYS_TAKEN_BACK = 'The Kakumiro tank is finished.';
const MOSES_AFTER = 'I have repaired the Kyakatemba rainwater tank, leaving six tanks still to go.';
const LINES: Line[] = [
  /* Patrick's news in Ask, on no session, written about nobody (aLineOfNewsWritten). */
  line({ id: 'l-district', participantId: 'p-patrick', text: THE_DISTRICT, createdAt: new Date('2027-01-19T13:59:00Z'), saidWordForWord: false }),
  /* Patrick's remark about Moses, in his own check-in: the lead and Moses only. */
  line({ id: 'l-remark', participantId: 'p-patrick', checkInId: 'c-patrick', aboutParticipantId: 'p-moses', type: 'WORRY', text: A_REMARK }),
  line({ id: 'l-joy', participantId: 'p-joy', checkInId: 'c-joy', text: JOYS_TANK }),
  line({ id: 'l-joy-back', participantId: 'p-joy', checkInId: 'c-joy', text: JOYS_TAKEN_BACK, disputedAt: new Date('2027-01-18T12:00:00Z') }),
  /* Moses's news, said in Ask after the report was written. */
  line({ id: 'l-moses-after', participantId: 'p-moses', text: MOSES_AFTER, createdAt: new Date('2027-01-19T13:50:00Z'), saidWordForWord: false }),
];
const WAITS = [
  { id: 'w-joy', groundId: 'g-r803', fromParticipantId: 'p-joy', onParticipantId: 'p-patrick', onLabel: null, what: 'approval of 8,500 shillings to buy a pressure switch', status: 'WAITING', clearedAt: null, createdAt: new Date('2027-01-18T09:00:00Z'), updatedAt: new Date('2027-01-18T09:00:00Z'), waitingSince: null, workItem: null },
];
const ITEMS = [
  { id: 'i-guesthouse', groundId: 'g-r803', kind: 'stakeholder', name: 'Kakumiro district water office', stage: null, fields: {}, ownerParticipantId: 'p-patrick', sourceEntryId: 'l-district' },
  /* Read from a line a later read of the same check-in no longer held, and took away. */
  { id: 'i-baraka', groundId: 'g-r803', kind: 'stakeholder', name: 'Baraka', stage: null, fields: {}, ownerParticipantId: 'p-patrick', sourceEntryId: 'l-gone' },
];

/* Prisma's filter language, as much of it as these reads send: equality, null, in, notIn, not, equals, gt, OR, NOT and the participant relation. */
function fits(row: any, where: any): boolean {
  if (!where) return true;
  return Object.entries(where).every(([k, c]: [string, any]) => {
    if (k === 'OR') return (c as any[]).some((w) => fits(row, w));
    if (k === 'AND') return (c as any[]).every((w) => fits(row, w));
    if (k === 'NOT') return !(Array.isArray(c) ? c : [c]).some((w) => fits(row, w));
    if (k === 'participant') return fits(PEOPLE.map((p) => ({ ...p, groundId: 'g-r803' })).find((p) => p.id === row.participantId) ?? {}, c);
    const v = row[k] ?? null;
    if (c === null || typeof c !== 'object' || c instanceof Date) return v === c;
    if ('in' in c && !c.in.includes(v)) return false;
    if ('notIn' in c && c.notIn.includes(v)) return false;
    if ('not' in c && (c.not === null ? v === null : v === c.not)) return false;
    if ('equals' in c && v !== c.equals) return false;
    if ('gt' in c && !(v && new Date(v).getTime() > new Date(c.gt).getTime())) return false;
    return true;
  });
}

function aBed(): any {
  return {
    organization: { findUnique: jest.fn(async () => ({ personJudgementsOn: false })) },
    organizationMembership: { findUnique: jest.fn(async () => ({ role: 'MEMBER' })) },
    ground: {
      findMany: jest.fn(async ({ where }: any) => (where?.NOT ? [] : (where?.OR ?? []).some((c: any) => c.initiatorId === GROUND.initiatorId || PEOPLE.some((p) => p.userId === c.participants?.some?.userId)) ? [GROUND] : [])),
      findUnique: jest.fn(async () => ({ whoSeesTargets: GROUND.whoSeesTargets })),
    },
    groundParticipant: {
      findMany: jest.fn(async ({ where }: any) => PEOPLE.filter((p) => fits({ ...p, groundId: 'g-r803' }, where))
        .map((p) => ({ id: p.id, userId: p.userId, email: null, nameGiven: null, leftAt: p.leftAt, user: { firstName: p.first, lastName: p.last } }))),
    },
    user: { findMany: jest.fn(async () => PEOPLE.map((u) => ({ id: u.userId, firstName: u.first, lastName: u.last }))) },
    checkIn: { findMany: jest.fn(async () => []) },
    recordEntry: { findMany: jest.fn(async ({ where }: any) => LINES.filter((l) => fits(l, where)).map((l) => ({ ...l, checkIn: null }))) },
    groundDependency: { findMany: jest.fn(async ({ where }: any) => WAITS.filter((w) => fits(w, where))) },
    workItem: { findMany: jest.fn(async ({ where }: any) => ITEMS.filter((i) => fits(i, where))) },
    itemEvidence: { findMany: jest.fn(async () => []) },
    groundDocument: { findMany: jest.fn(async () => []) },
    report: { findUnique: jest.fn(async () => ({ builtAt: REPORT_WRITTEN, releasedAt: null, releasedSessions: [] })) },
  };
}

const asRead = async (userId: string) => (await theRecordTheyMayRead(aBed(), { organizationId: 'o', userId }, NOW))
  .filter((d) => d.fileName === `the record of ${GROUND.label}`).map((d) => d.content).join('\n');

describe('Ask reads what the team may read, as each reader reads it (retest 24, DD4)', () => {
  it('Moses reads Patrick\'s fact about the work, Joy\'s words and who waits on whom by name, and Patrick\'s remark about him', async () => {
    const said = await asRead('u-moses');
    expect(said).toContain(`Patrick Ssempa said "${THE_DISTRICT}"`);
    expect(said).toContain(`Joy Achen said "${JOYS_TANK}"`);
    expect(said).toContain('Joy Achen is waiting on Patrick Ssempa for approval of 8,500 shillings to buy a pressure switch. Joy Achen said so on Monday 18 January.');
    expect(said).toContain('WHO IS WAITING ON SOMEBODY IN THIS CHECK-IN, each person once: 1 (Joy Achen)');
    /* A remark about him is his to read, and the lead's (batch 2, item 1). */
    expect(said).toContain(A_REMARK);
    /* What Joy took back, nobody reads as now. */
    expect(said).not.toContain(JOYS_TAKEN_BACK);
  });

  it('Joy reads Patrick\'s fact and Moses\'s news, never Patrick\'s remark about Moses, and is told she is the one waiting', async () => {
    const said = await asRead('u-joy');
    expect(said).toContain(`Patrick Ssempa said "${THE_DISTRICT}"`);
    expect(said).toContain(`Moses Okwir said "${MOSES_AFTER}"`);
    expect(said).toContain('You are waiting on Patrick Ssempa for approval of 8,500 shillings to buy a pressure switch. You said so on Monday 18 January.');
    expect(said).not.toContain(A_REMARK);
    expect(said).not.toMatch(/sloppy/);
  });

  it('Patrick, who runs it, reads Moses\'s line said in Ask after the report was written, said as how it stands now', async () => {
    const said = await asRead('u-patrick');
    expect(said).toContain(`Moses Okwir said "${MOSES_AFTER}"`);
    expect(said).toContain('A line newer than the report is how it stands now, whatever the report says.');
  });

  it('Kevin, who has left the check-in, reads nothing of the others and nothing of who waits', async () => {
    const said = await asRead('u-kevin');
    expect(said).not.toContain(THE_DISTRICT);
    expect(said).not.toContain(JOYS_TANK);
    expect(said).not.toMatch(/pressure switch|WHO IS WAITING/);
  });

  it('a member in none of it reads nothing', async () => {
    const docs = await theRecordTheyMayRead(aBed(), { organizationId: 'o', userId: 'u-george' }, NOW);
    expect(docs.map((d) => d.content).join('\n')).not.toMatch(/district|Kasambya|pressure switch|Kyakatemba/);
  });

  it('Ask lists the items the board lists: one whose line a later read took away is not on record (D-08-R23-01)', async () => {
    const said = await asRead('u-patrick');
    expect(said).toMatch(/\{"id":"[^"]+","name":"Kakumiro district water office","kind":"stakeholder"/);
    expect(said).not.toMatch(/"name":"Baraka"/);
  });
});

describe('news is about nobody (retest 24, D-03-R24-02)', () => {
  it('Patrick\'s news on Moses\'s line is kept as a fact about the work, which the team reads, never as about Moses', async () => {
    const created: any[] = [];
    const db: any = {
      groundCommitment: { findMany: jest.fn(async () => []), update: jest.fn(async () => ({})) },
      recordEntry: {
        findUnique: jest.fn(async () => ({ participantId: 'p-moses', participant: { groundId: 'g-r803' } })),
        create: jest.fn(async ({ data }: any) => { created.push(data); return { id: 'l-new', ...data }; }),
      },
      groundParticipant: { findFirst: jest.fn(async () => ({ id: 'p-patrick', ground: { label: GROUND.label } })) },
    };
    const made = await aLineOfNewsWritten(db, { about: 'l-moses-plan', says: THE_DISTRICT, kind: 'PROGRESS', userId: 'u-patrick', on: NOW });
    expect(made).toEqual({ id: 'l-new', checkIn: GROUND.label });
    expect(created).toHaveLength(1);
    expect(created[0]).toMatchObject({ participantId: 'p-patrick', checkInId: null, aboutParticipantId: null, text: THE_DISTRICT });
  });
});

/*
 * WHAT WAS JUST SAID IS IN WHAT ASK READS AT ONCE, AS IT MAY BE READ (the 21 December demo run, recording 9, F5.E5 and F5.E6). Hajiya Fatima
 * asked "Tell me more about number 2" a minute after Tunde wrote that the ministry had replied on the packaging machinery. Ask waited up to five
 * minutes for his reads to land, they ran back to back for seven, and her answer came six minutes late and without his words. The account now
 * holds every message no read holds yet as its person's own words, so Ask reads them at once and waits for nothing. Until the read says whom
 * they are about, they are read by the lead and by whoever said them, and by nobody else.
 */
describe('what was just said and not read yet is in what Ask reads at once, for the lead and the person who said it only', () => {
  const JOYS_NEWS = 'The district engineer has signed off the Kasambya tank, and the Nyamarunda pump has broken again.';
  const aBedWithJoysNews = () => {
    const bed = aBed();
    /* Joy's check-in: her first message is in its read, the second came after it and no read holds it yet. */
    bed.checkIn.findMany = jest.fn(async (q: any) => (q?.select?.turns ? [{
      id: 'c-joy', participantId: 'p-joy', sessionNumber: 2,
      sessionReport: { kind: 'assessment', version: 1, messages: [{ turnId: 't-1' }], measure: { readyAt: '2027-01-19T14:40:00Z' } },
      turns: [{ id: 't-1', content: JOYS_TANK, createdAt: new Date('2027-01-19T14:30:00Z') }, { id: 't-2', content: JOYS_NEWS, createdAt: new Date('2027-01-19T14:59:00Z') }],
    }] : []));
    return bed;
  };
  const asReadNow = async (userId: string) => (await theRecordTheyMayRead(aBedWithJoysNews(), { organizationId: 'o', userId }, NOW))
    .filter((d) => d.fileName === `the record of ${GROUND.label}`).map((d) => d.content).join('\n');

  it('Patrick, who runs it, reads Joy\'s newest words a minute after she said them, with nothing to wait for', async () => {
    const said = await asReadNow('u-patrick');
    console.log(`WHAT ASK READS FOR PATRICK A MINUTE AFTER JOY SPOKE\n${said.split('\n').filter((l) => /Joy Achen said/.test(l)).join('\n')}`);
    expect(said).toContain(`Joy Achen said "${JOYS_NEWS}"`);
    /* The message the read holds is on record already, and is not said twice. */
    expect(said.split(JOYS_TANK).length - 1).toBeLessThanOrEqual(1);
  });

  it('Joy reads her own words; Moses does not read them until the read says whom they are about', async () => {
    expect(await asReadNow('u-joy')).toContain(`you said "${JOYS_NEWS}"`);
    expect(await asReadNow('u-moses')).not.toContain(JOYS_NEWS);
  });
});
