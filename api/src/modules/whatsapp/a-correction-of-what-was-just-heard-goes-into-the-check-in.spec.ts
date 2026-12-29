import { anInboundHarness } from './a-whatsapp-inbound-harness';
import { AssistantService } from '../assistant/assistant.service';
import { onWhatsApp } from '../assistant/a-check-in-kept-in-the-app-is-not-read-on-whatsapp';
import { withTheReadingOf } from '../assistant/the-reading-of-this-message';

/**
 * "IT IS MBALE, NOT BALE" GOES INTO THE CHECK-IN THAT ASKED (the Busara run, B3.3).
 *
 * Amani's voice note was read back with "Bale" and they were asked "Is that right?". Their correction was checked against the record, which holds
 * nothing of a check-in until it closes, so they read "I have not changed anything because I do not see Bale mentioned". Where the check finds
 * nothing the words are about, and they answer a check-in under way, they go into it. What the record does hold is still the check's.
 */
const WORDS = 'It is Mbale, not Bale. The rest is right.';
const REFUSED = 'I have not changed anything because I do not see Bale mentioned.';
const ANSWER = { is: 'answer', checkInId: 's-mavuno', stops: false, means: { kind: 'correction' } } as any;

function ask(checked: any, underWay = true): any {
  const a: any = Object.create(AssistantService.prototype);
  a.logger = { log: () => undefined, warn: () => undefined, error: () => undefined };
  a.prisma = {
    person: { findFirst: async () => ({ id: 'p-amani', externalId: 'amani', linkedUserId: 'u-amani' }), findUnique: async () => ({ id: 'p-amani', externalId: 'amani', linkedUserId: 'u-amani' }) },
    checkIn: { findFirst: jest.fn(async () => (underWay ? { id: 's-mavuno' } : null)) },
  };
  a.itAnswersWhatWaits = async () => false;
  a.aboutTheTargetsJustKept = async () => null;
  a.theGoalChangeSaidBackFirst = async () => null;
  a.theSameHoursTakenBack = async () => null;
  a.theHoursTheyCorrect = async () => null;
  a.aCorrectionChecked = async () => ({ lines: [], written: [], reply: REFUSED, ...checked });
  return a;
}
const said = (a: any, reading = ANSWER, door: (f: () => Promise<any>) => Promise<any> = onWhatsApp) => door(() => withTheReadingOf(WORDS, reading, () => a.respondInner('org-b', 'p-amani', WORDS)));

describe('a correction of what an open check-in just said back', () => {
  it('is handed back for the check-in when nothing on the record is what it is about', async () => {
    expect(await said(ask({ verdict: 'unclear' }))).toMatchObject({ forTheCheckIn: WORDS, blocks: [] });
    expect(await said(ask({ verdict: 'needs_proof' }))).toMatchObject({ forTheCheckIn: WORDS, blocks: [] });
  });

  it('is still the check of a correction when the record holds what it is about', async () => {
    for (const checked of [{ verdict: 'backed', written: [{ id: 'l' }] }, { verdict: 'contradicted' }, { verdict: 'already_held' }, { verdict: 'needs_proof', lines: [{ id: 'l' }] }]) {
      const r = await said(ask(checked));
      expect(r.forTheCheckIn).toBeUndefined();
      expect(r.blocks[0].body).toBe(REFUSED);
    }
  });

  it('is never handed back from the web, when it answers no check-in, or when that one is not under way', async () => {
    expect((await said(ask({ verdict: 'unclear' }), ANSWER, (f) => f())).forTheCheckIn).toBeUndefined();
    expect((await said(ask({ verdict: 'unclear' }), { ...ANSWER, is: 'note', checkInId: null })).forTheCheckIn).toBeUndefined();
    expect((await said(ask({ verdict: 'unclear' }, false))).forTheCheckIn).toBeUndefined();
  });

  it('the door puts the words in the check-in that asked, with nothing said before it, though two are open', async () => {
    const h = anInboundHarness({ open: [{ id: 's-farm', label: 'Weekly FARM team check-in' }, { id: 's-mavuno', label: 'Savings groups for coffee farmers' }] });
    h.assistant.whatTheMessageIs = jest.fn(async () => ANSWER);
    h.assistant.respond = jest.fn(async () => ({ blocks: [], composedBy: 'rules', lane: 'a_correction', forTheCheckIn: WORDS }));
    await h.service.handle('org-b', h.message(WORDS), 'ours');
    expect(h.conversation.sendMessage).toHaveBeenCalledTimes(1);
    expect(h.conversation.sendMessage).toHaveBeenCalledWith('s-mavuno', expect.anything(), WORDS, expect.objectContaining({ door: 'whatsapp' }));
    expect(h.said.join('\n')).not.toMatch(/Which is|Noted|not changed/);
  });
});
