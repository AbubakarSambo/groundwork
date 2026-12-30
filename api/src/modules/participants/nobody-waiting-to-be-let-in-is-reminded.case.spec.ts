import { readFileSync } from 'fs';
import { join } from 'path';
import { NOT_HELD_FOR_A_SEAT, whoTheSweepsMayWriteTo } from './held-for-a-seat';

/*
 * Row 5: somebody held for a seat, or who has left, is sent no reminder, nudge or "your report is ready". The sweeps leave them out
 * through one filter.
 *
 * Updated 15 December 2026 (group C fifth review, item 3): there were two rules for somebody waiting for an admin's yes. Remind skipped
 * them, and the cron's sweeps still sent them session-open notices and WhatsApp chases. Now one rule: somebody waiting is never chased (and, from the seventh review, is still told when a check-in opens).
 * The sweeps' filter reads the same fact as every other reader of waiting (their place in the check-in's organisation held, with a request
 * still waiting), so the source check below now asks for that filter, and a new test reads what it leaves out. The held and left cases
 * are kept as they were.
 */
describe('nobody waiting to be let into the organisation is sent a reminder', () => {
  it('the sweeps\' filter leaves out somebody held for a seat and somebody who has left', async () => {
    expect(NOT_HELD_FOR_A_SEAT).toEqual({ awaitingSeat: false, leftAt: null });
    expect(await whoTheSweepsMayWriteTo({} as any)).toEqual({ awaitingSeat: false, leftAt: null });
  });

  it('and leaves out somebody waiting for an admin\'s yes, only in the organisation they wait at', async () => {
    const prisma: any = {
      membershipRequest: { findMany: jest.fn(async () => [{ userId: 'u-wanjiru', organizationId: 'org-b' }, { userId: 'u-let-in', organizationId: 'org-b' }]) },
      organizationMembership: { findMany: jest.fn(async ({ where }: any) => where.OR.filter((w: any) => w.userId === 'u-wanjiru')) },
    };
    const filter: any = await whoTheSweepsMayWriteTo(prisma);
    expect(prisma.membershipRequest.findMany.mock.calls[0][0].where).toEqual({ status: 'PENDING' });
    expect(filter).toEqual({ awaitingSeat: false, leftAt: null, NOT: { OR: [{ userId: 'u-wanjiru', ground: { organizationId: 'org-b' } }] } });
  });

  /* Updated 15 December 2026 (group C seventh review, item 4, decided for the client): somebody waiting may check in, so they are TOLD when
     a check-in opens (session open, the announcement; "opens in an hour" is no longer sent, one message a day, 26 December 2026), and never CHASED. The opening sweeps leave out only the held and the
     left; the WhatsApp chase also leaves out the waiting, and a lookup that fails stops only the chase. Every sweep is still pinned. */
  it('every sweep in the cron that writes to people uses one of the two filters: the chase leaves out the waiting, the openings do not', () => {
    const src = readFileSync(join(__dirname, '../grounds/grounds.cron.ts'), 'utf8').replace(/\/\*[\s\S]*?\*\//g, '').replace(/^\s*\/\/.*$/gm, '');
    const chase = src.slice(src.indexOf('async sendWhatsAppRemindersInner('), src.indexOf('const turnedOn', src.indexOf('async sendWhatsAppRemindersInner(')));
    expect(chase).toMatch(/const mayWrite = await whoTheSweepsMayWriteTo\(this\.prisma\);[\s\S]*participant: \{ userId: \{ not: null \}, \.\.\.mayWrite,/);
    expect(src.match(/\.\.\.mayWrite/g)?.length).toBe(1);
    expect(src.match(/participant: \{ userId: \{ not: null \}, \.\.\.NOT_HELD_FOR_A_SEAT,/g)?.length).toBe(2);
    for (const opening of ['private async sendSessionReadyNotificationsInner(', 'private async announceOpenedSessions(']) {
      const at = src.indexOf(opening);
      expect(at).toBeGreaterThan(-1);
      expect(src.slice(at, at + 1500)).toMatch(/\.\.\.NOT_HELD_FOR_A_SEAT,/);
      expect(src.slice(at, at + 1500)).not.toMatch(/whoTheSweepsMayWriteTo/);
    }
  });
});
