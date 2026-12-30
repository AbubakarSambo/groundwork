import { anEmailAsRead } from './an-email-as-it-is-read-for-specs';
import { sendWhatGroundworkIsDoing, theWaitingByEmail, theWaitingWords, WAITING_SENDER } from './waiting-on-the-people-you-invited';
import { ENGAGEMENT_MOMENT_KEY as RELEASE_MOMENT_KEY } from './the-engagement-release-moment';
import { ROUTINE_EMAILS } from './one-routine-message-a-day';
import { WHAT_EACH_MAIL_IS } from '../email/nothing-goes-out-that-was-turned-off';
import { shouldSayWhatGroundworkIs } from '../email/what-groundwork-is';
import { THE_MORNING_JOBS } from '../grounds/grounds.cron';

/**
 * JOURNEY 3 AGAIN, WHILE IT HAPPENS (engagement spec section 5), AS BARAKA READS IT.
 *
 * Baraka invites Kito, Lerato, Tobi and Peter to "Distributor review" on 8 October and nobody starts. He used to hear nothing for two weeks, and then be told
 * the reminders were over. On the first reminder day he is now told, once, who was invited and when, who has been reminded, when the next reminders go, and that he
 * need not chase anyone. It is not sent once anybody has started, nor for a check-in made before the release, stalled, or with the reminders turned off.
 */
const RELEASE = new Date('2026-10-01T00:00:00Z');
const INVITED = new Date('2026-10-08T08:00:00Z');
const NOW = new Date('2026-10-11T09:30:00Z');

const person = (id: string, first: string, extra: any = {}) => ({ id, userId: `u-${id}`, email: `${first.toLowerCase()}@x.test`, managingOnly: false, nameGiven: null, invitedAt: INVITED, createdAt: INVITED, lastNudgedAt: null, user: { firstName: first, lastName: null }, checkIns: [{ status: 'NOT_STARTED' }], ...extra });

function world(over: { participants?: any[]; told?: boolean; outcome?: 'sent' | 'held' | 'suppressed'; ground?: any; stopped?: string[]; stoppedInSettings?: string[] } = {}) {
  const told = new Set<string>(over.told ? ['engagement.once.waiting-on-the-people:g1'] : []);
  const sent: any[] = [];
  const asked: any[] = [];
  const reminded = new Date('2026-10-11T07:00:00Z');
  const participants = over.participants ?? [
    person('lead', 'Baraka', { userId: 'u-lead', checkIns: [{ status: 'NOT_STARTED' }] }),
    person('k', 'Kito', { lastNudgedAt: reminded }), person('l', 'Lerato', { lastNudgedAt: reminded }), person('t', 'Tobi', { lastNudgedAt: reminded }), person('p', 'Peter', { lastNudgedAt: reminded }),
  ];
  const prisma: any = {
    platformSetting: {
      findUnique: jest.fn(async ({ where }: any) => (where.key === RELEASE_MOMENT_KEY ? { value: { at: RELEASE.toISOString() } } : told.has(where.key) ? { key: where.key } : null)),
      create: jest.fn(async ({ data }: any) => { told.add(data.key); return data; }),
    },
    emailAddressPreference: { findUnique: jest.fn(async ({ where }: any) => ((over.stopped ?? []).includes(where.email) ? { unsubscribedAt: new Date() } : null)) },
    user: { findUnique: jest.fn(async ({ where }: any) => ((over.stoppedInSettings ?? []).includes(where.email) ? { emailNotifications: false } : { emailNotifications: true })) },
    /* Somebody waiting for an admin's yes: Xola's place here is held, with a request (group C fourth review; the one reader of waiting). */
    organizationMembership: { findMany: jest.fn(async ({ where }: any) => (where?.heldForASeat === true && (where?.userId?.in ?? []).includes('u-xola') ? [{ userId: 'u-xola' }] : [])) },
    membershipRequest: { findMany: jest.fn(async () => [{ userId: 'u-xola', status: 'PENDING', decidedByUserId: null, decidedAt: null }]) },
    ground: { findMany: jest.fn(async (a: any) => { asked.push(a.where); return [{ id: 'g1', label: 'Distributor review', initiatorId: 'u-lead', organizationId: 'org-1', chaseAfterDays: [3, 7, 14], initiator: { email: 'baraka@x.test', firstName: 'Baraka', deletedAt: null, isActive: true }, participants, ...over.ground }]; }) },
  };
  const email = { sendWaitingOnThePeople: jest.fn(async (to: string, mail: { subject: string; html: string }) => { sent.push({ to, ...anEmailAsRead(mail) }); return over.outcome ?? 'sent'; }) };
  return { run: (now = NOW) => sendWhatGroundworkIsDoing({ prisma, email, frontendUrl: 'https://app.test/' }, now), sent, asked, told };
}

