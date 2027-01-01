import { readFileSync } from 'fs';
import { join } from 'path';
import { ConversationService } from './conversation.service';
import { anAssessmentHolding } from './an-assessment-for-a-spec';
import { BoardListener } from '../board/board.listener';
import { theStagesKept } from '../board/a-deals-stages-are-kept';
import { whenTheWaitBegan } from '../board/the-blockers';
import { theDaySaid, whenALineWasSaid } from '../reports/an-item-and-its-history';
import { inTheOrganisationsDay } from '../../common/the-organisations-own-day';

/**
 * A LINE, AN ITEM AND A BLOCKER ARE DATED BY THE MESSAGE THEY CAME FROM (Msingi round 6, R5-8 and M22; findings U3, U8, N2).
 *
 * Kito wrote at 09:20 on Wednesday 11 November that the Nakuru cold room was warm, and Imani wrote at 15:10 the same day that she was
 * waiting for the count file from Lerato. Their check-ins were closed by the clock that night, and the record's lines, the item and
 * the blocker were each dated by when they were written: Baraka read the cold room "logged on 12 November" and "This was raised once,
 * on 12 November". Played here with the real pack lines, closed on 12 November, and read in Nairobi as Baraka reads them.
 */
const PACK = JSON.parse(readFileSync(join(__dirname, '../../../../tests/second-org/pack/manifest.json'), 'utf8'));
const theEvent = (id: string) => (PACK.events ?? PACK).find((e: any) => e.id === id);
const KITO = theEvent('w02-stock-02');
const IMANI = theEvent('w02-stock-06');
const CLOSED = new Date('2026-11-12T00:31:11Z');
const inNairobi = <T>(work: () => T): T => inTheOrganisationsDay('Africa/Nairobi', work);

/* The assessment of one check-in: the person's one message, with its own time, and the items read from it. */
function theAssessmentOf(said: string, at: string, parts: { workUpdates?: string[]; blockers?: { words: string; what: string; onName: string }[] }) {
  const a: any = anAssessmentHolding();
  a.messages = [{ n: 1, turnId: 't1', where: 'check-in', at: new Date(at).toISOString() }];
  const item = (section: string, i: number, x: object) => ({ id: `r1.${section}.${i}`, from: [1], whoMaySee: 'the people in this check-in', saidWordForWord: true, ...x });
  a.workUpdates = (parts.workUpdates ?? []).map((words, i) => item('workUpdates', i, { words }));
  a.blockers = (parts.blockers ?? []).map((b, i) => item('blockers', i, { ...b, status: 'WAITING' }));
  a.about = { ...a.about, endedAt: CLOSED.toISOString() };
  return { a, said };
}

function aCheckIn(id: string, who: { pid: string; first: string; last: string }, assessed: { a: any; said: string }) {
  const lines: any[] = [];
  const waits: any[] = [];
  const prisma: any = new Proxy({
    ground: { findMany: jest.fn(async () => []), findUnique: jest.fn(async () => ({ mode: 'SHARED', scenario: 'PULSE_CHECK', organizationId: 'org-msingi', participants: [{ id: who.pid, email: 'x@x.test', user: { firstName: who.first, lastName: who.last } }, { id: 'p-lerato', email: 'l@x.test', user: { firstName: 'Lerato', lastName: 'Ndlovu' } }] })) },
    conversationTurn: {
      findMany: jest.fn(async () => [{ role: 'PERSON', content: assessed.said, createdAt: new Date(assessed.a.messages[0].at) }]),
      findFirst: jest.fn(async () => ({ createdAt: new Date(assessed.a.messages[0].at) })),
    },
    groundParticipant: { findMany: jest.fn(async () => [{ nameGiven: null, user: { firstName: who.first, lastName: who.last } }, { nameGiven: null, user: { firstName: 'Lerato', lastName: 'Ndlovu' } }]) },
    checkIn: {
      findUnique: jest.fn(async ({ select }: any) => (select?.sessionReport ? { sessionReport: assessed.a } : { sessionNumber: 2, completedAt: CLOSED, startedAt: new Date(assessed.a.messages[0].at), createdAt: CLOSED })),
      findMany: jest.fn(async () => []),
    },
    recordEntry: {
      findMany: jest.fn(async () => []),
      createMany: jest.fn(async (x: any) => { lines.push(...x.data.map((d: any, i: number) => ({ id: `${id}-line-${i}`, ...d }))); return { count: x.data.length }; }),
    },
    groundDependency: {
      findMany: jest.fn(async () => []),
      create: jest.fn(async (x: any) => { waits.push(x.data); return { id: `${id}-wait`, ...x.data }; }),
      update: jest.fn(async (x: any) => x),
    },
  }, {
    get(target: any, prop: string) {
      if (!(prop in target) && typeof prop === 'string' && !prop.startsWith('$') && prop !== 'then') {
        target[prop] = { findMany: jest.fn(async () => []), findFirst: jest.fn(async () => null), findUnique: jest.fn(async () => null), count: jest.fn(async () => 0), update: jest.fn(async (a: any) => a), updateMany: jest.fn(async () => ({ count: 0 })), createMany: jest.fn(async () => ({ count: 0 })) };
      }
      return target[prop];
    },
  });
  const svc: any = new ConversationService(prisma, {} as any, {} as any, {} as any, { emit: jest.fn() } as any, {} as any, {} as any, {} as any, { emit: jest.fn(() => Promise.resolve()) } as any, {} as any);
  return { svc, lines, waits };
}

