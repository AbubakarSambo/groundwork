import { AssistantService } from './assistant.service';
import { theModelsTurn, saidBack } from './a-check-in-set-up-by-talking';

/**
 * D-240M, DAY 02 RETEST 4, AS LILIAN, ON WHATSAPP. "D2 Breakdowns weekly. Remind them on Friday and again on Tuesday. And yes I want to know
 * who has not begun." D2 Breakdowns weekly is weekly with no day set; its check-ins open on Wednesday 13 January. The days were read as
 * unknown, dropped, and only "never started" was said back; after two yeses she read "I will set the reminders ... on Friday and Tuesday" and
 * the stored days stayed {2}. The day it opens is now the day its check-ins open, so her days are counted from it, said back, and kept by
 * setChasing on her yes. What is checked is what she reads and what setChasing is handed.
 */
describe('Lilian’s reminder days on D2 Breakdowns weekly are kept on her yes (D-240M)', () => {
  const HER_WORDS = 'D2 Breakdowns weekly. Remind them on Friday and again on Tuesday. And yes I want to know who has not begun.';

  function theService() {
    const kept: any[] = [];
    const prisma: any = {
      person: { findFirst: async () => ({ linkedUserId: 'u-lilian', email: 'lilian@mavuno.test', phone: '+254722600004' }) },
      ground: {
        findMany: async () => [{
          id: 'g-breakdowns', label: 'D2 Breakdowns weekly', brief: null, cadence: 'WEEKLY', cadenceAnchorDay: null, status: 'AWAITING_APPROVAL',
          checkIns: [{ createdAt: new Date('2027-01-13T02:07:22Z'), availableFrom: new Date('2027-01-13T05:00:00Z') }],
          participants: [],
        }],
      },
      organization: { findUnique: async () => ({ timeZone: 'Africa/Nairobi', whatsappAddOnOn: false }) },
      user: { findUnique: async () => null },
    };
    const service: any = Object.create(AssistantService.prototype);
    Object.assign(service, {
      prisma, logger: { log: () => undefined, warn: () => undefined },
      grounds: { setChasing: async (groundId: string, _u: string, c: any) => { kept.push({ groundId, ...c }); return { days: c.days, tellTheLead: c.tellTheLead }; } },
    });
    return { service, kept };
  }

  it('her days are said back as Friday and Tuesday, and setChasing keeps 2 and 6 days after it opens on Wednesday', async () => {
    const { service, kept } = theService();
    const runs = await service.whatSheRuns('org-mavuno', 'x-lilian');
    expect(runs.live[0].day).toBe(3);
    const taken = theModelsTurn({ reply: 'x', plainlyAsked: true, changes: [{ checkIn: 1, remindOn: ['Friday', 'Tuesday'], tellMeWhoNeverStarted: true }] },
      { newOnes: [], changes: [], asked: 'talking', said: [] } as any, [], 'lilian', HER_WORDS, runs.live);
    const back = saidBack(taken!.so);
    console.log(`WHAT LILIAN READS\n${back}`);
    expect(back).toBe('Anybody in "D2 Breakdowns weekly" who has not answered is reminded on Friday and Tuesday, 2 days and 6 days after it opens on Wednesday. You will be told who in "D2 Breakdowns weekly" never started. Shall I make this change?');
    /* Her yes writes the change through the one writer of a live check-in's changes, which hands the reminders to setChasing. */
    const [done] = await service.changeALiveCheckIn('org-mavuno', 'u-lilian', 'ADMIN', taken!.so.changes[0]);
    console.log(`WHAT SHE READS AFTER "Yes go ahead."\n${done.says}`);
    expect(kept).toEqual([{ groundId: 'g-breakdowns', days: [2, 6], tellTheLead: true }]);
    expect(done.says).toBe('Anybody in "D2 Breakdowns weekly" who has not answered is reminded on Friday and Tuesday, 2 days and 6 days after it opens on Wednesday. You will be told who in "D2 Breakdowns weekly" never started.');
  });
});