describe('what Baraka reads on the first reminder day', () => {
  it('who was invited and when, who has been reminded, when the next reminders go, and that he need not chase', async () => {
    const w = world();
    expect(await w.run()).toEqual({ tried: 1 });
    expect(w.sent).toHaveLength(1);
    expect(w.sent[0].to).toBe('baraka@x.test');
    expect(w.sent[0].subject).toBe('Nobody you invited has started yet: Distributor review');
    expect(w.sent[0].lines).toEqual([
      'Nobody you invited has started yet', '0 of 4 started',
      /* Changed 4 November 2026 (release batch 1): the direct words are the only words: who has had a reminder and when the next goes, and nothing about what Groundwork is doing for him. */
      /* Changed 6 December 2026 (Msingi round 8, group E): plain full sentences, each day with its weekday. */
      /* Changed 30 December 2026 (every email looks right): the people are counted, and named on the check-in the button opens. */
      'You invited them on Thursday 8 October. I’ve reminded them. The next reminders go on Thursday 15 October and Thursday 22 October.',
      'A note from you helps: “I’d like to know what you think about Distributor review. It takes about ten minutes.”',
      'See who has started',
    ]);
    expect(w.sent[0].links).toEqual([{ words: 'See who has started', url: 'https://app.test/grounds/g1' }]);
    const read = [w.sent[0].subject, ...w.sent[0].lines].join(' ');
    expect(read).not.toMatch(/yours now|your job|you should chase|→|ahead|behind/i);
  });

  it('says it once, and tries again another day if it was refused', async () => {
    const w = world();
    await w.run();
    expect(await w.run()).toEqual({ tried: 0 });
    const refused = world({ outcome: 'suppressed' });
    expect(await refused.run()).toEqual({ tried: 0 });
    expect(refused.told.size).toBe(0);
    await refused.run();
    expect(refused.sent).toHaveLength(2);
  });

  it('one person invited, and nobody reminded yet', () => {
    const w = theWaitingWords('Baraka', { label: 'Distributor review', invited: ['Kito'], invitedOn: INVITED, reminded: [], remindingAgainOn: [] });
    expect(w.subject).toBe('Kito has not started "Distributor review" yet');
    /* Changed 6 December 2026 (Msingi round 8, group E): one person is named, never "nobody" or "they", and "They have had the
       invitation." is gone, since the first sentence already says she was invited. */
    expect(w.lines[0]).toMatch(/^Hello Baraka\. Kito was invited to "Distributor review" on [A-Z][a-z]+day \d+ [A-Z][a-z]+ and has not started yet\.$/);
    expect(w.lines[1]).toBe('You could write to Kito yourself, "I would value your view on Distributor review. It takes about ten minutes."');
    expect(w.lines).toHaveLength(2);
    /* And the email names her too, never "nobody" or "them". */
    const mail = anEmailAsRead(theWaitingByEmail({ label: 'Distributor review', invited: ['Kito'], invitedOn: INVITED, reminded: [], remindingAgainOn: [] }, 'https://app.test/grounds/g1'));
    expect(mail.subject).toBe('Kito hasn’t started yet: Distributor review');
    expect(mail.lines.slice(0, 2)).toEqual(['Kito hasn’t started yet', 'You invited Kito on Thursday 8 October.']);
    expect(mail.words).not.toMatch(/reminde|Nobody|them/);
  });
});

describe('a person who has stopped the emails Groundwork decides to send', () => {
  it('is not promised a reminder: with nobody left to remind there is nothing to say', async () => {
    expect(await world({ stopped: ['kito@x.test', 'lerato@x.test', 'tobi@x.test', 'peter@x.test'] }).run()).toEqual({ tried: 0 });
  });
  it('with some left, the message is the same and says nothing about who has stopped', async () => {
    const w = world({ stopped: ['kito@x.test'] });
    expect(await w.run()).toEqual({ tried: 1 });
    const read = [w.sent[0].subject, ...w.sent[0].lines].join(' ');
    expect(read).toContain('0 of 4 started');
    expect(read).not.toMatch(/stopped|opted|unsubscribe|turned off|cannot be reached/i);
  });
  it('the Settings switch counts as stopping them too', async () => {
    expect(await world({ stoppedInSettings: ['kito@x.test', 'lerato@x.test', 'tobi@x.test', 'peter@x.test'] }).run()).toEqual({ tried: 0 });
  });
});

