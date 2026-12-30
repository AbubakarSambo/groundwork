import { theSessionForADay, thePeriodOf, opensInTheClosingPeriod, isAfterTheLastPeriod, aFinishedSessionTakesWords } from './the-session-for-a-day';

/**
 * A SESSION IS A PERIOD, NOT A MESSAGE (Halden round 3, group 4; Msingi round 2, M7 and M8).
 *
 * Msingi's stock check-in meets weekly on Wednesdays from Monday 2 November to Monday 30 November 2026, so its periods begin on 4, 11, 18
 * and 25 November, and the last one holds the end. (Updated for Msingi round 5, R5-1: the first period began on Monday 2 November, the
 * start, two days before the team's first Wednesday, so a Wednesday answer was a second session. The first period is now the first
 * Wednesday, and the Monday start is in it.) Every message between check-ins used to pull the next session forward: the four sessions
 * were used up by 19 November, Imani was told "This is your closing check-in" eleven days early, and Lerato's and Imani's week 4
 * corrections were told "You have no check-in open right now". These read the schedule the way every door now reads it.
 */
const NAIROBI = 'Africa/Nairobi';
const stock = {
  status: 'ACTIVE', organizationId: 'org-msingi', cadence: 'WEEKLY', cadenceAnchorDay: 3, cadenceDays: [], workingDays: [1, 2, 3, 4, 5],
  startsAt: new Date('2026-11-02T07:00:00Z'), createdAt: new Date('2026-10-30T09:00:00Z'), endsAt: new Date('2026-11-30T07:00:00Z'),
  runsUntilEnded: false, timelineDays: null,
};
const at = (iso: string) => new Date(iso);

/** One participant's sessions as rows, the way prisma hands them back, with nothing else. */
function aRecord(rows: { id: string; sessionNumber: number; status: string; availableFrom: Date }[], who: { partyType?: string; managingOnly?: boolean } = {}) {
  const checkIns = rows.map((r) => ({ ...r, createdAt: r.availableFrom, groundId: 'g-stock', participantId: 'p-lerato', isSetup: false, isSelfCorrection: false }));
  const prisma: any = {
    organization: { findUnique: jest.fn(async () => ({ timeZone: NAIROBI })) },
    groundParticipant: { findUnique: jest.fn(async () => ({ id: 'p-lerato', groundId: 'g-stock', partyType: who.partyType ?? 'PARTICIPANT', managingOnly: who.managingOnly ?? false, ground: stock })) },
    checkIn: {
      findMany: jest.fn(async () => checkIns.slice().sort((a, b) => a.sessionNumber - b.sessionNumber)),
      create: jest.fn(async (q: any) => { const row = { id: `made-${q.data.sessionNumber}`, createdAt: q.data.availableFrom, isSetup: false, isSelfCorrection: false, ...q.data }; checkIns.push(row); return row; }),
      findUnique: jest.fn(async () => null),
      update: jest.fn(async () => ({})),
      updateMany: jest.fn(async (q: any) => { const r = checkIns.find((c) => c.id === q.where.id && c.status === q.where.status); if (r) Object.assign(r, q.data); return { count: r ? 1 : 0 }; }),
    },
  };
  return { prisma, checkIns };
}

