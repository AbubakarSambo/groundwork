import { ReportsService } from './reports.service';
import { THE_LINES_REWRITTEN } from './every-line-is-read-before-it-is-kept';
import { THE_PICTURE_SCHEMA } from './the-picture-in-plain-sentences';
import { THE_JUDGEMENT_SCHEMA, THE_ROOM_JUDGEMENT_SCHEMA } from './the-judgement-over-the-answers';
import { theFingerprintsOf } from '../account/the-record-changed';
import { aModelWhoseCheckFindsNothing } from '../account/the-writers-check.stand-in';

/**
 * A DOCUMENT THAT CAME IN WHILE THE REPORT WAS BEING WRITTEN IS WRITTEN INTO THE NEXT ONE (Halden round 3, group 15 review; R75).
 *
 * A report takes minutes to write. The report was stamped with the moment it was stored, after the model had answered, so Tunde's cash book,
 * sent while Ebele's report was being written, was older than the report it is not in, and the hourly catch-up never wrote the report again.
 * The report is now stamped with the moment its record was read, before anything is read.
 *
 * Changed 6 December (Msingi round 7, R7-13): stamped with when what it read came in, its newest line or document, read together. A start
 * stamp made a document filed seconds after the start, which the rewrite then read, look newer than the report, and the catch-up wrote it
 * again 20 minutes on. The first case asserted the start stamp; it now asserts the stamp of what was read, and the second case is new.
 *
 * Changed 24 December (one-source plan, step 3): the report keeps the fingerprint of the record it read, taken before anything is read, and
 * the record-changed event writes it again when the record's fingerprint is not that one (account/the-record-changed.ts). The hourly
 * catch-up's timestamp test is gone, so both cases now assert the fingerprint kept; `builtAt` is when the record was read.
 */
const PARTICIPANTS = ['Ebele', 'Musa', 'Tunde'].map((first, i) => ({
  id: `pid-${i + 1}`, partyType: i === 0 ? 'INITIATOR' : 'PARTICIPANT', createdAt: new Date('2026-11-01'), userId: `uid-${i + 1}`, email: `${first.toLowerCase()}@halden.test`,
  roleAsDescribed: null, remitAsGiven: null, managingOnly: false, nameGiven: null, organisationGiven: null, user: { firstName: first, lastName: 'Test', email: `${first.toLowerCase()}@halden.test` },
}));
const ROWS = PARTICIPANTS.map((p) => ({ participantId: p.id, sessionNumber: 1, status: 'COMPLETED', isSetup: false, turns: [] as any[] }));
const RECORD = PARTICIPANTS.map((p, i) => ({ id: `r${i}`, participantId: p.id, participant: { id: p.id }, checkIn: { sessionNumber: 1 }, type: 'PROGRESS', text: `Line ${i} about the IDEC clearances.`, disputedAt: null, saidWordForWord: true, createdAt: new Date('2026-11-09T10:00:00Z') }));

