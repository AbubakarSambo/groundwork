/* Changed 22 November 2026 (release test): "handoffs" in what a lead reads is work jargon, so the mails say "people are still waiting on two things" and the like; the expectations below follow the new words. */
/* Changed 30 December 2026 (every email looks right): the letter is an email made of the shared parts, so its words are read off the email itself. */
import { theLinesOf } from './a-mail-as-it-is-read-for-specs';
import { GroundsCron, THE_MORNING_JOBS } from '../grounds/grounds.cron';
import { EmailService } from './email.service';
import { sendTheLeadsWeeklyLetters, theLeadsLetter, theWeekInSentences, theWeekOf, type AWeekInOneCheckIn } from './the-leads-weekly-letter';
import { whatThisMailIs, whetherToSend } from './nothing-goes-out-that-was-turned-off';

/**
 * THE LEAD'S WEEKLY LETTER (anchor piece 29), read as Wairimu reads it on Friday afternoon, and as
 * nobody else is sent it. Email is stubbed everywhere: nothing here can send.
 *
 * Wairimu leads "Help the team understand", started from the anchor link. Ten people can answer. Eight
 * checked in this week. Four of them said what they will do next, two things people said they would do
 * were done, three handoffs are waiting, and Omar and Juma did not check in.
 */
const NOW = new Date('2026-10-09T14:00:00Z');
const person = (id: string, userId: string | null, first: string, extra: any = {}) => ({ id, userId, managingOnly: false, nameGiven: null, user: { firstName: first, lastName: null }, ...extra });

function aFriday(opts: { second?: boolean } = {}) {
  const touched = new Set<string>();
  const people = [
    person('p-w', 'u-wairimu', 'Wairimu'), person('p1', 'u1', 'Kennedy'), person('p2', 'u2', 'Femi'), person('p3', 'u3', 'Bisi'),
    person('p4', 'u4', 'Lucy'), person('p5', 'u5', 'Amina'), person('p6', 'u6', 'Tunde'), person('p7', 'u7', 'Ngozi'),
    person('p8', 'u8', 'Omar'), person('p9', 'u9', 'Juma'),
    person('p10', 'u10', 'Grace', { managingOnly: true }), person('p11', 'u11', 'Late'),
  ];
  const watch = (name: string, o: any) => Object.fromEntries(Object.entries(o).map(([k, f]: any) => [k, (...a: any[]) => { touched.add(name); return f(...a); }]));
  const grounds = [
    { id: 'g-anchor', label: 'Help the team understand', initiatorId: 'u-wairimu', organizationId: 'org-1' },
    ...(opts.second ? [{ id: 'g-pair', label: 'Product and Sales', initiatorId: 'u-wairimu', organizationId: 'org-1' }] : []),
  ];
  const prisma: any = {
    ground: watch('ground', { findMany: async ({ where }: any) => { prisma.lastWhere = where; return grounds; } }),
    user: watch('user', { findUnique: async ({ where }: any) => (where.id === 'u-wairimu' ? { email: 'wairimu@baridi.test', deletedAt: null } : null) }),
    groundParticipant: watch('groundParticipant', { findMany: async () => people }),
    checkIn: watch('checkIn', { findMany: async () => ['p-w', 'p1', 'p2', 'p3', 'p4', 'p5', 'p6', 'p7', 'p10', 'p11'].map((participantId) => ({ participantId })) }),
    /* Changed in the one-source plan, step 4, part 6: the letter reads the promises and the waits from the check-in's account, so the
       stand-in holds the rows (six said this week, two settled as done this week, three waits open) where it held only their counts. */
    groundCommitment: watch('groundCommitment', { findMany: async () => [
      ...['p1', 'p2', 'p3', 'p3', 'p4', 'p10'].map((participantId, i) => ({ id: `c${i}`, participantId, text: 'Next.', status: 'UNKNOWN', createdAt: new Date('2026-10-07T09:00:00Z'), settledAt: null })),
      ...['p5', 'p6'].map((participantId, i) => ({ id: `d${i}`, participantId, text: 'Done.', status: 'DONE', createdAt: new Date('2026-09-20T09:00:00Z'), settledAt: new Date('2026-10-08T09:00:00Z') })),
    ] }),
    groundDependency: watch('groundDependency', { findMany: async () => [1, 2, 3].map((n) => ({ id: `w${n}`, groundId: 'g-anchor', fromParticipantId: 'p1', onParticipantId: null, onLabel: 'the supplier', status: 'WAITING', what: `part ${n}`, createdAt: new Date('2026-10-06T09:00:00Z') })) }),
    /* Updated 15 December 2026 (group C fourth review): Late waits by his place here, held, with a request for an admin's yes, as the one
       reader of waiting reads it; the old flag on his sign-in is no longer read by anybody. */
    organizationMembership: { findMany: async ({ where }: any) => (where?.heldForASeat === true && (where?.userId?.in ?? []).includes('u11') ? [{ userId: 'u11' }] : []) },
    membershipRequest: { findMany: async () => [{ userId: 'u11', status: 'PENDING', decidedByUserId: null, decidedAt: null }] },
  };
  const sent: any[] = [];
  const email = { sendTheLeadsWeeklyLetter: jest.fn(async (to: string, mail: { subject: string; html: string }, context?: any) => { sent.push({ to, subject: mail.subject, lines: theLinesOf(mail), organisation: context?.organizationId }); }) };
  return { prisma, email, sent, touched };
}