describe('the period a day falls in, from the schedule', () => {
  it('Msingi\'s stock check-in has four periods, one a Wednesday, and the last holds 30 November', () => {
    expect(thePeriodOf(stock, NAIROBI, at('2026-11-02T10:00:00Z'))).toEqual({ round: 0, index: 0, last: 3 });
    expect(thePeriodOf(stock, NAIROBI, at('2026-11-04T10:00:00Z'))?.index).toBe(0);
    expect(thePeriodOf(stock, NAIROBI, at('2026-11-09T10:00:00Z'))?.index).toBe(0);
    expect(thePeriodOf(stock, NAIROBI, at('2026-11-12T10:00:00Z'))?.index).toBe(1);
    expect(thePeriodOf(stock, NAIROBI, at('2026-11-19T10:00:00Z'))?.index).toBe(2);
    expect(thePeriodOf(stock, NAIROBI, at('2026-11-30T10:00:00Z'))?.index).toBe(3);
  });
  it('the session that opens on 19 November is not the closing one; the one that opens on 25 November is', () => {
    expect(opensInTheClosingPeriod(stock, NAIROBI, at('2026-11-18T07:00:00Z'))).toBe(false);
    expect(opensInTheClosingPeriod(stock, NAIROBI, at('2026-11-19T07:00:00Z'))).toBe(false);
    expect(opensInTheClosingPeriod(stock, NAIROBI, at('2026-11-25T07:00:00Z'))).toBe(true);
  });
  it('nothing opens after the period that holds the end', () => {
    expect(isAfterTheLastPeriod(stock, NAIROBI, at('2026-11-25T07:00:00Z'))).toBe(false);
    expect(isAfterTheLastPeriod(stock, NAIROBI, at('2026-12-02T07:00:00Z'))).toBe(true);
  });
  it('a day before the first period is in the first, and a day after the last is in the last', () => {
    expect(thePeriodOf(stock, NAIROBI, at('2026-10-31T10:00:00Z'))?.index).toBe(0);
    expect(thePeriodOf(stock, NAIROBI, at('2026-12-15T10:00:00Z'))?.index).toBe(3);
  });
  it('a one-time check-in and one that opens when the lead checks in have no periods', () => {
    expect(thePeriodOf({ ...stock, cadence: 'ONE_TIME' }, NAIROBI, at('2026-11-09T10:00:00Z'))).toBeNull();
    expect(thePeriodOf({ ...stock, cadence: 'SEQUENTIAL' }, NAIROBI, at('2026-11-09T10:00:00Z'))).toBeNull();
  });
});