function harness() {
  const upserts: any[] = [];
  let documentCameAt: Date | null = null;
  const matches = (r: any, where: any = {}) =>
    (where.sessionNumber === undefined || r.sessionNumber === where.sessionNumber) &&
    (where.status === undefined || (where.status.in ? where.status.in.includes(r.status) : r.status === where.status));
  const prisma: any = new Proxy({
    ground: { findUnique: jest.fn(async () => ({ id: 'g-idec', initiatorId: 'uid-1', organizationId: 'o1', scenario: 'DRIFT', label: 'IDEC', brief: 'The IDEC clearances.', peopleWorkTogether: true, participants: PARTICIPANTS })), update: jest.fn(async () => ({})) },
    user: { findUnique: jest.fn(async () => ({ role: 'MEMBER', organizationId: 'o1' })) },
    groundParticipant: { findMany: jest.fn(async (a: any) => (a?.select?.checkIns ? PARTICIPANTS.map((p) => ({ ...p, checkIns: ROWS.filter((r) => r.participantId === p.id && matches(r, a.select.checkIns.where)) })) : PARTICIPANTS)), findFirst: jest.fn(async () => null) },
    recordEntry: { findMany: jest.fn(async () => RECORD), count: jest.fn(async () => RECORD.length), findFirst: jest.fn(async () => null) },
    checkIn: {
      count: jest.fn(async () => 3),
      findMany: jest.fn(async (a: any) => ROWS.filter((r) => matches(r, a?.where))),
      aggregate: jest.fn(async () => ({ _max: { sessionNumber: 1 } })),
      findFirst: jest.fn(async () => ({ specificityDimensions: null, sessionNumber: 1 })),
    },
    groundDocument: {
      count: jest.fn(async () => 0), groupBy: jest.fn(async () => []), findFirst: jest.fn(async () => null),
      /* Tunde's cash book is on the record once it came. */
      findMany: jest.fn(async () => (documentCameAt ? [{ id: 'd-cash-book', participantId: 'pid-3', createdAt: documentCameAt }] : [])),
    },
    adminProfile: { findUnique: jest.fn(async () => null), upsert: jest.fn(async () => ({})) },
    report: { findUnique: jest.fn(async () => null), upsert: jest.fn(async (a: any) => { upserts.push(a); return { id: 'r1', groundId: 'g-idec', ...a.create }; }), update: jest.fn(async () => ({})) },
  } as any, {
    get(target, prop: string) {
      if (prop in target) return target[prop];
      if (prop === 'then' || typeof prop === 'symbol') return undefined;
      target[prop] = new Proxy({}, { get: (_t, m: string) => (m === 'count' ? jest.fn(async () => 0) : /^find(First|Unique)$/.test(m) ? jest.fn(async () => null) : jest.fn(async () => [])) });
      return target[prop];
    },
  });
  const anthropic: any = aModelWhoseCheckFindsNothing({
    respond: jest.fn(async (_s: string, h: any[]) => String(h?.[0]?.content ?? '')),
    extract: jest.fn(async (_s: string, _h: any[], schema: any) => {
      /* Tunde sends his cash book while the model is writing the report. */
      if (!documentCameAt) { await new Promise((r) => setTimeout(r, 5)); documentCameAt = new Date(); await new Promise((r) => setTimeout(r, 5)); }
      if (schema === THE_LINES_REWRITTEN) return { lines: [] };
      if (schema?.name === 'emit_at_stake') return { atStake: 'If this holds, the clearances stay open.' };
      if (schema === THE_PICTURE_SCHEMA) return { opening: 'All three people have answered.', perPerson: PARTICIPANTS.map((p) => ({ participantId: p.id, text: 'Said something about the clearances.', headline: null })) };
      if (schema === THE_ROOM_JUDGEMENT_SCHEMA || schema === THE_JUDGEMENT_SCHEMA) return { theGap: 'The clearances have not moved.', whatTheNumbersSay: [], whatToDo: [], whatThisCannotTellYou: [], whatWeFailedToAsk: [] };
      return { sharedPicture: 'The clearances are open.', agreements: [], divergences: [], centralQuestion: 'Who owns the clearances?' };
    }),
  });
  const service = new ReportsService(prisma, { getActive: jest.fn(async () => ({ id: 'pv1', content: 'synthesize this.' })) } as any, anthropic, {} as any, {} as any, { emit: () => Promise.resolve() } as any, {} as any, { tell: async () => [] } as any);
  return { service, prisma, upserts, documentCameAt: () => documentCameAt };
}

