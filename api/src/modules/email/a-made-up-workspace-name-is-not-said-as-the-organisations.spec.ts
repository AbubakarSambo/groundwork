import { EmailService } from './email.service';
import { askName, theAssistantsCaption } from '../assistant/ask-name';

/**
 * "Your questions to Ask Wanjiru's workspace stay private." came from an organisation created with no name, which Groundwork calls "Wanjiru's workspace".
 * That is a placeholder, not a name. Until a real name is given the sentence says no organisation; once one is given, it says that.
 * Changed 2 December 2026: since 26 November (Hafsah's standards of 2 November) the assistant is "your assistant" and the organisation is
 * named under it, as the Desk it helps with (theAssistantsCaption). So the made-up name is now kept out of the caption, which is where it would show.
 */
describe('a name Groundwork made up is not said as the organisation', () => {
  it.each(["Wanjiru's workspace", 'Wanjiru’s workspace', 'My workspace', 'Wanjiru Kamau\'s workspace'])('%s reads no organisation under the assistant', (made) => {
    expect(askName(made)).toBe('your assistant');
    expect(theAssistantsCaption(made)).toBe('Helps you navigate your Desk.');
    /* Changed 13 December 2026 (channels month, run 12, R12-11; Hafsah's standards of 2 November 2026: "no privacy notes in messages or screens"): the sentence about who reads what is no longer said in an invitation, so it is not checked here. */
  });
  it('a real name is used once one is given', () => {
    expect(theAssistantsCaption('Baridi Appliances')).toBe('Helps you navigate your Baridi Appliances Desk.');
    expect(theAssistantsCaption('Workspace Studio')).toBe('Helps you navigate your Workspace Studio Desk.');
  });
  it('the invitation to a team does not call the organisation by the made-up name', async () => {
    const sent: any[] = [];
    const svc = new EmailService({ get: () => undefined } as any, {} as any, { platformSetting: { findUnique: async () => null } } as any);
    (svc as any).sendEmail = jest.fn(async (o: any) => { sent.push(o); });
    await svc.sendUserInvite('a@x.test', 'Amani', 'tok', "Wanjiru's workspace");
    const read = sent[0].subject + ' ' + sent[0].html.replace(/<[^>]+>/g, ' ');
    expect(read).not.toMatch(/workspace/i);
    /* Changed 19 December 2026 (the 19 December demo run, F1.6): the invitation is the welcome, signed by whoever invited them; with nobody named, it is said plainly. */
    expect(sent[0].subject).toBe('You have been invited to your team');
    expect(read).toContain('You have been invited to your team.');
    /* Changed 13 December 2026 (channels month, run 12, R12-11; Hafsah's standards of 2 November 2026: "no privacy notes in messages or screens"): the admins' line about who reads what is gone too. */
    expect(read).not.toContain('Admins can read');
  });
});
