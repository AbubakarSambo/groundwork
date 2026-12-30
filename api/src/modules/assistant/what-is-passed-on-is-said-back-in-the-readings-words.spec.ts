import { askGroundwork } from './request-92-harness';
import { byEmail, onWhatsApp } from './a-check-in-kept-in-the-app-is-not-read-on-whatsapp';
import { withTheReadingOf } from './the-reading-of-this-message';
import { whatTheMessageIs } from './who-a-message-is-for';

/**
 * WHAT IS PASSED ON IS SAID BACK FROM WHAT THEY SENT (channels month, run 11, R11-21), AS JUMA AND REHEMA READ IT.
 *
 * Juma, in no check-in, wrote "We completed three of the five meter routes in Bamburi. The other two are waiting for the keys from the estate
 * office." and read "Thank you. You are not in a check-in that is running, so I have passed this to Amani Otieno.", the one fixed sentence
 * everybody read whatever they sent. Who it goes to is still the fixed rule (whoAnUpdateGoesTo). The one reading every message already gets is
 * now told who that is, by name, and writes what they read if it is passed on, in their language, so the reply costs no call of its own.
 */
const JUMA = 'We completed three of the five meter routes in Bamburi. The other two are waiting for the keys from the estate office.';
const WRITTEN = 'Thank you for letting me know that three of the five Bamburi routes are done and the other two are waiting for keys from the estate office. I have passed this to Amani Otieno.';
const REHEMA = 'shanzu imekwisha, valves 2 zimebadilishwa';
const KWA_REHEMA = 'Asante kwa habari kwamba Shanzu imekwisha na valves mbili zimebadilishwa. Nimempa Amani Otieno ujumbe wako.';

describe('the one reading, told who it would be passed to', () => {
  it('is told the name, and gives back what they read', async () => {
    const extract = jest.fn(async () => ({ is: 'note', passed_on: WRITTEN, language: 'en' }));
    const r = await whatTheMessageIs({ extract } as any, null, { message: JUMA, channel: 'whatsapp', open: [], passedOnTo: 'Amani Otieno' });
    const content = (extract.mock.calls[0] as any[])[1][0].content as string;
    expect(content).toContain('it is passed on to Amani Otieno');
    expect(content).toContain('in the language of their message');
    expect(r.passedOn).toBe(WRITTEN);
  });
  /* Run 12, R12-1: Juma read "your update on the Bamburi meter routes-three completed and two waiting for keys", two pieces joined by a dash,
     because the writer of passed_on was never given the product's one plain-wording instruction. Both roads that write it now carry it. */
  it('is given the one plain-wording instruction, so nothing it writes joins pieces with a dash', async () => {
    const { PLAIN_WORDS } = require('../conversation/plain-words');
    const { howToSayItWasPassedOn } = require('../email/a-forward-from-a-team-member');
    const extract = jest.fn(async () => ({ is: 'note', passed_on: WRITTEN, language: 'en' }));
    await whatTheMessageIs({ extract } as any, null, { message: JUMA, channel: 'whatsapp', open: [], passedOnTo: 'Amani Otieno' });
    const content = (extract.mock.calls[0] as any[])[1][0].content as string;
    expect(content).toContain(PLAIN_WORDS);
    expect(PLAIN_WORDS).toContain('Never join pieces with colons, dashes, dots, arrows or slashes.');
    expect(howToSayItWasPassedOn('Amani Otieno')).toContain(PLAIN_WORDS);
  });
  it('is not asked for it when nothing would be passed on', async () => {
    const extract = jest.fn(async () => ({ is: 'note', passed_on: WRITTEN }));
    const r = await whatTheMessageIs({ extract } as any, null, { message: JUMA, channel: 'whatsapp', open: [] });
    expect((extract.mock.calls[0] as any[])[1][0].content).not.toContain('passed on to');
    expect(r.passedOn).toBeUndefined();
  });
});