describe('a document that came in while the report was being written', () => {
  const kept = (stored: any) => (stored.update.engagement?.readFrom ?? stored.create.engagement?.readFrom)?.story;

  it('is not in the record the report kept, so the next event writes the report again', async () => {
    const h = harness();
    const before = new Date();
    await h.service.synthesize('g-idec');
    const stored = h.upserts[h.upserts.length - 1];
    /* One stamp, in both halves of the store, taken when the record was read, before the cash book came. */
    expect(stored.update.builtAt).toBe(stored.create.builtAt);
    expect(stored.create.builtAt.getTime()).toBeGreaterThanOrEqual(before.getTime());
    expect(stored.create.builtAt.getTime()).toBeLessThan(h.documentCameAt()!.getTime());
    expect(kept(stored)).toBeTruthy();
    expect((await theFingerprintsOf(h.prisma, 'g-idec')).story).not.toBe(kept(stored));
  });

  it('a document the rewrite read is in the record it kept, however late it was filed', async () => {
    const h = harness();
    const filed = new Date('2026-11-10T08:15:08Z');
    h.prisma.groundDocument.findMany = jest.fn(async () => [{ id: 'd-invoice', participantId: null, createdAt: filed }]);
    await h.service.synthesize('g-idec');
    expect((await theFingerprintsOf(h.prisma, 'g-idec')).story).toBe(kept(h.upserts[h.upserts.length - 1]));
  });
});

/* On pull request 537 a report opened "All three people have answered." over one person's paragraph and said it had read three: whoever had
   answered was counted after the first draft, a minute or more after the record was read (30 December 2026). */
describe('somebody whose answers are not in the report is not counted as in it', () => {
  const at = new Date('2026-11-09T09:00:00Z');
  const aCheckInWhereTunde = (o: { finishedAtTheStart: boolean }) => {
    const h = harness();
    let finished = o.finishedAtTheStart;
    const rows = () => PARTICIPANTS.map((p, i) => ({
      id: `c${i + 1}`, participantId: p.id, sessionNumber: 1, isSetup: false, createdAt: at, startedAt: at, closedReason: null, writesOwed: null,
      ...(i < 2 || finished ? { status: 'COMPLETED', completedAt: at } : { status: 'PENDING', completedAt: null }),
      sessionReport: i < 2 ? { assessment: { messages: [], measure: { readyAt: at.toISOString() } } } : null,
      turns: i < 2 || finished ? [{ id: `t${i}`, content: 'The clearances are open.', createdAt: at }] : [],
    }));
    const ground = h.prisma.ground.findUnique;
    h.prisma.ground.findUnique = jest.fn(async (a: any) => ({ ...(await ground(a)), checkIns: rows() }));
    h.prisma.checkIn.findMany = jest.fn(async () => rows());
    h.prisma.recordEntry.findMany = jest.fn(async () => RECORD.slice(0, 2).map((r, i) => ({ ...r, checkInId: `c${i + 1}` })));
    const model = (h.service as any).anthropic;
    const asked = model.extract;
    const opening: string[] = [];
    model.extract = jest.fn(async (system: string, history: any[], schema: any, ...rest: any[]) => {
      finished = true;
      if (schema === THE_PICTURE_SCHEMA) opening.push(system);
      return asked(system, history, schema, ...rest);
    });
    return { ...h, opening };
  };

  it.each([
    ['finished while the report was being written', false],
    ['had finished, and their answers were still being read', true],
  ])('Tunde %s', async (_why, finishedAtTheStart) => {
    const h = aCheckInWhereTunde({ finishedAtTheStart });
    await h.service.synthesize('g-idec');
    expect(h.opening[0]).toContain('Two of the three people have answered so far.');
    expect(h.opening[0]).not.toContain('All three people have answered.');
    expect(h.upserts[h.upserts.length - 1].create.builtFromAnswers).toBe(2);
  });

  it('and somebody who answered twice is one person', async () => {
    const h = aCheckInWhereTunde({ finishedAtTheStart: true });
    const once = await h.prisma.checkIn.findMany();
    const rows = [...once, { ...once[0], id: 'c4', sessionNumber: 2 }];
    const ground = h.prisma.ground.findUnique;
    h.prisma.ground.findUnique = jest.fn(async (a: any) => ({ ...(await ground(a)), checkIns: rows }));
    h.prisma.checkIn.findMany = jest.fn(async () => rows);
    await h.service.synthesize('g-idec');
    expect(h.upserts[h.upserts.length - 1].create.builtFromAnswers).toBe(2);
  });
});
