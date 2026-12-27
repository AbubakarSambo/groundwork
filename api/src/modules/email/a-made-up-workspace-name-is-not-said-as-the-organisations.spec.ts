import { EmailService, whoSeesWhatYouSayIn } from './email.service';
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
    expect(whoSeesWhatYouSayIn({ scenario: 'OKR_ALIGNMENT', peersVisibleToEachOther: null, organization: { name: made } })).toBe(
      /* Changed 15 November 2026: the one owner's sentence (whoCanReadWhatYouSay); the Ask name is pinned by the line above. */
      'You see your own report straight away. The person who runs it shares a team report when it is ready. Nobody else reads your conversation.',
    );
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
    expect(sent[0].subject).toBe("You've been added to Groundwork");
    expect(read).toContain('Your team has added you to Groundwork.');
    /* The assistant is not named here any more: the invitation keeps one line on who sees what (Hafsah, 4 November), the admins'. */
    expect(read).toContain('Admins can read the board and the team reports.');
  });
});
