import { EmailService } from './email.service';

/** B-003: the lead was told "You can invite the people involved now" at the moment the people she named were invited. */
async function theMail(invitedNow?: number) {
  const email = new EmailService({ get: () => undefined } as any, {} as any, {} as any);
  const sent: any[] = [];
  (email as any).sendEmail = jest.fn(async (m: any) => { sent.push(m); });
  await email.sendGroundApproved('wairimu@x.test', 'Wairimu', 'Msingi Q4 retail accounts', 'http://x/grounds/1', invitedNow as any);
  return sent[0].html.replace(/<[^>]+>/g, '').replace(/\s+/g, ' ');
}

describe('the mail that says an admin approved a check-in', () => {
  it('says the people she named have been invited, and need not be invited again', async () => {
    expect(await theMail(3)).toContain('Msingi Q4 retail accounts can go ahead. The people you named have been invited, so you don’t need to invite them again.');
    expect(await theMail(1)).toContain('The person you named has been invited, so you don’t need to invite them again.');
  });
  it('still tells her to invite people when nobody had been named', async () => {
    expect(await theMail(0)).toContain('You can invite people now.');
    expect(await theMail()).toContain('You can invite people now.');
  });

  it('says its lead confirms it next, where it was set up for somebody else to confirm', async () => {
    const email = new EmailService({ get: () => undefined } as any, {} as any, {} as any);
    const sent: any[] = [];
    (email as any).sendEmail = jest.fn(async (m: any) => { sent.push(m); });
    await email.sendGroundApproved('jabali@x.test', 'Jabali', 'Savings groups', 'http://x/grounds/1', 0, 'Rafiki');
    const read = sent[0].html.replace(/<[^>]+>/g, '').replace(/\s+/g, ' ');
    expect(read).toContain('Savings groups can go ahead. Rafiki confirms it next. Then people are invited.');
    expect(read).not.toContain('You can invite people');
  });
});
