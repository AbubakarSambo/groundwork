import { AssistantService } from './assistant.service';
import { whenItAsks } from '../participants/when-it-asks';
import { saidBack } from './a-check-in-set-up-by-talking';

/**
 * THE DAY THE LEAD GAVE FOR ANSWERS IS THE CHECK-IN'S CLOSE DATE, AND THE INVITATION READS IT (20-day retest 6, D-146).
 *
 * Brian asked for Faith's answers by Thursday. His say-back promised she would read "Please share your answers by Thursday", and her mail said
 * "closing Tuesday 13 April": the set-up passed no end, so the situation's default length (90 days) stood, and the people in it were told a
 * rewrite of the brief instead of the words he was shown.
 */
const FAITH = { name: 'Faith Chepkoech', email: 'faith@kodilabs.test', phone: '+254711300005' };
const APP_CRASH: any = { name: 'App crash on Android', updatesOn: 'the app crash on Android', brief: 'This is a one-time check-in on the app crash on Android. Please share your answers by Thursday.', people: [FAITH], cadence: 'ONE_TIME', endsOn: '2027-01-14' };

describe('a due day said at set-up is the check-in\'s close date (D-146)', () => {
  it('opens the check-in with that close date and with the words he was shown', async () => {
    const service: any = Object.create(AssistantService.prototype);
    const create = jest.fn(async () => ({ id: 'g-crash' }));
    const update = jest.fn(async () => ({}));
    service.grounds = { create };
    service.prisma = { person: { findMany: jest.fn(async () => []) }, ground: { update } };
    service.inviteToIt = jest.fn(async () => ({ invited: [], notInvited: [], numbersNotKept: [] }));
    service.logger = { warn: jest.fn(), log: jest.fn() };
    service.conversation = null;
    await service.openANewCheckIn('org-kodi', 'u-brian', [], APP_CRASH).catch(() => undefined);
    expect((create.mock.calls[0] as any[])[2]).toMatchObject({ cadence: 'ONE_TIME', endsAt: '2027-01-14' });
    expect(update).toHaveBeenCalledWith({ where: { id: 'g-crash' }, data: { toldToParticipants: APP_CRASH.brief } });
  });

  it('the invitation\'s sentence reads the stored close date', () => {
    const said = whenItAsks({ cadence: 'ONE_TIME', label: 'App crash on Android', until: new Date('2027-01-14'), timeZone: 'Africa/Nairobi' });
    console.log(`WHAT FAITH READS\n${said}`);
    expect(said).toMatch(/^It asks about App crash on Android once, closing Thursday 14 January( 2027)?, and takes about ten minutes\.$/);
  });

  it('the say-back names the close date', () => {
    const back = saidBack({ newOnes: [APP_CRASH], changes: [], asked: 'confirm', said: [] } as any);
    console.log(`WHAT BRIAN READS\n${back}`);
    expect(back).toContain('They will check in one time only, and it closes on Thursday 14 January.');
  });
});
