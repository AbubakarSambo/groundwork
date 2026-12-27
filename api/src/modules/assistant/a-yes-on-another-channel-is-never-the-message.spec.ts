import { answerTheCarryWaiting } from './a-message-is-carried';
import { byEmail } from './a-check-in-kept-in-the-app-is-not-read-on-whatsapp';

/* D-309A (day 01 retest 13): Mercy's message was said back by email; her "Yes please." came in the app, where nothing waited, and was offered as
   the message itself: "I will send Wanjiru your message today, as you wrote it. “Yes please.”". A message waiting on another channel hears her yes,
   and anything else leaves it waiting where it was. */
describe('a yes on another channel answers the message waiting there', () => {
  const job = { id: 'j1', kind: 'carry:1', state: 'proposed', createdAt: new Date(), title: 'Tomas owes me', details: { channel: 'email', question: 'Mercy, I will send Wanjiru this today. Shall I send it?', toFirst: 'Wanjiru' } };
  const doors = (does: string) => ({
    prisma: { persistentJob: { findMany: async () => [job], update: async () => ({}) } },
    engine: { extract: async () => ({ does }) },
    prompts: null,
  }) as any;

  it('a "no thanks" in the app about something else leaves the email message waiting, and is not read as its answer', async () => {
    const r = await answerTheCarryWaiting(doors('asks'), { organizationId: 'org', userId: 'u-mercy', message: 'What is my leave balance?' });
    expect(r).toEqual({ said: null, waiting: null });
  });

  it('the same message on its own channel is still answered there', async () => {
    const r = await byEmail(() => answerTheCarryWaiting(doors('no'), { organizationId: 'org', userId: 'u-mercy', message: 'No.' }));
    expect(r.said).toBe('All right. I have not sent that message to Wanjiru.');
  });
});
