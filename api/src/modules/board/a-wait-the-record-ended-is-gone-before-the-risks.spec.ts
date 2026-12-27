import { afterTheRecordChanged, THE_RISK_WRITER_SCHEMA } from './the-risk-writer';
import { WAIT_OVER_SCHEMA, WAIT_OVER_PROMPT_KEY } from '../conversation/a-wait-is-over-from-what-it-means';

/**
 * A WAIT THE RECORD HAS ENDED IS GONE BEFORE THE RISKS ARE WRITTEN (the 21 December demo run, F2.3).
 *
 * Tunde said in his open check-in that the ministry approved the IDEC for the sugar refinery spare parts. The item went to Done and the
 * risks were written again, but the wait on the Ministry of Finance was read only when a check-in closed or at night, so Hajiya Fatima's
 * "What needs you" still read "Decide what to do about approval of the IDEC ... it is waiting on the Ministry of Finance" until the next
 * morning. Every change to the record (afterTheRecordChanged, the one entry point) now has the waits read first, so the risk writer, which
 * writes "What needs you", never reads a wait the record has ended. The same holds for any wait and any item, not only this one.
 */
describe('a change to the record reads the waits before it writes the risks', () => {
  const theFederalCheckIn = () => {
    const waits = [
      { id: 'w-spare', groundId: 'g-fed', fromParticipantId: 'p-tunde', onParticipantId: null, onLabel: 'the Ministry of Finance', what: 'the IDEC approval for the sugar refinery spare parts', createdAt: new Date('2027-01-04T09:36:00Z'), sourceCheckInId: 'c-2', status: 'WAITING', clearedAt: null as Date | null },
      { id: 'w-pack', groundId: 'g-fed', fromParticipantId: 'p-tunde', onParticipantId: null, onLabel: 'the Ministry of Finance', what: 'the reply on the packaging machinery IDEC', createdAt: new Date('2027-01-04T09:30:00Z'), sourceCheckInId: 'c-1', status: 'WAITING', clearedAt: null as Date | null },
    ];
    const calls: string[] = [];
    const prisma: any = {
      ground: {
        findUnique: async () => ({ id: 'g-fed', label: 'Federal requests', organizationId: 'o-1', initiatorId: 'u-fatima', brief: null, participants: [{ id: 'p-tunde', userId: 'u-tunde', nameGiven: 'Tunde', leftAt: null, managingOnly: false, user: { firstName: 'Tunde' } }] }),
        findMany: async () => [{ id: 'g-fed', scenario: 'CUSTOM', label: 'Federal requests' }],
      },
      groundDependency: {
        findMany: async ({ where }: any) => {
          calls.push('the waits are read');
          return waits.filter((w) => w.clearedAt === null && w.status !== 'CLEARED' && (!where?.groundId?.in || where.groundId.in.includes(w.groundId)));
        },
        updateMany: async ({ where, data }: any) => {
          calls.push(`wait ${where.id} cleared`);
          for (const w of waits) if (w.id === where.id && w.clearedAt === null) Object.assign(w, data);
          return { count: 1 };
        },
      },
      groundParticipant: { findMany: async () => [{ id: 'p-tunde', groundId: 'g-fed', userId: 'u-tunde', nameGiven: 'Tunde', user: { firstName: 'Tunde', lastName: 'Adeyemi' } }] },
      recordEntry: {
        findMany: async () => [{ id: 'l-approved', participantId: 'p-tunde', checkInId: 'c-2', type: 'PROGRESS', text: 'The ministry approved the IDEC for the sugar refinery spare parts today. It is worth ₦185,000,000.', summary: null, createdAt: new Date('2027-01-05T07:15:47Z'), participant: { groundId: 'g-fed', userId: 'u-tunde' } }],
      },
      workItem: {
        findMany: async () => [{ id: 'i-spare', kind: 'office item', name: 'Sugar refinery spare parts IDEC', stage: 'Done', dueAt: null, ownerParticipantId: 'p-tunde', fields: {}, sourceEntryId: 'l-approved' }],
        findUnique: async () => ({ fields: {} }),
        update: async () => ({}),
      },
      promptVersion: { findFirst: async ({ where }: any) => (where.key === WAIT_OVER_PROMPT_KEY ? { content: 'THE STORED WAIT PROMPT' } : null) },
    };
    const read: { schema: string; system: string; content: string }[] = [];
    const engine = {
      extract: async (system: string, messages: any[], schema: any) => {
        read.push({ schema: schema.name, system, content: String(messages[0]?.content ?? '') });
        if (schema.name === WAIT_OVER_SCHEMA.name) return { over: [{ waitId: 'w-spare', shownBy: 'l-approved', why: 'Tunde said the ministry approved it.' }] };
        if (schema.name === THE_RISK_WRITER_SCHEMA.name) return { risks: [] };
        return null;
      },
    };
    return { prisma, engine, waits, calls, read };
  };

  it('the wait Tunde\'s line ends is cleared, and the risk writer then reads only the wait still open', async () => {
    const { prisma, engine, waits, calls, read } = theFederalCheckIn();
    await afterTheRecordChanged({ prisma, anthropic: engine as any, history: async () => null }, 'g-fed');
    expect(waits.find((w) => w.id === 'w-spare')!.status).toBe('CLEARED');
    expect(waits.find((w) => w.id === 'w-pack')!.status).toBe('WAITING');
    expect(calls.indexOf('wait w-spare cleared')).toBeGreaterThan(-1);
    expect(calls.indexOf('wait w-spare cleared')).toBeLessThan(calls.lastIndexOf('the waits are read'));
    const theRisks = read.find((r) => r.schema === THE_RISK_WRITER_SCHEMA.name)!;
    expect(theRisks.content).toContain('the reply on the packaging machinery IDEC');
    expect(theRisks.content).not.toContain('the IDEC approval for the sugar refinery spare parts');
  });

  it('the waits are read with the version of the prompt stored and in use, as everywhere else', async () => {
    const { prisma, engine, read } = theFederalCheckIn();
    await afterTheRecordChanged({ prisma, anthropic: engine as any, history: async () => null }, 'g-fed');
    expect(read.find((r) => r.schema === WAIT_OVER_SCHEMA.name)!.system).toBe('THE STORED WAIT PROMPT');
  });

  /* Recording 10, item 8: Today's "What needs you" is the running week's stored forTheLead, which was written only with the story, after
     every model read, so it said "waiting on the Ministry of Finance" for minutes after the item went Done. Recording 13, F2.3: written
     before any model read, it was written before the waits were read, and kept the wait Tunde's line had ended. It is written once the
     waits are read, before the patterns and the risks. */
  it('the running week, which Today\'s "What needs you" reads, is written once the waits are read and before the risks', async () => {
    const { prisma, engine, waits } = theFederalCheckIn();
    const order: string[] = [];
    const asked = { extract: async (...a: any[]) => { order.push(`the model, ${a[2]?.name}`); return (engine.extract as any)(...a); } };
    let theWaitWhenTheWeekWasWritten = '';
    await afterTheRecordChanged({ prisma, anthropic: asked as any, history: async () => null, first: async () => {
      order.push('the week');
      theWaitWhenTheWeekWasWritten = waits.find((w) => w.id === 'w-spare')!.status;
    } }, 'g-fed');
    expect(theWaitWhenTheWeekWasWritten).toBe('CLEARED');
    /* Changed for retest 29, D-02-R29-09: it is also written at once, before the waits are read (below); the write once they are read is the last. */
    expect(order.lastIndexOf('the week')).toBe(order.indexOf(`the model, ${WAIT_OVER_SCHEMA.name}`) + 1);
    expect(order.lastIndexOf('the week')).toBeLessThan(order.indexOf(`the model, ${THE_RISK_WRITER_SCHEMA.name}`));
  });

  /* Retest 29, D-02-R29-09: Kevin's person block said his wait was still open twelve minutes after it was cleared, as what code alone writes
     waited behind the run's read of the waits, a model call that took minutes on the bed. It is written at once, and again once they are read. */
  it('what code alone writes is written at once, before the model reads the waits, and again after', async () => {
    const { prisma, engine } = theFederalCheckIn();
    const order: string[] = [];
    const asked = { extract: async (...a: any[]) => { order.push(`the model, ${a[2]?.name}`); return (engine.extract as any)(...a); } };
    await afterTheRecordChanged({ prisma, anthropic: asked as any, history: async () => null, first: async () => { order.push('the week'); } }, 'g-fed');
    expect(order[0]).toBe('the week');
    expect(order.filter((x) => x === 'the week')).toHaveLength(2);
  });

  /* Fix round 31, B (D-17-R31-02, D-02-R31-03): Omari's "14,200, not 12,400" reached Ask and the items at once, and the judgement and Today
     still said 12,400 when the run ended, as the story was started only once the patterns and the risks were read again, model reads that
     took ten to thirty minutes on the bed. The report reads neither, so it is started once the waits are read, before them. */
  it('the story is started once the waits are read, before the patterns and the risks are read again', async () => {
    const { prisma, engine } = theFederalCheckIn();
    const order: string[] = [];
    const asked = { extract: async (...a: any[]) => { order.push(`the model, ${a[2]?.name}`); return (engine.extract as any)(...a); } };
    prisma.report = { findUnique: async () => ({ engagement: { readFrom: { story: 'before the approval', items: {} } } }), update: async () => ({}) };
    await afterTheRecordChanged({ prisma, anthropic: asked as any, history: async () => null, story: async () => { order.push('the story'); } }, 'g-fed', { participantId: 'p-tunde', words: 'The ministry approved it today.', on: new Date('2027-01-05T09:00:00Z') });
    expect(order.indexOf('the story')).toBe(order.indexOf(`the model, ${WAIT_OVER_SCHEMA.name}`) + 1);
    expect(order.indexOf('the story')).toBeLessThan(order.indexOf(`the model, ${THE_RISK_WRITER_SCHEMA.name}`));
    expect(order.filter((x) => x === 'the story')).toHaveLength(1);
  });

  /* Recording 14, F2.3: Tunde's spare parts went Done while a run was still writing risks, and the next run waited behind it, so the week,
     and the board's "What needs you", kept "Tunde Adeyemi is waiting on the Ministry of Finance ... cannot move until it is settled" beside
     the item marked Done. A change that comes in during a run has the week written at once. */
  it('a change during a run has the week written at once, not after the run\'s model writes', async () => {
    const { prisma, engine } = theFederalCheckIn();
    let letTheRisksFinish: () => void = () => undefined;
    const slow = { extract: async (...a: any[]) => {
      if (a[2]?.name === THE_RISK_WRITER_SCHEMA.name) await new Promise<void>((go) => { letTheRisksFinish = go; });
      return (engine.extract as any)(...a);
    } };
    let weeks = 0;
    const doors = { prisma, anthropic: slow as any, history: async () => null, first: async () => { weeks += 1; } };
    const theFirstRun = afterTheRecordChanged(doors, 'g-fed');
    /* Changed for retest 29, D-02-R29-09: each change writes the week at once, and the run writes it again once the waits are read. */
    for (let i = 0; i < 50 && weeks < 2; i++) await new Promise((go) => setTimeout(go, 5));
    expect(weeks).toBe(2);
    const theSecond = afterTheRecordChanged(doors, 'g-fed');
    expect(weeks).toBe(3);
    letTheRisksFinish();
    await theFirstRun;
    for (let i = 0; i < 50; i++) { letTheRisksFinish(); await new Promise((go) => setTimeout(go, 5)); }
    await theSecond;
  });
});