describe('the lead\'s weekly letter, as the lead reads it', () => {
  it('says what the week shows, in the scenario\'s words, and nothing else', async () => {
    const w = aFriday();
    const out = await sendTheLeadsWeeklyLetters({ prisma: w.prisma, email: w.email, frontendUrl: 'https://app.test/' }, NOW);
    expect(out).toEqual({ tried: 1 });
    expect(w.sent).toEqual([{
      to: 'wairimu@baridi.test',
      organisation: 'org-1',
      subject: 'Your team’s week: 8 of 10 checked in, 3 things still waiting',
      lines: [
        'Your team’s week',
        '8 of 10 checked in',
        /* Changed in the group 15 review (R12): the body keeps who did not check in, by name, and drops the counts the report's findings say in full. */
        'Omar and Juma did not check in this week.',
        'See the week (https://app.test/grounds/g-anchor/board)',
      ],
    }]);
  });

  it('is built from check-ins started from the anchor that are still going, and never reads what anybody said', async () => {
    const w = aFriday();
    await sendTheLeadsWeeklyLetters({ prisma: w.prisma, email: w.email, frontendUrl: 'https://app.test' }, NOW);
    /* Changed by decision 114: a check-in with the anchor's scenario is the anchor's too, so it asks for either (the-anchor-is-recognised-by-its-scenario.spec.ts). */
    expect(w.prisma.lastWhere.OR).toEqual([{ startedFrom: 'anchor' }, { scenario: 'HELP_TEAM_UNDERSTAND' }]);
    /* Only counts: no turn, message, question to Ask Groundwork or report is read. */
    expect([...w.touched].sort()).toEqual(['checkIn', 'ground', 'groundCommitment', 'groundDependency', 'groundParticipant', 'user']);
  });

  it('with two check-ins, each is counted on its own under its name, and the link opens the list', async () => {
    const w = aFriday({ second: true });
    await sendTheLeadsWeeklyLetters({ prisma: w.prisma, email: w.email, frontendUrl: 'https://app.test' }, NOW);
    const letter = w.sent[0];
    expect(letter.lines.filter((l: string) => /^(Help the team understand|Product and Sales|\d+ of \d+ checked in)$/.test(l))).toEqual(['Help the team understand', '8 of 10 checked in', 'Product and Sales', '8 of 10 checked in']);
    expect(letter.lines[letter.lines.length - 1]).toBe('See the week (https://app.test/grounds)');
    expect(w.sent).toHaveLength(1);
  });

  it('goes only to the lead: a person on the check-in or an admin is not sent it', async () => {
    const w = aFriday();
    await sendTheLeadsWeeklyLetters({ prisma: w.prisma, email: w.email, frontendUrl: '' }, NOW);
    expect(w.sent.map((s) => s.to)).toEqual(['wairimu@baridi.test']);
  });

  it('is a mail we decided to send, so the stop link stops it', () => {
    expect(whatThisMailIs('sendTheLeadsWeeklyLetter')).toBe('we decided to send it');
    expect(whetherToSend('we decided to send it', { unsubscribedAt: new Date() }, 'sendTheLeadsWeeklyLetter').send).toBe(false);
  });
});

