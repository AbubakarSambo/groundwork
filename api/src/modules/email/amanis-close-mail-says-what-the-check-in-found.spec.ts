import { RoundDigestService } from './round-digest.service';

/* The count is the one count every page reads; here it is the event's, three of the four asked. */
jest.mock('../reports/how-many-have-answered', () => ({ howManyHaveAnswered: async () => null }));
import { digestBody } from './nothing-lands-at-3am';

/**
 * AMANI'S CLOSE MAIL SAYS WHAT THE CHECK-IN FOUND (channels month, run 11, R11-7).
 *
 * When the Monday check-in closed, Amani's mail read "Check-in 1 of ... has closed. 3 of 4 people checked in. Read it on the check-in's board at
 * http://...". The findings were only on the web. Somebody in it, who does not run it, reads the report as they open it themselves. The person
 * who runs it reads what it found in their morning, not twice (recording 15, F2.6).
 */
const FINDINGS = [
  'On 18 January, Halima Said said all December bills went out to 12,400 accounts, with no document sent.',
  'On 19 January, Faith Mwende said customer care closed 61 complaints last week, with 9 still open.',
];
const BASE = { groundLabel: 'Monday check-in', sessionNumber: 1, participantCount: 4, accountsGiven: 3, permalink: 'https://app.myground.work/grounds/g-monday' };

function theService(reportsServed: any) {
  const tables: any = {
    ground: { findUnique: async () => ({ organizationId: 'org-tumaini', initiatorId: 'u-amani', scenario: 'PULSE_CHECK', peersVisibleToEachOther: false, participants: [
      { id: 'gp-amani', userId: 'u-amani', partyType: 'INITIATOR', managingOnly: true, createdAt: new Date() },
      { id: 'gp-halima', userId: 'u-halima', partyType: 'PARTICIPANT', managingOnly: false, createdAt: new Date() },
    ] }) },
  };
  const prisma: any = new Proxy(tables, { get: (t, m: string) => t[m] ?? new Proxy({}, { get: (_x, k: string) => async () => (k === 'findMany' ? [] : k === 'count' ? 0 : null) }) });
  const asked: string[] = [];
  const moduleRef: any = { get: () => ({ get: async (groundId: string, userId: string) => { asked.push(`${groundId} as ${userId}`); return reportsServed; } }) };
  const svc: any = new RoundDigestService(prisma, {} as any, { get: () => undefined } as any, moduleRef);
  return { svc, asked };
}

/* At four in the morning, before his morning goes, whatever hour the test is run at. */
beforeEach(() => jest.useFakeTimers({ now: new Date('2027-01-20T01:00:00Z'), doNotFake: ['nextTick', 'setImmediate', 'setTimeout', 'setInterval', 'queueMicrotask'] }));
afterEach(() => jest.useRealTimers());

describe('the close mail to the person who runs the check-in carries what it found', () => {
  /*
   * Changed 26 December 2026 (recording 15, F2.6): this pinned the report's findings in the close mail of the person who runs the check-in.
   * Hajiya Fatima's Tuesday close message then said "Here is what the report found" about the same items, in the same second, as her
   * morning's numbered list. What it found is her morning's to tell: while nothing is untold yet, the lead's close message says the check-in
   * closed and who took part, and nothing it found. The report is still read for him, as the board's report says it.
   */
  it('Amani, who runs it, reads that it closed and who took part, and leaves what it found to his morning', async () => {
    const { svc, asked } = theService({ findings: FINDINGS.map((text) => ({ text })) });
    const facts = await svc.theDigestFor('g-monday', 'gp-amani', BASE);
    const mail = digestBody(facts);
    console.log(`WHAT AMANI READS\n${mail}`);
    expect(asked).toEqual(['g-monday as u-amani']);
    expect(mail).toBe([
      'Check-in 1 of Monday check-in has closed.',
      '3 of 4 people checked in.',
      'Read it on the check-in\'s board at https://app.myground.work/grounds/g-monday',
    ].join('\n'));
    for (const f of FINDINGS) expect(mail).not.toContain(f);
  });

  /*
   * Changed for R12-7 (channels month, run 12): this pinned that the report was not read for somebody who does not run the check-in, which
   * was the fault: Halima's close message pointed to the board for what it found. She now reads the report as she opens it herself.
   */
  it('Halima, who is in it and does not run it, reads the report as she opens it herself', async () => {
    const { svc, asked } = theService({ findings: [{ participantId: 'gp-halima', text: FINDINGS[0] }] });
    const mail = digestBody(await svc.theDigestFor('g-monday', 'gp-halima', BASE));
    expect(asked).toEqual(['g-monday as u-halima']);
    expect(mail).toContain(`Here is what the report found. ${FINDINGS[0]}`);
  });

  it('with no report yet, the lead\'s mail is the counts and the link, as before', async () => {
    const { svc } = theService(null);
    expect(digestBody(await svc.theDigestFor('g-monday', 'gp-amani', BASE))).toBe('Check-in 1 of Monday check-in has closed.\n3 of 4 people checked in.\nRead it on the check-in\'s board at https://app.myground.work/grounds/g-monday');
  });
});
