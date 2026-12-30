import { anEmailAsRead } from './an-email-as-it-is-read-for-specs';
import { sendHeresWhatIsNew } from './heres-what-is-new';
import { theWaitingWords } from './waiting-on-the-people-you-invited';
import { theQuietByEmail } from './who-has-gone-quiet';
import { theFollowUpWords } from './the-report-follow-up';
import { theirWeekInWords } from './the-participants-week';
import { theSharedPictureSubject } from './the-leads-subjects-carry-the-facts';
import { theFirstInsight } from './the-first-insight';
import { whatThePersonReads, whatTheLeadReads } from '../grounds/missed-check-ins';
import { aDealSaid, aFeeNoteSaid } from './what-they-reported';

/**
 * THE OTHER EMAILS A LEAD AND A TEAM MEMBER GET, DIRECT BEHIND THE DIRECT MORNING'S SWITCH (Hafsah, 20 October 2026, part 4).
 *
 * Grace runs "Sales team, Q4" at Drop Access (test); Kevin, Joseph, Peter and Mercy are on it. Wanjiru runs "Litigation team daily" at
 * Muchemi & Co (test); David is on it. Each email's words, for the person who reads them. Since release batch 1 (4 November 2026) these
 * are the only words: the switch is gone.
 */
const MON = new Date('2026-10-12T05:00:00Z');
const TUE = new Date('2026-10-13T05:00:00Z');

describe('nobody has started yet (to Grace)', () => {
  const w = { label: 'Sales team, Q4', invited: ['Kevin', 'Joseph', 'Peter', 'Mercy'], invitedOn: MON, reminded: ['Kevin'], remindingAgainOn: [TUE] };
  it('on: who, who has had a reminder, and when the next goes', () => {
    const said = theWaitingWords('Grace', w);
    expect(said.subject).toBe('None of the people you invited has started "Sales team, Q4" yet');
    expect(said.lines).toEqual([
      /* Changed 6 December 2026 (Msingi round 8, group E): full days with their weekday and plain sentences, never "12 Oct 2026". */
      'Hello Grace. Kevin, Joseph, Peter and Mercy were invited to "Sales team, Q4" on Monday 12 October, and none of them has started yet.',
      'Groundwork has already sent Kevin a reminder.',
      'The next reminder goes on Tuesday 13 October.',
      'You could write to them yourself, "I would value your view on Sales team, Q4. It takes about ten minutes."',
    ]);
  });
});

describe('who has gone quiet (to Wanjiru)', () => {
  const quiet = (name: string, lastAnswered: Date | null) => ({ participantId: `p-${name}`, userId: `u-${name}`, name, lastAnswered, missedSince: 1 });
  const c: any = { groundId: 'g1', label: 'Litigation team daily', ofHowMany: 4, neverAnswered: 1, stoppedAfterAnswering: ['Brian', 'David'], closedAllBy: null, people: [quiet('Brian', MON), quiet('David', MON), quiet('Achieng', null)] };
  it('on: it is not', () => {
    const across = [c, { ...c, groundId: 'g2', label: 'Fee notes' }];
    for (const cs of [[c], across]) {
      const said = anEmailAsRead(theQuietByEmail(cs, 'https://app.test'));
      expect(said.words).not.toMatch(/pattern across the team|Groundwork has not changed/);
      expect(said.words).toContain('The quickest way to find out why is to ask one of them.');
    }
  });
});

describe('missed check-ins', () => {
  it('David, on: how many, whether Wanjiru is told, and how long it takes', () => {
    expect(whatThePersonReads({ inARow: 2, stage: 1 as any }, { leadName: 'Wanjiru', somebodyWaitsOnThem: true })).toBe("You've missed your last two check-ins. Somebody on the team is waiting on you. If you miss the next one as well, Wanjiru will be told. It takes about ten minutes.");
  });
  it('Wanjiru', () => {
    const stand: any = { ofTheLastFour: 3, lastFour: 4, reason: null };
    expect(whatTheLeadReads('David', stand, 'Litigation team daily')).toBe('David has missed 3 of the last 4 check-ins on "Litigation team daily". Speak to David this week.');
  });
});

describe('the report follow-up (to Grace)', () => {
  const c: any = { done: 1, cleared: 0, waiting: 2, open: 0, difference: "the standard for what counts as a 'sold' unit is not being applied consistently", scenario: 'OKR_ALIGNMENT', daysSinceTheReport: 8 };
  /* Changed 22 November 2026 (release test 21 November, bug 38, commit 1415e2429): the report's sentence is said whole after "The report found this.", never put after "that". */
  it('on: "The report found"', () => {
    expect(anEmailAsRead(theFollowUpWords('Sales team, Q4', c, 'https://app.test/b')).lines.slice(1, 5)).toEqual(['This is about Sales team, Q4.', 'The report found', "The standard for what counts as a 'sold' unit is not being applied consistently.", 'Nobody has checked in since, so I can’t say if that has changed.']);
  });
});

