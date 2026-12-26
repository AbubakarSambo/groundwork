import { readFileSync } from 'fs';
import { join } from 'path';
import { ConversationService } from './conversation.service';
import { SESSION_CLOSE_MARKER } from './prompt-library';
import { withTheReadingOf } from '../assistant/the-reading-of-this-message';

/*
 * CHANNELS MONTH, RUN 12, R12-21. A short answer in a check-in on WhatsApp or by email was read twice before its reply: once by the door
 * (who-a-message-is-for.ts, whose reading holds what they mean, beside the question waiting) and again in the check-in, to see whether it
 * was a finish or an answer to the read-back. Each read is a model call the person waits on. The check-in now takes the door's reading,
 * and reads a message itself only in the app, where no door read it.
 */

const turns = [
  { role: 'AI', content: 'What else should I know about this week?' },
  { role: 'PERSON', content: 'Kijani spend this week is KES 187,950.' },
  { role: 'AI', content: 'Anything else?' },
] as any[];

function aCheckIn(kind: string) {
  const svc: any = Object.create(ConversationService.prototype);
  svc.anthropic = { extract: jest.fn(async () => ({ kind })) };
  svc.prompts = null;
  return svc;
}
const theDoorRead = (kind: string) => ({ is: 'answer', checkInId: 'ci-1', stops: false, means: { kind } }) as any;

describe('a short answer in a check-in', () => {
  it('on WhatsApp or by email, is closed on the reading the door already made, with no second model call', async () => {
    const svc = aCheckIn('other');
    const said = await withTheReadingOf("That's all from me", theDoorRead('finished'), () => svc.aTypedFinish(turns, "That's all from me"));
    expect(said).toBe(`Understood. ${SESSION_CLOSE_MARKER}`);
    expect(svc.anthropic.extract).not.toHaveBeenCalled();
  });

  it('read by the door as an answer, is answered as one, again with no second model call', async () => {
    const svc = aCheckIn('finished');
    const said = await withTheReadingOf('Pickup is back. Starting Likoni routes tomorrow.', theDoorRead('update'), () => svc.aTypedFinish(turns, 'Pickup is back. Starting Likoni routes tomorrow.'));
    expect(said).toBeNull();
    expect(svc.anthropic.extract).not.toHaveBeenCalled();
  });

  it('in the app, where no door read it, is read here once, with the question they were answering', async () => {
    const svc = aCheckIn('finished');
    const said = await svc.aTypedFinish(turns, "That's all from me");
    expect(said).toBe(`Understood. ${SESSION_CLOSE_MARKER}`);
    expect(svc.anthropic.extract).toHaveBeenCalledTimes(1);
    expect(svc.anthropic.extract.mock.calls[0][1][0].content).toContain('Anything else?');
  });

  it('a reading made of other words is never taken for this message', async () => {
    const svc = aCheckIn('other');
    const said = await withTheReadingOf('Something else entirely', theDoorRead('finished'), () => svc.aTypedFinish(turns, "That's all from me"));
    expect(said).toBeNull();
    expect(svc.anthropic.extract).toHaveBeenCalledTimes(1);
  });
});

describe('each door hands its reading to the check-in, and the reply does not wait for what it does not say', () => {
  const src = (p: string) => readFileSync(join(__dirname, p), 'utf8');
  it('WhatsApp and email answer in the check-in inside the reading they made', () => {
    expect(src('../public-api/whatsapp-for-an-organisation.service.ts')).toContain("withTheReadingOf(text, reading, async () => await this.conversation.sendMessage(");
    expect(src('../public-api/a-forward-from-a-team-member.service.ts')).toContain('withTheReadingOf(words, r, () => this.keep(');
  });
  it('which open differences the reply raised is read after the reply, never before it', () => {
    const conversation = src('conversation.service.ts');
    expect(conversation).not.toMatch(/await theDifferencesTheReplyRaised\(/);
    expect(conversation).toMatch(/void Promise\.resolve\(theDifferencesTheReplyRaised\(/);
  });
});
