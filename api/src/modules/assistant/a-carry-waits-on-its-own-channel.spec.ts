import { theCarryWaiting } from './a-message-is-carried';
import { byEmail, onWhatsApp } from './a-check-in-kept-in-the-app-is-not-read-on-whatsapp';
import { CARRY } from '../conversation/what-was-sent-through-groundwork';

/*
 * A MESSAGE WAITING FOR A YES WAITS ON ITS OWN CHANNEL (D-243M, day 02 retest 5). Mercy's email "please tell Wanjiru the leads spreadsheet has
 * lost all the December rows" was said back by email; a WhatsApp message from her about a taxi let it go, so her email "Yes, send it." found
 * nothing waiting, was asked "Who should I send this to", and her answer was made into the message "Yes, send it.".
 */
describe('a carry waits on the channel it was said back on', () => {
  const rows = [
    { id: 'j-mail', kind: `${CARRY}a`, state: 'proposed', createdAt: new Date('2027-01-13T15:20:30Z'), details: { channel: 'email', to: { first: 'Wanjiru' }, question: 'Mercy, I will send Wanjiru this today, in your words. The leads spreadsheet has lost all the December rows and I need someone to restore it. Shall I send it?' } },
  ];
  const prisma = { persistentJob: { findMany: async () => rows } };

  it('her email yes finds the spreadsheet message waiting by email', async () => {
    expect((await byEmail(() => theCarryWaiting(prisma, 'org', 'u-mercy')))?.id).toBe('j-mail');
  });

  it('a WhatsApp message about something else does not find it, so it cannot let it go', async () => {
    expect(await onWhatsApp(() => theCarryWaiting(prisma, 'org', 'u-mercy'))).toBeNull();
  });
});
