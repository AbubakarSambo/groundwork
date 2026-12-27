import { whatWasDone } from './what-was-done';
import { theWaySaid } from './a-check-in-set-up-by-talking';

/**
 * WHAT BRIAN READS AFTER OPENING A CHECK-IN IN THE NIGHT (20-day run, D-138). He read "Faith Chepkoech has been invited by email and on
 * WhatsApp" while the WhatsApp message was held until seven in the morning in Nairobi. What he reads now says what went and what waits,
 * from howTheInvitationGoes, before he says yes and after it is done.
 */
describe('Brian opens "Password reset bug" for Faith', () => {
  it('in the night, he is told the email went and the WhatsApp message goes at 7 in the morning', () => {
    expect(whatWasDone({ kind: 'opened', groundId: 'g-1', label: 'Password reset bug', invited: [{ name: 'Faith Chepkoech', byEmail: true, onWhatsApp: true, whatsAppWaits: true }], notInvited: [], numbersNotKept: [] }))
      .toBe('I have opened "Password reset bug". Faith Chepkoech has been invited by email, and the invitation on WhatsApp goes at 7 in the morning.');
  });
  it('with a number only, in the night, nothing is said as sent yet', () => {
    expect(whatWasDone({ kind: 'opened', groundId: 'g-1', label: 'Password reset bug', invited: [{ name: 'Faith Chepkoech', byEmail: false, onWhatsApp: true, whatsAppWaits: true }], notInvited: [], numbersNotKept: [] }))
      .toBe('I have opened "Password reset bug". Faith Chepkoech will be invited on WhatsApp at 7 in the morning.');
  });
  it('in the day, both went, as before', () => {
    expect(whatWasDone({ kind: 'opened', groundId: 'g-1', label: 'Password reset bug', invited: [{ name: 'Faith Chepkoech', byEmail: true, onWhatsApp: true, whatsAppWaits: false }], notInvited: [], numbersNotKept: [] }))
      .toBe('I have opened "Password reset bug". Faith Chepkoech has been invited by email and on WhatsApp.');
  });
  it('the say-back before his yes says the same', () => {
    expect(theWaySaid({ byEmail: true, onWhatsApp: true, whatsAppWaits: true })).toBe('by email now, and on WhatsApp at 7 in the morning');
    expect(theWaySaid({ byEmail: true, onWhatsApp: true, whatsAppWaits: false })).toBe('by email and on WhatsApp');
  });
});
