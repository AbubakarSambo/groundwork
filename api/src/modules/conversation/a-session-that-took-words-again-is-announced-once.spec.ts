import { EventEmitter2 } from '@nestjs/event-emitter';
import { ConversationService } from './conversation.service';
import { WebhooksListener } from '../webhooks/webhooks.listener';

/**
 * A SESSION THAT TOOK WORDS AGAIN IS ANNOUNCED ONCE (Halden round 3, group 4).
 *
 * A finished session takes words for the rest of its period (grounds/the-session-for-a-day.ts), and when it closes again its conversation
 * is assessed again, so the new words reach the record. Everything outward happens once per session: the completion event, and with it the
 * developer API's webhook, the admin's email and the report on the phone. This drives the real close (finishTheSession) twice on one
 * session, with the real webhook listener on the events it emits, and counts the webhooks a developer receives.
 */
function aSession() {
  let completedAt: Date | null = null;
  const anyModel = (overrides: Record<string, any> = {}) => new Proxy(overrides, {
    get: (target, key) => (key in target ? target[key as string] : key === 'then' ? undefined
      : jest.fn(async () => (String(key) === 'findMany' ? [] : String(key) === 'count' ? 0 : String(key).endsWith('Many') ? { count: 0 } : null))),
  });
  const models: Record<string, any> = {
    checkIn: anyModel({
      updateMany: jest.fn(async (q: any) => {
        if (q.where?.completedAt !== null) return { count: 1 };
        if (completedAt) return { count: 0 };
        completedAt = new Date();
        return { count: 1 };
      }),
    }),
    ground: anyModel({ findUnique: jest.fn(async () => ({ organizationId: 'org-msingi' })) }),
  };
  const prisma: any = new Proxy(models, { get: (t, key) => (key === 'then' ? undefined : (t[key as string] ??= anyModel())) });

  const events = new EventEmitter2();
  const webhooks: any = { emit: jest.fn(async () => undefined) };
  const listener = new WebhooksListener(prisma, webhooks, { get: () => 'https://app.test' } as any, {} as any, {} as any);
  events.on('checkin.completed', (e: any) => listener.onCheckInCompleted(e));

  const service = Object.create(ConversationService.prototype) as any;
  Object.assign(service, {
    prisma, events,
    usage: { emit: jest.fn(async () => undefined) },
    logger: { log: jest.fn(), warn: jest.fn(), error: jest.fn() },
  });
  for (const m of ['itIsFinished', 'waitForTheCardBeingBuilt', 'theEndCardAtTheEnd', 'scoreSessionSpecificity', 'fitTheirAnswer', 'extractStatedFigures', 'extractExpectations',
    'extractWhatTheySayHappened', 'extractOperatingDifferences', 'extractObjection', 'extractRoleConfirmation', 'observeForCoaching', 'rememberStyle', 'ensureNextSession',
    'whatChangedOnTheirDealsToday']) service[m] = jest.fn(async () => null);
  /* The read under the one read at a time (oneReadAtATime, D-12-R12-04): a close of a session opened again reads through it from inside the
     gate, so the read itself is what is stood in for and counted. */
  service.assessAndThenReadNow = jest.fn(async () => null);
  const row = () => ({ id: 's1', groundId: 'g-stock', participantId: 'p-lerato', sessionNumber: 1, completedAt });
  const close = () => service.finishTheSession(row(), 'the person', { waitForTheCard: false });
  return { service, webhooks, close };
}

describe('a session that took words again is announced once', () => {
  it('Lerato finishes, writes again in the same period, and it closes again: the webhook fires once, and the assessment reads it twice', async () => {
    const { service, webhooks, close } = aSession();
    await close();
    await new Promise((r) => setImmediate(r));
    expect(webhooks.emit).toHaveBeenCalledTimes(1);
    expect(webhooks.emit).toHaveBeenCalledWith('org-msingi', 'checkin.completed', expect.anything());

    /* Her Monday message took words again (aFinishedSessionTakesWords) and the conversation closed again. */
    await close();
    await new Promise((r) => setImmediate(r));
    expect(webhooks.emit).toHaveBeenCalledTimes(1);
    expect(service.assessAndThenReadNow).toHaveBeenCalledTimes(2);
    expect(service.usage.emit).toHaveBeenCalledTimes(1);
    expect(service.ensureNextSession).toHaveBeenCalledTimes(1);
  });
});