describe('the words, in other weeks', () => {
  const week = (o: Partial<AWeekInOneCheckIn> = {}): AWeekInOneCheckIn => ({ groundId: 'g', label: 'Team', ofHowMany: 5, checkedIn: 0, notYet: [], saidWhatNext: 0, done: 0, waiting: 0, ...o });
  it('a quiet week says so and does not say the team is moving', () => {
    expect(theLinesOf(theLeadsLetter([week({ notYet: ['you', 'Omar'] })])!.mail('https://x.test'))).toEqual(['Your team’s week', 'Nobody has checked in this week.', 'See the week (https://x.test)']);
  });
  /*
   * Changed in the group 15 review (R12): this pinned only the counts ("all three people checked in", "One person said what they will do
   * next", "One thing people said they would do was done"), which are gone from the body. With everyone in, nothing is said about who
   * checked in; the count of who checked in is the number at the top of the email.
   */
  it('everyone in says no count at all', () => {
    expect(theWeekInSentences(week({ ofHowMany: 3, checkedIn: 3, saidWhatNext: 1, done: 1, waiting: 1 }))).toEqual([]);
  });
  it('names up to three who did not check in, then counts the rest, and the lead is "you", in one sentence', () => {
    expect(theWeekInSentences(week({ checkedIn: 1, notYet: ['you', 'Omar', 'Juma'] }))).toEqual(['You, Omar and Juma did not check in this week.']);
    expect(theWeekInSentences(week({ checkedIn: 1, notYet: ['Omar', 'Juma', 'Femi', 'Bisi'] }))).toEqual(['Omar, Juma and two others did not check in this week.']);
  });
  it('a check-in nobody can answer yet has no letter', () => {
    expect(theLeadsLetter([week({ ofHowMany: 0 })])).toBeNull();
  });
});

describe('the mail itself, with the sender stubbed', () => {
  it('is escaped, carries the link and goes through the one door every mail goes through', async () => {
    const posted: any[] = [];
    const svc: any = Object.create(EmailService.prototype);
    svc.sendEmail = jest.fn(async (o: any, c: any, sender: string) => { posted.push({ ...o, context: c, sender }); });
    const mail = theLeadsLetter([
      { groundId: 'g1', label: 'Sales & <Product>', ofHowMany: 2, checkedIn: 0, notYet: [], saidWhatNext: 0, done: 0, waiting: 0 },
      { groundId: 'g2', label: 'Other', ofHowMany: 2, checkedIn: 0, notYet: [], saidWhatNext: 0, done: 0, waiting: 0 },
    ])!.mail('https://app.test/grounds');
    await svc.sendTheLeadsWeeklyLetter('wairimu@baridi.test', mail, { kind: 'OTHER', organizationId: 'org-1' });
    expect(posted).toEqual([{ to: 'wairimu@baridi.test', ...mail, context: { kind: 'OTHER', organizationId: 'org-1' }, sender: 'sendTheLeadsWeeklyLetter' }]);
    expect(posted[0].html).toContain('Sales &amp; &lt;Product&gt;');
    expect(posted[0].html).not.toContain('<Product>');
    expect(posted[0].html).toContain('href="https://app.test/grounds"');
  });
});

