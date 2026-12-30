import { aCheckIn } from './__fixtures__/a-check-in-with-a-stand-in-model';

/**
 * WHAT A FINISHED SESSION TAKES IS KEPT WHEN IT IS SAID (Msingi round 7, R7-1, the rest).
 *
 * Lerato's session 1 finished on 4 November. On Monday 9 November she wrote "Kisumu stock count done and loaded into Ledgerline on Saturday.
 * Going live today." on WhatsApp, which went into the same session, taking words again in its period. Groundwork answered her, and her words
 * waited for the session to close again, which was the 12-hour clock at 11:18 on 10 November. Baraka's morning on 10 November was written
 * before that, so it said no update had come in since 4 November, and the Kisumu item stayed under "Still open".
 *
 * Now her answer is read when it is taken: the one assessment of the conversation, then the record and everything that reads it (the board's
 * item reader, the report, the lead's morning), through the same assessAndThenRead every close uses. How that read moves the item is played
 * in a-line-said-after-a-reopen-is-dated-by-its-own-message.spec.ts.
 */
const DONE = 'Kisumu stock count done and loaded into Ledgerline on Saturday. Going live today.';
const ASKED = 'Thank you, Lerato. Who checked the count sheet against Ledgerline before it went live?';

function lerato(completedAt: Date | null) {
  const { service } = aCheckIn([ASKED], {}, { user: { firstName: 'Lerato', lastName: 'Nkosi' } });
  const prisma = (service as any).prisma;
  const row = prisma.checkIn.findUnique;
  prisma.checkIn.findUnique = jest.fn(async (a: any) => ({ ...(await row(a)), completedAt }));
  const reads: { id: string; howItEnded: string }[] = [];
  (service as any).assessAndThenRead = jest.fn(async (c: any, how: any) => { reads.push({ id: c.id, howItEnded: how.howItEnded }); });
  return { service: service as any, reads };
}

describe('an answer in a session that finished before is read into the record when it is taken', () => {
  it('Lerato\'s "count done" on 9 November is read at once, so the board and Baraka\'s 10 November morning have it', async () => {
    const { service, reads } = lerato(new Date('2026-11-04T20:00:54.795Z'));
    const out: any = await service.sendMessage('ci1', 'user-1', DONE);
    console.log(`WHAT LERATO READS\n${out.reply}`);
    expect(out.reply).toBe(ASKED);
    expect(out.sessionComplete).toBe(false);
    await service.readWhatAFinishedSessionTook({ id: 'ci1' }).catch(() => undefined);
    expect(reads[0]).toEqual({ id: 'ci1', howItEnded: 'finished by the person' });
  });

  it('a session that has not finished yet is read at its close, as before', async () => {
    const { service, reads } = lerato(null);
    await service.sendMessage('ci1', 'user-1', DONE);
    await new Promise((r) => setImmediate(r));
    expect(reads).toHaveLength(0);
  });

  /* The order is kept by the one read of a check-in at a time (the-read-is-owed.ts, oneReadAtATime, D-12-R12-04), which assessAndThenRead goes
     through, so the read under it is the one stood in for here; the session's own queue of these reads is gone. */
  it('two answers close together are read one after the other, never at once', async () => {
    const { service } = lerato(new Date('2026-11-04T20:00:54.795Z'));
    delete service.assessAndThenRead;
    const order: string[] = [];
    let release!: () => void;
    const first = new Promise<void>((r) => { release = r; });
    let n = 0;
    service.assessAndThenReadNow = jest.fn(async () => {
      const mine = ++n;
      order.push(`start ${mine}`);
      if (mine === 1) await first;
      order.push(`end ${mine}`);
    });
    const a = service.readWhatAFinishedSessionTook({ id: 'ci1' });
    const b = service.readWhatAFinishedSessionTook({ id: 'ci1' });
    await new Promise((r) => setImmediate(r));
    expect(order).toEqual(['start 1']);
    release();
    await Promise.all([a, b]);
    expect(order).toEqual(['start 1', 'end 1', 'start 2', 'end 2']);
  });
});
