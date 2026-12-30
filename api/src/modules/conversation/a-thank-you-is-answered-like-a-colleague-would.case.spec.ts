import { GroundMoment, GroundScenario, PartyType } from '@prisma/client';
import { buildIntakeBlock } from './prompt-library';
import { whatTheModelSaid } from '../assistant/ask-understands-with-the-model';
import { whatICanDoWith } from '../assistant/the-router-is-deterministic';
import { onWhatsApp } from '../assistant/a-check-in-kept-in-the-app-is-not-read-on-whatsapp';

/** Run 9: "Thank you!" got "I cannot answer that one yet" and a menu after finishing, was taken as an answer mid-round, and opened the check-in with no acknowledgement. */
describe('a thank you', () => {
  it('is said to the model as context in every round, first message and mid-round', () => {
    const block = buildIntakeBlock({ scenario: GroundScenario.NEW_HIRE, partyType: PartyType.INITIATOR, sessionNumber: 1, otherPartyCheckedIn: false, groundLabel: 'Lanterns', moment: GroundMoment.STARTING } as any);
    expect(block).toMatch(/COURTESY: If their latest message is only thanks/);
    expect(block).toMatch(/You're welcome/);
    expect(block).toMatch(/not their answer to the question that is open/);
    expect(block).toMatch(/Never offer a menu/);
  });
  it('is a kind the model can read it as, apart from hello', () => {
    expect(whatTheModelSaid({ kind: 'thanks' })?.kind).toBe('thanks');
    expect(whatTheModelSaid({ kind: 'greeting' })?.kind).toBe('greeting');
  });
  /*
   * CHANGED 1 December 2026 (Halden round 3, group 5, the thank-you and hello replies). This pinned "You have no check-in open right now, and I will
   * message you here when the next one opens", which was untrue for anybody whose session for the period was taking their words (group 4). The
   * reply now says what their sessions for this period are, read by theirSessionsNow, the one read every door uses.
   */
  it('is never met with a menu or an untrue "no check-in open" where somebody only says hello on WhatsApp', async () => {
    expect(await onWhatsApp(async () => whatICanDoWith('Hello', ['Sales team, Q4']).line)).toBe('Hello. Your check-in “Sales team, Q4” is open to you for this period, so what you tell me about your work goes into it. You can also ask me something.');
    expect(await onWhatsApp(async () => whatICanDoWith('Hello', []).line)).toBe('Hello. You are not in a check-in that is running, so there is nothing for you to answer. You can ask me something.');
    expect(await onWhatsApp(async () => whatICanDoWith('Hello').line)).toBe('Hello. You can ask me something, or tell me about your work.');
    expect(await onWhatsApp(async () => whatICanDoWith('Hello', ['Sales team, Q4']).line)).not.toMatch(/no check-in open/);
    expect(whatICanDoWith('Hello').line).toBe('Hello. Ask me something, or pick one of these.');
  });
  /* Channels month, run 13, R13-6: Halima's emailed answer got "Hello Halima, / Hello Halima. Having the county offices ...". The email greets; the reply in the check-in never does. */
  it('is greeted once by email: the check-in reply never begins with a greeting, and the email adds the one greeting', () => {
    const block = buildIntakeBlock({ scenario: GroundScenario.NEW_HIRE, partyType: PartyType.PARTICIPANT, sessionNumber: 2, otherPartyCheckedIn: false, groundLabel: 'Monday check-in', moment: GroundMoment.STARTING } as any);
    expect(block).toMatch(/Never begin a reply with "Hello", another greeting or their name/);
    expect(block).not.toMatch(/"Hello" back/);
    const { whatWeSayToTheirAnswer } = require('../email/a-forward-from-a-team-member');
    const email: string = whatWeSayToTheirAnswer('Halima', 'Who at the county offices does Amani need to call?');
    expect(email.match(/Hello/g)).toHaveLength(1);
    expect(email.startsWith('Hello Halima,')).toBe(true);
  });
});