describe('when it is not sent', () => {
  it('before the first reminder day, and after the last, when the end-of-reminders message takes over', async () => {
    expect(await world().run(new Date('2026-10-10T09:30:00Z'))).toEqual({ tried: 0 });
    expect(await world().run(new Date('2026-10-23T09:30:00Z'))).toEqual({ tried: 0 });
    expect(await world().run(new Date('2026-10-22T09:30:00Z'))).toEqual({ tried: 1 });
  });
  it('once anybody has started: that is the partial picture, said by another message', async () => {
    const started = [person('lead', 'Baraka', { userId: 'u-lead' }), person('k', 'Kito', { checkIns: [{ status: 'IN_PROGRESS' }] }), person('l', 'Lerato')];
    expect(await world({ participants: started }).run()).toEqual({ tried: 0 });
  });
  it('a lead alone in her own check-in, or with people not yet let in or with no address', async () => {
    expect(await world({ participants: [person('lead', 'Baraka', { userId: 'u-lead' })] }).run()).toEqual({ tried: 0 });
    expect(await world({ participants: [person('lead', 'Baraka', { userId: 'u-lead' }), person('x', 'Xola', { userId: 'u-xola' }), person('y', 'Yan', { email: 'open-1@unclaimed.invalid' })] }).run()).toEqual({ tried: 0 });
  });
  it('only check-ins made at or after the release, still going, with the reminders and her notice on', async () => {
    const w = world();
    await w.run();
    expect(w.asked[0].createdAt).toEqual({ gte: RELEASE });
    expect(w.asked[0].chasingStopped).toBe(false);
    expect(w.asked[0].tellTheLead).toBe(true);
    expect(w.asked[0].status.notIn).toEqual(expect.arrayContaining(['STALLED', 'PAUSED']));
  });
});

describe('where it sits in the rules every message follows', () => {
  it('is a routine message we decide to send, so the opt-out, the day\'s one and quiet hours apply', () => {
    expect(ROUTINE_EMAILS.has(WAITING_SENDER)).toBe(true);
    expect(WHAT_EACH_MAIL_IS[WAITING_SENDER]).toBe('we decided to send it');
  });
  it('does not carry the paragraph about who can see what people say, which is not about it', () => {
    expect(shouldSayWhatGroundworkIs(WAITING_SENDER)).toBe(false);
  });
  /* Changed (Msingi round 7, R7-a): the hours are now where each organisation is, read from the one table of the morning's jobs, not
     fixed Lagos crons. The order is what these tests always protected. */
  const job = (method: string) => THE_MORNING_JOBS.find((j) => j.method === method)!;
  const minute = (at: string) => { const [h, m] = at.split(':').map(Number); return h * 60 + m; };
  it('is scheduled on weekdays at half past eight where the organisation is, before the morning\'s reminders, so that a lead\'s own reminder does not take her one message of the day', () => {
    expect(job('sendWhatGroundworkIsDoingInner')).toMatchObject({ at: '08:30', days: [1, 2, 3, 4, 5] });
    expect(minute(job('sendWhatGroundworkIsDoingInner').at)).toBeLessThan(minute(job('sendWhatsAppRemindersInner').at));
  });
  it('and so are the lead\'s other insights, each before the reminders', () => {
    expect(job('sendTheTestCheckInMessagesInner')).toMatchObject({ at: '08:10', days: [2] });
    expect(job('sendTheReportFollowUpsInner')).toMatchObject({ at: '08:15', days: [1, 2, 3, 4, 5] });
    expect(job('sendWhoHasGoneQuietInner')).toMatchObject({ at: '08:45', days: [3] });
    for (const m of ['sendTheTestCheckInMessagesInner', 'sendTheReportFollowUpsInner', 'sendWhoHasGoneQuietInner', 'sendWhatGroundworkIsDoingInner']) {
      expect(minute(job(m).at)).toBeLessThan(minute(job('sendWhatsAppRemindersInner').at));
      expect(THE_MORNING_JOBS.indexOf(job(m))).toBeLessThan(THE_MORNING_JOBS.indexOf(job('sendWhatsAppRemindersInner')));
    }
  });
});
