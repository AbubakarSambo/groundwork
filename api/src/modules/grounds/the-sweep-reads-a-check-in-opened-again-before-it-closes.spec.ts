import { GroundsCron } from './grounds.cron';

/**
 * THE HALF-HOURLY SWEEP READS THE CHECK-INS OPENED AGAIN BEFORE IT CLOSES THE STALE ONES (Msingi round 7, R7-14).
 *
 * Lerato's "Kisumu stock count done" of 9 November went into her check-in opened again, and reached the record only when it closed again,
 * after Baraka's 10 November morning. The sweep that closes quiet check-ins now first reads every check-in opened again whose person has gone
 * quiet (ConversationService.readTheCheckInsOpenedAgainThatWentQuiet), on the product's clock, and only then closes the stale ones, so a
 * close never runs ahead of the read. This runs the real autoCloseStaleCheckIns and records the order.
 */
function theSweep(o: { readFails?: boolean } = {}) {
  const order: string[] = [];
  const prisma: any = { withAdvisoryLock: jest.fn(async (_lock: unknown, work: () => Promise<void>) => work()) };
  const conversation: any = {
    readTheCheckInsOpenedAgainThatWentQuiet: jest.fn(async (now: Date) => {
      order.push(`read at ${now.toISOString()}`);
      if (o.readFails) throw new Error('the model could not be reached');
      return 1;
    }),
  };
  const cron: any = new GroundsCron(prisma, {} as any, {} as any, { emit: jest.fn() } as any, {} as any, {} as any, conversation);
  cron.closeTheSessionsNobodyOpenedInner = jest.fn(async () => { order.push('close the sessions nobody opened'); return { closed: 0 }; });
  cron.closeTheStaleOnes = jest.fn(async () => { order.push('close the stale ones'); });
  return { cron, order, conversation };
}

describe('the half-hourly sweep reads the check-ins opened again before it closes the stale ones', () => {
  it('reads them, on the clock it runs at, then closes the stale ones', async () => {
    const { cron, order, conversation } = theSweep();
    await cron.autoCloseStaleCheckIns();
    expect(conversation.readTheCheckInsOpenedAgainThatWentQuiet).toHaveBeenCalledTimes(1);
    expect(order.map((s) => s.replace(/ at .*/, ''))).toEqual(['close the sessions nobody opened', 'read', 'close the stale ones']);
  });

  it('a read that fails does not stop the stale ones being closed', async () => {
    const { cron, order } = theSweep({ readFails: true });
    await cron.autoCloseStaleCheckIns();
    expect(order[order.length - 1]).toBe('close the stale ones');
  });
});
