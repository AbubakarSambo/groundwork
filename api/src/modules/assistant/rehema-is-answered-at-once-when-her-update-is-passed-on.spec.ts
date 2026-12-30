import { theLinesOf } from '../email/a-mail-as-it-is-read-for-specs';
import { askGroundwork } from './request-92-harness';
import { byEmail, onWhatsApp } from './a-check-in-kept-in-the-app-is-not-read-on-whatsapp';
import { withTheReadingOf } from './the-reading-of-this-message';

/**
 * REHEMA, IN NO CHECK-IN, SENDS AN UPDATE IN SWAHILI ON WHATSAPP (channels month, run 9, R9-3 and R9-6), AS SHE AND AMANI READ IT.
 *
 * Her update is passed to Amani. Her reply was written in Swahili by one model call, then put into Swahili again by the WhatsApp door, which
 * puts every reply into the language of the message: two model calls in a row before she heard anything, and her answer came 29 seconds after
 * "Nipe muda kidogo.". On WhatsApp the reply is now the plain sentence, put into her language once by the door, and the English summary for
 * Amani is read after it, for the mail alone. By email, where no door translates, the reply is still written in her language here.
 */
const REHEMA = 'pipe imeisha kwa site ya likoni, nimeweka mpya. need 2 more joints tomorrow';
const SAYS = 'They finished the pipe at the Likoni site, put in a new one, and need two more joints tomorrow.';
const TO_HER = 'Asante. Kwa sasa hauko kwenye check-in inayoendelea, lakini nimempa Amani Otieno ujumbe wako.';

function rehema() {
  const extract = jest.fn(async () => ({ says: SAYS }));
  const respond = jest.fn(async () => TO_HER);
  const h = askGroundwork({ engine: { extract, respond } });
  h.prisma.person.findFirst = jest.fn(async ({ where }: any) => (where?.externalId === 'amani'
    ? { displayName: 'Amani Otieno', email: 'amani@tumaini.test' }
    : { displayName: 'Rehema Bakari', email: null, phone: '+254711200006', managerExternalId: 'amani' }));
  h.prisma.organization.findUnique = jest.fn(async () => ({ slug: 'tumaini', name: 'Tumaini Water' }));
  (h.prisma as any).inboundForward = { create: jest.fn(async ({ data }: any) => data) };
  const mails: Array<{ to: string; subject: string; text: string }> = [];
  (h.service as any).email = { sendTheAssistantsReply: jest.fn(async (to: string, subject: string, mail: { html: string }) => { mails.push({ to, subject, text: theLinesOf(mail).join('\n') }); return 'sent'; }) };
  const passOn = () => (h.service as any).passedToWhoTheyReportTo('org-a', 'p-rehema', REHEMA) as Promise<string>;
  return { extract, respond, mails, passOn };
}

const settle = () => new Promise((r) => setTimeout(r, 20));

describe('Rehema in no check-in, her update passed to Amani', () => {
  it('on WhatsApp she is answered without waiting on a model call, and the door puts it into Swahili once', async () => {
    const r = rehema();
    const said = await onWhatsApp(() => r.passOn());
    console.log(`WHAT REHEMA IS SENT, BEFORE THE DOOR PUTS IT INTO HER LANGUAGE\n${said}`);
    expect(said).toBe('Thank you. You are not in a check-in that is running, so I have passed this to Amani Otieno.');
    await settle();
    /* One reading, for Amani's mail only, with no reply to her in it. */
    expect(r.extract).toHaveBeenCalledTimes(1);
    expect(r.mails.map((m) => m.subject)).toEqual(['A message from Rehema Bakari']);
    console.log(`WHAT AMANI READS\n${r.mails[0].text}`);
    expect(r.mails[0].text).toContain(SAYS);
  });

  /* CHANGED (channels month, run 9, R9-18): by email the reply is no longer written by the model in its own words, which made five wordings of
     one line. The one plain line is put into her language by the one translator WhatsApp uses, from the language the reading found. */
  it('by email, where no door translates, the one line is put into her own language, and Amani still reads what it says', async () => {
    const r = rehema();
    const said = await byEmail(() => withTheReadingOf(REHEMA, { is: 'note', checkInId: null, stops: false, language: 'sw' }, () => r.passOn()));
    expect(said).toBe(TO_HER);
    expect((r.respond.mock.calls[0] as any[])[1][0].content).toBe('Thank you. You are not in a check-in that is running, so I have passed this to Amani Otieno.');
    await settle();
    expect(r.extract).toHaveBeenCalledTimes(1);
    expect(r.mails[0].text).toContain(SAYS);
  });
});
