import { PartyType } from '@prisma/client';
import { ServiceUnavailableException } from '@nestjs/common';
import { ConversationService } from './conversation.service';
import { engineUnavailable } from './anthropic.service';

/** Request 225 (b): the lead was told to tell the person who set the check-in up, who is herself. */
describe('a failed open, read by each person', () => {
  const service = (partyType: PartyType, userId: string) => {
    const prisma: any = {
      checkIn: { findUnique: jest.fn(async () => ({ participant: { partyType, userId }, ground: { initiatorId: 'u-wairimu', initiator: { firstName: 'Wairimu' } } })) },
    };
    const s: any = new ConversationService(prisma, {} as any, {} as any, {} as any, {} as any, {} as any, {} as any, {} as any, {} as any, { get: () => '' } as any);
    s.openOnce = jest.fn(async () => { throw engineUnavailable(new Error('503')); });
    return s;
  };
  const whatTheyRead = async (s: any, who: string) => {
    try { await s.open('ci-1', who); } catch (e: any) { expect(e).toBeInstanceOf(ServiceUnavailableException); return e.message as string; }
    throw new Error('it opened');
  };

  it('the lead is never told to tell the person who set the check-in up', async () => {
    expect(await whatTheyRead(service(PartyType.INITIATOR, 'u-wairimu'), 'u-wairimu')).toBe(
      'The conversation could not be reached just now, so this check-in cannot continue this minute. Nothing you have already said has been lost. Please try again in a few minutes. If it keeps happening, it is a problem on my side and not anything you did, and I am looking into it.',
    );
  });

  it('a participant is told the lead by name', async () => {
    expect(await whatTheyRead(service(PartyType.PARTICIPANT, 'u-amani'), 'u-amani')).toBe(
      'The conversation could not be reached just now, so this check-in cannot continue this minute. Nothing you have already said has been lost. Please try again shortly, and if it keeps happening tell Wairimu, because it is a problem on my side and not anything you did.',
    );
  });

  it('any other error passes through as it was', async () => {
    const s = service(PartyType.PARTICIPANT, 'u-amani');
    s.openOnce = jest.fn(async () => { throw new Error('something else'); });
    await expect(s.open('ci-1', 'u-amani')).rejects.toThrow('something else');
  });
});

/* D-359W, D-12-08: the opener never holds a request without a limit, and "Try again" picks up the open that kept working. */
describe('a slow opener, read by the person waiting', () => {
  const was = { waits: ConversationService.OPEN_WAITS_MS, stuck: ConversationService.OPEN_IS_STUCK_MS };
  afterEach(() => { ConversationService.OPEN_WAITS_MS = was.waits; ConversationService.OPEN_IS_STUCK_MS = was.stuck; });
  const service = () => {
    const s: any = new ConversationService({} as any, {} as any, {} as any, {} as any, {} as any, {} as any, {} as any, {} as any, {} as any, { get: () => '' } as any);
    return s;
  };

  it('is told plainly to try again, and "Try again" gets the first question once it lands, from the same open', async () => {
    ConversationService.OPEN_WAITS_MS = 10;
    const s = service();
    let land!: (v: any) => void;
    s.openOnce = jest.fn(() => new Promise((r) => { land = r; }));
    await expect(s.open('ci-1', 'u-amani')).rejects.toThrow('Your first question is taking longer than usual to write. Press Try again in a minute and it will be here. Nothing is lost.');
    land({ reply: 'What happened with the Kilele order this week?' });
    await expect(s.open('ci-1', 'u-amani')).resolves.toEqual({ reply: 'What happened with the Kilele order this week?' });
    expect(s.openOnce).toHaveBeenCalledTimes(1);
  });

  it('an open stuck past its time is given up on, and "Try again" starts a new one', async () => {
    ConversationService.OPEN_WAITS_MS = 10;
    ConversationService.OPEN_IS_STUCK_MS = 0;
    const s = service();
    s.openOnce = jest.fn(() => new Promise(() => undefined));
    await expect(s.open('ci-1', 'u-amani')).rejects.toThrow('taking longer than usual');
    await new Promise((r) => setTimeout(r, 2));
    s.openOnce = jest.fn(async () => ({ reply: 'How did Monday go?' }));
    await expect(s.open('ci-1', 'u-amani')).resolves.toEqual({ reply: 'How did Monday go?' });
  });
});
