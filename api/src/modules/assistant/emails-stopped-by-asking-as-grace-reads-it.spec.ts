import { askGroundwork, textOf } from './request-92-harness';
import { WHAT_STILL_ARRIVES } from '../engagement/the-ways-to-stop-mail';

/**
 * STOPPING THE EMAILS BY ASKING (channels month evaluation, run 3, m-r-close-1). Grace replied to a Groundwork email: "I asked last week for
 * my account to be closed and nothing happened. If you cannot close it, at least stop the emails." She read that the record "only holds your
 * check-ins, commitments, to-dos, and organisation list" and that there was "no way for me to do either for you", while every one of those
 * emails has a link that stops them. Chat is king: what the link does, asking does. The model reads the wish (the one reading, with the
 * guide); the stop itself is the link's own code (TheWaysToStopMail), for the address she is known by. Read here as Grace reads it.
 */

const GRACE = 'grace@dormant.test';

function asGrace(reads: Record<string, { kind: string; guide?: string; asks?: string[] }>, stoppedInSettings = false) {
  const engine = {
    respond: jest.fn(async () => { throw new Error('no composing here'); }),
    extract: jest.fn(async (prompt: string, h: any[]) => {
      if (!/You read one message/.test(prompt)) return null;
      const said = String(h[0].content).split('\n')[0];
      return reads[said] ?? { kind: 'other' };
    }),
  };
  const h = askGroundwork({ userId: 'u-1', role: 'ADMIN', displayName: 'Grace Wanjiru', engine });
  /* The rows the link stops: her roster entry's, and the one for her address. */
  const byRoster = [{ organizationId: 'org-a', personExternalId: 'u-1', unsubscribedAt: null as Date | null }];
  const byAddress = new Map<string, { email: string; unsubscribedAt: Date | null }>();
  const user = { id: 'u-1', email: GRACE, role: 'ADMIN', organizationId: 'org-a', emailNotifications: !stoppedInSettings };
  h.prisma.user.findUnique = jest.fn(async ({ where }: any) => (where.id === 'u-1' || where.email === GRACE ? user : null));
  h.prisma.user.updateMany = jest.fn(async ({ where, data }: any) => {
    if (where.email !== GRACE || (where.emailNotifications !== undefined && where.emailNotifications !== user.emailNotifications)) return { count: 0 };
    Object.assign(user, data);
    return { count: 1 };
  });
  h.prisma.person.findMany = jest.fn(async ({ where }: any) => (String(where?.email?.equals ?? '').toLowerCase() === GRACE ? [{ organizationId: 'org-a', externalId: 'u-1' }] : []));
  h.prisma.emailPreference = {
    updateMany: jest.fn(async ({ data }: any) => { byRoster.forEach((r) => (r.unsubscribedAt = data.unsubscribedAt)); return { count: byRoster.length }; }),
    findMany: jest.fn(async () => byRoster),
  };
  h.prisma.emailAddressPreference = {
    findUnique: jest.fn(async ({ where }: any) => byAddress.get(where.email) ?? null),
    upsert: jest.fn(async ({ where, create, update }: any) => { const r = byAddress.get(where.email); const row = r ? Object.assign(r, update) : { ...create }; byAddress.set(where.email, row); return row; }),
    updateMany: jest.fn(async ({ where, data }: any) => { const r = byAddress.get(where.email); if (r) Object.assign(r, data); return { count: r ? 1 : 0 }; }),
  };
  const says = async (m: string) => textOf(await h.service.respond('org-a', 'p1', m));
  const stopped = () => !!byAddress.get(GRACE)?.unsubscribedAt && byRoster.every((r) => !!r.unsubscribedAt);
  return { ...h, says, stopped, user };
}

const HER_REPLY = 'I asked last week for my account to be closed and nothing happened. If you cannot close it, at least stop the emails.';
const BACK_ON = 'Actually, please send me the emails again.';
const ONLY_MENTIONS_EMAIL = 'Did you get the email I sent Joseph about the Kisauni drawings?';