function inNoCheckIn(name: string, phone: string) {
  const extract = jest.fn(async () => ({ says: 'An update for Amani.' }));
  const respond = jest.fn(async (_s: string, h: any[]) => `translated: ${h[0].content}`);
  const h = askGroundwork({ engine: { extract, respond } });
  h.prisma.person.findFirst = jest.fn(async ({ where }: any) => (where?.externalId === 'amani'
    ? { displayName: 'Amani Otieno', email: 'amani@tumaini.test' }
    : { displayName: name, email: null, phone, managerExternalId: 'amani' }));
  h.prisma.organization.findUnique = jest.fn(async () => ({ slug: 'tumaini', name: 'Tumaini Water' }));
  (h.prisma as any).inboundForward = { create: jest.fn(async ({ data }: any) => data), findFirst: jest.fn(async () => null) };
  (h.service as any).email = { sendTheAssistantsReply: jest.fn(async () => 'sent') };
  const passOn = (message: string) => (h.service as any).passedToWhoTheyReportTo('org-a', 'p-x', message) as Promise<string>;
  return { respond, passOn };
}

describe('what Juma and Rehema read when their update is passed to Amani', () => {
  it('Juma, on WhatsApp, reads the words the reading wrote from what he sent', async () => {
    const j = inNoCheckIn('Juma Mwangi', '+254711200003');
    const said = await onWhatsApp(() => withTheReadingOf(JUMA, { is: 'note', checkInId: null, stops: false, passedOn: WRITTEN }, () => j.passOn(JUMA)));
    console.log(`WHAT JUMA READS\n${said}`);
    expect(said).toBe(WRITTEN);
  });
  it('Rehema, by email, reads the Swahili the reading wrote, with no second call to translate it', async () => {
    const r = inNoCheckIn('Rehema Bakari', '+254711200006');
    const said = await byEmail(() => withTheReadingOf(REHEMA, { is: 'note', checkInId: null, stops: false, language: 'sw', passedOn: KWA_REHEMA }, () => r.passOn(REHEMA)));
    console.log(`WHAT REHEMA READS\n${said}`);
    expect(said).toBe(KWA_REHEMA);
    expect(r.respond).not.toHaveBeenCalled();
  });
  it('when the reading wrote nothing, the plain line is said', async () => {
    const j = inNoCheckIn('Juma Mwangi', '+254711200003');
    const said = await onWhatsApp(() => withTheReadingOf(JUMA, { is: 'note', checkInId: null, stops: false }, () => j.passOn(JUMA)));
    expect(said).toBe('Thank you. You are not in a check-in that is running, so I have passed this to Amani Otieno.');
  });
});

describe('every door reads the message with who it would go to', () => {
  it('Juma, in no check-in, is read with Amani named, and the reading carries his reply', async () => {
    const extract = jest.fn(async (_p: string, h: any[], schema: any) => (schema?.name === 'what_the_message_is' ? { is: 'note', passed_on: h[0].content.includes('passed on to Amani Otieno') ? WRITTEN : undefined } : null));
    const h = askGroundwork({ engine: { extract: jest.fn() } });
    /* The real reading's own words, not the harness's older stand-in for it. */
    (h.service as any).engine.extract = extract;
    h.prisma.person.findFirst = jest.fn(async ({ where }: any) => (where?.externalId === 'amani' ? { displayName: 'Amani Otieno', email: 'amani@tumaini.test' } : { displayName: 'Juma Mwangi', email: null, phone: '+254711200003', managerExternalId: 'amani' }));
    h.prisma.organization.findUnique = jest.fn(async () => ({ slug: 'tumaini', name: 'Tumaini Water' }));
    const r = await (h.service as any).whatTheMessageIs('org-a', 'p-juma', { message: JUMA, channel: 'whatsapp', open: [] });
    expect(r.passedOn).toBe(WRITTEN);
  });
});