describe('the job, behind the switch', () => {
  const cron = (on: boolean) => {
    const c: any = Object.create(GroundsCron.prototype);
    c.prisma = { platformSetting: { findUnique: async () => (on ? { value: { on: true } } : { value: { on: false } }) }, ground: { findMany: jest.fn(async () => []) } };
    c.email = { sendTheLeadsWeeklyLetter: jest.fn() };
    c.config = { get: () => 'https://app.test' };
    c.logger = { log: jest.fn(), warn: jest.fn() };
    return c;
  };
  /* Changed on 8 October (engagement spec section 24, decision 117): the anchor is off at release and its check-ins follow through the ordinary flow, so with
     the switch off the job no longer looks at nothing. It looks at every check-in that is NOT the anchor's, and the anchor's only while the switch is on. */
  it('with the switch off it looks only at check-ins that are not the anchor\'s', async () => {
    const c = cron(false);
    expect(await c.sendTheLeadsWeeklyLettersInner(NOW)).toEqual({ tried: 0 });
    expect(c.prisma.ground.findMany).toHaveBeenCalled();
    const where = c.prisma.ground.findMany.mock.calls[0][0].where;
    expect(JSON.stringify(where)).toContain('"not":"HELP_TEAM_UNDERSTAND"');
    expect(JSON.stringify(where)).not.toContain('"scenario":"HELP_TEAM_UNDERSTAND"');
  });
  it('with the switch on it looks at every check-in, the anchor\'s included', async () => {
    const c = cron(true);
    expect(await c.sendTheLeadsWeeklyLettersInner(NOW)).toEqual({ tried: 0 });
    expect(c.prisma.ground.findMany).toHaveBeenCalled();
    expect(JSON.stringify(c.prisma.ground.findMany.mock.calls[0][0].where)).not.toContain('HELP_TEAM_UNDERSTAND');
  });
  /* Changed (Msingi round 7, R7-a): three in the afternoon where the organisation is, not in Lagos. */
  it('is scheduled for Friday at three in the afternoon where the organisation is', () => {
    expect(THE_MORNING_JOBS.find((j) => j.method === 'sendTheLeadsWeeklyLettersInner')).toMatchObject({ at: '15:00', days: [5] });
  });
});

/*
 * KEVIN'S CLAIM IN WAIRIMU'S LETTER (decision 137; change 4). Her letters said for three weeks that the work "is waiting on Fatuma Bello", on
 * Kevin's word alone. The claim stays, as Kevin's account with the note beside it, and the subject never names Fatuma as the one it waits on.
 */
describe('a wait on a colleague only the speaker claims, in the letter', () => {
  function withWaits(waits: any[], promises: any[] = []) {
    const w = aFriday();
    w.prisma.groundDependency = { findMany: async () => waits };
    const before = w.prisma.groundCommitment;
    w.prisma.groundCommitment = { ...before, findMany: async (q: any) => (q?.where?.participantId?.in ? promises : before.findMany(q)) };
    return w;
  }
  const kevinOnFatuma = { id: 'd1', groundId: 'g-anchor', fromParticipantId: 'p1', onParticipantId: 'p2', status: 'WAITING', what: 'the final prices', triedSaid: null, createdAt: new Date('2026-10-06T09:00:00Z') };

  it('is Kennedy\'s account, and the subject does not name Femi', async () => {
    const w = withWaits([kevinOnFatuma]);
    await sendTheLeadsWeeklyLetters({ prisma: w.prisma, email: w.email, frontendUrl: 'https://app.test/' }, NOW);
    expect(w.sent[0].subject).toBe('Your team’s week: 8 of 10 checked in, 1 thing still waiting');
    expect(w.sent[0].lines).toContain('Kennedy says the work is waiting on Femi for the final prices.');
  });

  it('once Femi has promised it, the handoff is counted on Femi, as before', async () => {
    const w = withWaits([kevinOnFatuma], [{ groundId: 'g-anchor', participantId: 'p2', text: 'I will send the final prices on Monday.' }]);
    await sendTheLeadsWeeklyLetters({ prisma: w.prisma, email: w.email, frontendUrl: 'https://app.test/' }, NOW);
    expect(w.sent[0].subject).toBe('Your team’s week: 8 of 10 checked in, 1 thing still waiting');
    expect(w.sent[0].lines.join(' ')).not.toMatch(/Not backed|Kennedy says/);
    expect((await theWeekOf(w.prisma, { id: 'g-anchor', label: 'Help the team understand', initiatorId: 'u-wairimu' }, NOW)).waitingOn).toEqual([{ name: 'Femi', count: 1 }]);
  });
});