describe("Joseph's week", () => {
  const w: any = { kept: null, open: ['Get it to him', 'Get that price to Juja Hardware'], openSaid: [], waitingOn: [], waitingOnYou: [], saidToWaitOnYou: [] };
  it('on: the greeting, and the week', () => {
    expect(anEmailAsRead(theirWeekInWords('Joseph', w, 'https://app.test/you')!).lines.slice(0, 4)).toEqual(['Your week, Joseph', 'Still open', 'Get that price to Juja Hardware.', 'Get it to him.']);
  });
});

describe('the report-ready subject a team member reads, and the finding the lead reads first', () => {
  it('the subject says "the report"', () => {
    expect(theSharedPictureSubject('Sales team, Q4', { ofHowMany: 5, answered: 5, notYet: [] }, null)).toBe('Your report is ready: Sales team, Q4');
    expect(theSharedPictureSubject('Sales team, Q4', null, null)).toBe('Your report is ready: Sales team, Q4');
  });
  it('the lead: the finding with the names the report gives, and what to do, and no count of things settled', () => {
    const report = { whereThingsStand: { settled: ['a', 'b', 'c', 'd'], differences: ['Kevin Omondi said that the Kilele Hotel order is paid, while Joseph Kariuki said that no sale has a payment yet'], openWithReasons: [] }, theConversationWorthHaving: 'Agree on what shows a sale is paid.' };
    const on = theFirstInsight(report, 'Sales team, Q4', { isTheLead: true })!.lines;
    expect(on).toEqual([
      'Kevin Omondi said that the Kilele Hotel order is paid, while Joseph Kariuki said that no sale has a payment yet.',
      'Agree on what shows a sale is paid.',
      'What I would do is bring the people involved together on that one question.',
    ]);
  });
});

describe('what somebody reported, as the lead reads it', () => {
  it('a deal and a fee note, in full sentences', () => {
    expect(aDealSaid({ name: 'Kilele Hotel', stage: 'Won', fields: { Units: '40', Value: 'KES 200,000' } }, 'Kevin')).toBe('Kilele Hotel bought 40 units, and the value Kevin gave is KES 200,000.');
    expect(aDealSaid({ name: 'Kamau Electricals', stage: 'Lost', fields: { 'Next step': 'none' } }, 'Kevin')).toBe('Kamau Electricals said no.');
    expect(aFeeNoteSaid({ name: 'FN-006', stage: 'Paid', fields: { Number: 'FN-006', Client: 'Baraka Hardware', Amount: 'KES 120,000', 'Next step': 'follow up with Mr. Baraka today' } })).toBe('Fee note FN-006 for Baraka Hardware, for KES 120,000, is paid. The next step is "follow up with Mr. Baraka today".');
  });
});

describe('"here is what is new" (to Wanjiru)', () => {
  function world(on: boolean) {
    const sent: any[] = [];
    const prisma: any = {
      platformSetting: { findUnique: async () => ({ value: { at: '2026-10-01T00:00:00Z' } }) },
      organization: { findUnique: async () => ({ directMorningOn: on }) },
      ground: { findMany: async () => [{ id: 'g1', label: 'Litigation team daily', initiatorId: 'u-w', runsUntilEnded: true }] },
      checkIn: { findMany: async () => [{ status: 'COMPLETED', sessionNumber: 3, participant: { userId: 'u-d', managingOnly: false, nameGiven: null, user: { firstName: 'David' } } }, { status: 'NOT_STARTED', sessionNumber: 3, participant: { userId: 'u-b', managingOnly: false, nameGiven: null, user: { firstName: 'Brian' } } }] },
      user: { findUnique: async () => ({ email: 'wanjiru@muchemi.test', firstName: 'Wanjiru', deletedAt: null, isActive: true, organizationId: 'org-m' }) },
      notification: { findFirst: async () => null },
    };
    const email = { sendHeresWhatIsNew: jest.fn(async (...a: any[]) => { sent.push(a); }) };
    return { run: () => sendHeresWhatIsNew({ prisma, email, frontendUrl: 'https://app.test' }, new Date('2026-10-02T08:00:00Z')), sent };
  }
  /* Changed 4 November 2026 (release batch 1): the direct morning's switch is gone, and this one-time mail still goes, as it does today. Hafsah to decide. */
  it('sent, as it is today', async () => {
    const w = world(false);
    await w.run();
    expect(w.sent).toHaveLength(1);
  });
});