/* The board's reading of the cold room line into an item, as the item reader does after the close (board.listener.ts). */
async function theItemFrom(line: any) {
  const items: any[] = [];
  const prisma: any = {
    ground: { findUnique: jest.fn(async () => ({ id: 'g-stock', organizationId: 'org-msingi', kindOfWork: "an office's open items", workStages: null, brief: null, whatACompleteAnswerHolds: null, participants: [{ id: 'p-kito', nameGiven: null, partyType: 'PARTICIPANT', user: { firstName: 'Kito', lastName: 'Otieno' } }] })), findMany: jest.fn(async () => []) },
    platformSetting: { findUnique: jest.fn(async () => null) },
    organization: { findUnique: jest.fn(async () => ({ billWord: null, timeZone: 'Africa/Nairobi' })) },
    user: { findMany: jest.fn(async () => []) },
    person: { findMany: jest.fn(async () => []) },
    recordEntry: { findMany: jest.fn(async ({ where }: any) => (where?.checkInId ? [line] : [])) },
    workItem: {
      findMany: jest.fn(async () => items.map((i) => ({ ...i }))),
      create: jest.fn(async ({ data }: any) => { const made = { id: `w-${items.length + 1}`, createdAt: new Date(), ...data }; items.push(made); return made; }),
      update: jest.fn(async ({ where, data }: any) => Object.assign(items.find((i) => i.id === where.id), data)),
    },
    itemEvidence: { findMany: jest.fn(async () => []) },
  };
  const extract = jest.fn(async () => ({ records: [{ lineId: line.id, kind: 'office item', name: 'Cold room', stage: 'Logged' }] }));
  const listener = new BoardListener(prisma, { extract } as any);
  await (listener as any).readTheRecordsFrom({ groundId: 'g-stock', checkInId: line.checkInId });
  return { items, asked: String((extract.mock.calls[0] as any)?.[1]?.[0]?.content ?? '') };
}

describe('a line, its item and its blocker say the day the person said it, not the day the check-in closed', () => {
  it('the pack holds the two messages, on Wednesday 11 November in Nairobi', () => {
    expect(KITO).toMatchObject({ from: 'kito', at: '2026-11-11T09:20:00+03:00' });
    expect(IMANI).toMatchObject({ from: 'imani', at: '2026-11-11T15:10:00+03:00' });
  });

  it("Kito's cold room: the line and the item made from it are dated 11 November, though his check-in closed on 12 November", async () => {
    const kito = aCheckIn('c-kito', { pid: 'p-kito', first: 'Kito', last: 'Otieno' }, theAssessmentOf(KITO.text, KITO.at, { workUpdates: ['Cold room is a bit warm, 9 to 11.'] }));
    await kito.svc.writeTheRecordFromTheAssessment({ id: 'c-kito', participantId: 'p-kito', groundId: 'g-stock' });
    const line = kito.lines.find((l) => l.text === 'Cold room is a bit warm, 9 to 11.');
    expect(line.createdAt.toISOString()).toBe('2026-11-11T06:20:00.000Z');
    expect(inNairobi(() => theDaySaid(whenALineWasSaid(line)))).toBe('11 November');

    const { items, asked } = await inNairobi(() => theItemFrom(line));
    /* The item reader is told the day it was said, in the organisation's own day. */
    expect(asked).toContain(`[${line.id}] On 2026-11-11, Kito Otieno said: Cold room is a bit warm, 9 to 11.`);
    expect(items).toHaveLength(1);
    expect(items[0].createdAt.toISOString()).toBe('2026-11-11T06:20:00.000Z');
    const [logged] = theStagesKept(items[0].fields);
    expect(logged).toMatchObject({ stage: 'Logged', on: '2026-11-11T06:20:00.000Z' });
    expect(inNairobi(() => theDaySaid(logged.on))).toBe('11 November');
  });

  it("Imani's wait for Lerato's count file: the line and the blocker are raised on 11 November, as Baraka reads it", async () => {
    const imani = aCheckIn('c-imani', { pid: 'p-imani', first: 'Imani', last: 'Wanjiru' }, theAssessmentOf(IMANI.text, IMANI.at, {
      workUpdates: ['Nakuru variance after the first week is 0.8 percent, good.'],
      blockers: [{ words: 'I am waiting for the count file from Lerato.', what: 'the count file', onName: 'Lerato' }],
    }));
    await imani.svc.writeTheRecordFromTheAssessment({ id: 'c-imani', participantId: 'p-imani', groundId: 'g-stock' });
    expect(imani.lines.length).toBeGreaterThan(0);
    expect(imani.lines.every((l) => l.createdAt.toISOString() === '2026-11-11T12:10:00.000Z')).toBe(true);

    await imani.svc.extractDependencies('c-imani', 'p-imani', 'g-stock');
    expect(imani.waits).toHaveLength(1);
    expect(imani.waits[0]).toMatchObject({ onParticipantId: 'p-lerato', createdAt: new Date('2026-11-11T12:10:00.000Z') });
    const raised = inNairobi(() => whenTheWaitBegan({ createdAt: imani.waits[0].createdAt }, new Date('2026-11-18T06:00:00Z')));
    expect(raised?.says).toBe('This wait began on or before 11 November.');
  });

  it("the day said is the organisation's day: words written late in the evening in Nairobi are that day there, not the next one in UTC, and the other way round", () => {
    expect(inNairobi(() => theDaySaid('2026-11-11T22:30:00Z'))).toBe('12 November');
    expect(inNairobi(() => theDaySaid('2026-11-11T20:30:00Z'))).toBe('11 November');
  });
});