describe('stopping the emails Groundwork decides to send, by asking, as Grace reads it', () => {
  /* Updated 11 December 2026 (Hafsah): leaving is done by asking, with "Are you sure?" first, so it no longer sends her to Your settings.
     Updated again the same day (channels month, run 6, R6-29): a message with several asks is read as each ask in her words, and each is
     answered on its own, so the bridging line "You also asked to stop using Groundwork altogether." that the one-off `also` added is gone:
     the question whether she is sure follows the stop as its own answer. */
  it('her reply stops them for her address, and she reads in short sentences what stopped, that she still gets what she asks for, how to get them back, and whether she is sure she wants to leave', async () => {
    const CLOSE_IT = 'I asked last week for my account to be closed and nothing happened.';
    const STOP_THEM = 'If you cannot close it, at least stop the emails.';
    const g = asGrace({
      [HER_REPLY]: { kind: 'wants', guide: 'stop_my_emails', asks: [CLOSE_IT, STOP_THEM] },
      [CLOSE_IT]: { kind: 'wants', guide: 'stop_using_groundwork' },
      [STOP_THEM]: { kind: 'wants', guide: 'stop_my_emails' },
    });
    const said = await g.says(HER_REPLY);
    expect(g.stopped()).toBe(true);
    expect(said).toBe([
      [
        'I have stopped the reminders and summaries sent to you by email, and the ones that say a check-in is open.',
        'You will still get sign-in links, approvals waiting for you, and anything you ask me for.',
        'If you want them back, ask me to turn them back on.',
      ].join(' '),
      'If you leave, you will lose access to Baridi straight away, and your sign-in will be turned off, because it is the only organisation you belong to. What you said in your check-ins stays on the record. Are you sure you want to leave Baridi?',
    ].join('\n'));
    /* The long list of what still arrives stays on the link's page only (R6-16): the reply is short. */
    expect(said).not.toContain(WHAT_STILL_ARRIVES);
    expect(said.split('\n')[0].length).toBeLessThan(290);
    expect(said).not.toMatch(/\baccount\b|only holds|no way for me|Your settings/i);
  });

  it('asking only to stop the emails says nothing about leaving', async () => {
    const g = asGrace({ 'Please stop sending me these emails.': { kind: 'wants', guide: 'stop_my_emails' } });
    const said = await g.says('Please stop sending me these emails.');
    expect(g.stopped()).toBe(true);
    expect(said).toBe([
      'I have stopped the reminders and summaries sent to you by email, and the ones that say a check-in is open.',
      'You will still get sign-in links, approvals waiting for you, and anything you ask me for.',
      'If you want them back, ask me to turn them back on.',
    ].join(' '));
    expect(said).not.toMatch(/leave|altogether/i);
  });

  it('said while a check-in is being set up, it stops the emails and leaves the set-up waiting (31 December 2026)', async () => {
    const g = asGrace({ 'STOP EMAILING ME': { kind: 'wants', guide: 'stop_my_emails' } });
    const setUp = { id: 'su', kind: 'check_in_setup', state: 'PARKED', summary: 'Who are the drivers?', payload: {}, createdAt: new Date() };
    g.prisma.assistantProposal.findFirst = jest.fn(async () => setUp);
    g.prisma.assistantProposal.update = jest.fn(async ({ data }: any) => Object.assign(setUp, data));
    const said = await g.says('STOP EMAILING ME');
    expect(g.stopped()).toBe(true);
    expect(said).toContain('I have stopped the reminders and summaries sent to you by email');
    expect(said).not.toContain('stopped setting it up');
    expect(setUp.state).toBe('PARKED');
  });

  it('asked again once they are stopped, she is told they already were, and nothing else changes', async () => {
    const g = asGrace({ [HER_REPLY]: { kind: 'wants', guide: 'stop_my_emails' } });
    await g.says(HER_REPLY);
    const said = await g.says(HER_REPLY);
    expect(said.startsWith('The reminders and summaries sent to you by email were already stopped. You will still get sign-in links, approvals waiting for you, and anything you ask me for.')).toBe(true);
    expect(g.stopped()).toBe(true);
  });

  it('asking to turn them back on turns them back on, the Settings switch included', async () => {
    const g = asGrace({ [HER_REPLY]: { kind: 'wants', guide: 'stop_my_emails' }, [BACK_ON]: { kind: 'wants', guide: 'turn_my_emails_back_on' } }, true);
    await g.says(HER_REPLY);
    /* Changed for the 21 December demo run (F1.8): it first says where her reports go, from the real setting. */
    expect(await g.says(BACK_ON)).toBe('Your reports already come to you by email, at grace@dormant.test. I have turned the reminders, summaries and insights sent to you by email back on, so they will reach you again.');
    expect(g.stopped()).toBe(false);
    expect(g.user.emailNotifications).toBe(true);
  });

  it('asking for them back when they were never stopped changes nothing, and says so', async () => {
    /* Changed for recording 21 (F1.8): the same fact in plain words, never "were not stopped ... Nothing has changed.". */
    const g = asGrace({ [BACK_ON]: { kind: 'wants', guide: 'turn_my_emails_back_on' } });
    expect(await g.says(BACK_ON)).toBe('Your reports already come to you by email, at grace@dormant.test. You will still get your reminders, summaries and insights by email.');
  });

  /*
   * THE 21 DECEMBER DEMO RUN, F1.8. Hajiya Fatima was to "choose to get reports by email", and Settings has no such choice: since 11 December
   * everyone gets both. So she asks her assistant in words, and is told the true thing from the real setting, and nothing is turned off.
   */
  it('asking for the reports by email as well is told they already come there, with the address, and changes nothing', async () => {
    const REPORTS = 'Please send me the reports by email as well.';
    const g = asGrace({ [REPORTS]: { kind: 'wants', guide: 'turn_my_emails_back_on' } });
    const said = await g.says(REPORTS);
    expect(said).toBe('Your reports already come to you by email, at grace@dormant.test. You will still get your reminders, summaries and insights by email.');
    expect(g.stopped()).toBe(false);
    expect(g.user.emailNotifications).toBe(true);
  });

  it('asking for the reports by email when she had stopped the emails turns them back on, and says so', async () => {
    const REPORTS = 'Please send me the reports by email as well.';
    const g = asGrace({ [HER_REPLY]: { kind: 'wants', guide: 'stop_my_emails' }, [REPORTS]: { kind: 'wants', guide: 'turn_my_emails_back_on' } }, true);
    await g.says(HER_REPLY);
    expect(await g.says(REPORTS)).toBe('Your reports already come to you by email, at grace@dormant.test. I have turned the reminders, summaries and insights sent to you by email back on, so they will reach you again.');
    expect(g.stopped()).toBe(false);
  });

  it('a message that only mentions an email stops nothing', async () => {
    const g = asGrace({ [ONLY_MENTIONS_EMAIL]: { kind: 'question' } });
    await g.says(ONLY_MENTIONS_EMAIL).catch(() => '');
    expect(g.stopped()).toBe(false);
    expect(g.prisma.emailAddressPreference.upsert).not.toHaveBeenCalled();
    expect(g.prisma.emailPreference.updateMany).not.toHaveBeenCalled();
  });

  it('asking how to stop them is told how, and stops nothing', async () => {
    const g = asGrace({ 'how do I stop these emails?': { kind: 'how_to', guide: 'stop_my_emails' } });
    expect(await g.says('how do I stop these emails?')).toBe('Tell me in your own words, for example "Please stop sending me these emails."');
    expect(g.stopped()).toBe(false);
  });

  /* Updated 11 December 2026 (Hafsah): leaving is done by asking now, so she is asked if she is sure instead of being sent to Your settings
     (the whole of leaving is read in leaving-by-asking.spec.ts). */
  it('asking to stop using Groundwork altogether is asked if she is sure, and stops no emails', async () => {
    const g = asGrace({ 'I want to stop using Groundwork.': { kind: 'wants', guide: 'stop_using_groundwork' } });
    expect(await g.says('I want to stop using Groundwork.')).toMatch(/Are you sure you want to leave Baridi\?$/);
    expect(g.stopped()).toBe(false);
  });
});