describe('a message between check-ins does not use a session', () => {
  it('ten messages in the week after session 1 all go into session 1, and session 2 still opens on Wednesday 11 November', async () => {
    const { prisma, checkIns } = aRecord([
      { id: 's1', sessionNumber: 1, status: 'COMPLETED', availableFrom: at('2026-11-04T07:00:00Z') },
      { id: 's2', sessionNumber: 2, status: 'NOT_STARTED', availableFrom: at('2026-11-11T07:00:00Z') },
    ]);
    const sentAt = ['2026-11-05T09:00:00Z', '2026-11-05T15:30:00Z', '2026-11-06T08:10:00Z', '2026-11-06T18:00:00Z', '2026-11-07T11:00:00Z',
      '2026-11-08T12:00:00Z', '2026-11-09T09:00:00Z', '2026-11-09T16:45:00Z', '2026-11-10T08:00:00Z', '2026-11-10T19:00:00Z'];
    for (const t of sentAt) {
      const s = await theSessionForADay(prisma, 'p-lerato', at(t));
      expect(s?.id).toBe('s1');
      await aFinishedSessionTakesWords(prisma, s!.id);
    }
    expect(prisma.checkIn.create).not.toHaveBeenCalled();
    expect(prisma.checkIn.update).not.toHaveBeenCalled();
    expect(checkIns.find((c) => c.id === 's2')).toMatchObject({ status: 'NOT_STARTED', availableFrom: at('2026-11-11T07:00:00Z') });
    /* Session 1 took the words: it is under way again until it closes again. */
    expect(checkIns.find((c) => c.id === 's1')?.status).toBe('IN_PROGRESS');
    /* On Wednesday 11 November the session of the day is session 2. */
    expect((await theSessionForADay(prisma, 'p-lerato', at('2026-11-11T09:00:00Z')))?.id).toBe('s2');
  });

  it('Lerato on Monday 9 November, mid-period, writes into her session of that period, which she finished on the 4th', async () => {
    const { prisma } = aRecord([
      { id: 's1', sessionNumber: 1, status: 'COMPLETED', availableFrom: at('2026-11-04T07:00:00Z') },
      { id: 's2', sessionNumber: 2, status: 'NOT_STARTED', availableFrom: at('2026-11-11T07:00:00Z') },
    ]);
    expect(await theSessionForADay(prisma, 'p-lerato', at('2026-11-09T09:00:00Z'))).toMatchObject({ id: 's1', status: 'COMPLETED', sessionNumber: 1 });
  });

  it('Imani\'s week 4 correction after her fourth session goes into it, and nothing new is made', async () => {
    const { prisma } = aRecord([
      { id: 's1', sessionNumber: 1, status: 'COMPLETED', availableFrom: at('2026-11-02T07:00:00Z') },
      { id: 's2', sessionNumber: 2, status: 'COMPLETED', availableFrom: at('2026-11-04T07:00:00Z') },
      { id: 's3', sessionNumber: 3, status: 'COMPLETED', availableFrom: at('2026-11-11T07:00:00Z') },
      { id: 's4', sessionNumber: 4, status: 'COMPLETED', availableFrom: at('2026-11-18T07:00:00Z') },
      { id: 's5', sessionNumber: 5, status: 'NOT_STARTED', availableFrom: at('2026-11-25T07:00:00Z') },
    ]);
    expect((await theSessionForADay(prisma, 'p-lerato', at('2026-11-23T10:00:00Z')))?.id).toBe('s4');
    expect((await theSessionForADay(prisma, 'p-lerato', at('2026-11-26T10:00:00Z')))?.id).toBe('s5');
    expect(prisma.checkIn.create).not.toHaveBeenCalled();
  });

  it('after the last period, words go into the last session', async () => {
    const { prisma } = aRecord([
      { id: 's4', sessionNumber: 4, status: 'COMPLETED', availableFrom: at('2026-11-18T07:00:00Z') },
      { id: 's5', sessionNumber: 5, status: 'COMPLETED', availableFrom: at('2026-11-25T07:00:00Z') },
    ]);
    expect((await theSessionForADay(prisma, 'p-lerato', at('2026-12-03T10:00:00Z')))?.id).toBe('s5');
  });

  it('a period with no session of theirs and nothing waiting gets one made, and the period that holds the end makes the closing one', async () => {
    const { prisma } = aRecord([
      { id: 's1', sessionNumber: 1, status: 'COMPLETED', availableFrom: at('2026-11-04T07:00:00Z') },
    ]);
    const made = await theSessionForADay(prisma, 'p-lerato', at('2026-11-27T10:00:00Z'));
    expect(made?.id).toBe('made-2');
    expect(prisma.checkIn.create).toHaveBeenCalledWith(expect.objectContaining({ data: expect.objectContaining({ sessionNumber: 2, status: 'NOT_STARTED', isFinal: true }) }));
  });

  it('the lead, who checks in when she chooses, has no session for a day', async () => {
    const { prisma } = aRecord([], { partyType: 'INITIATOR' });
    expect(await theSessionForADay(prisma, 'p-lerato', at('2026-11-09T09:00:00Z'))).toBeNull();
  });
});

describe('nothing pulls a session forward any more', () => {
  const read = (f: string) => require('fs').readFileSync(require('path').join(__dirname, f), 'utf8').replace(/\/\*[\s\S]*?\*\//g, '');
  it('no door sets a session to open now', () => {
    for (const f of ['../public-api/whatsapp-for-an-organisation.service.ts', '../public-api/a-forward-from-a-team-member.service.ts', '../conversation/conversation.service.ts']) {
      expect(read(f)).not.toMatch(/data: \{ availableFrom: new Date\(\) \}/);
    }
  });
  it('the count of sessions made no longer decides the end', () => {
    expect(read('../conversation/conversation.service.ts')).not.toMatch(/sessionNumber >= planned/);
  });
});
