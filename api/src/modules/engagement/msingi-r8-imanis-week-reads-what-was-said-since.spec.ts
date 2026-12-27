import { sendTheParticipantsWeeks } from './the-participants-week';
import { ENGAGEMENT_MOMENT_KEY } from './the-engagement-release-moment';

/**
 * MSINGI ROUND 8, U-D, IN THE EMAIL IMANI READS (mail 53, Friday 20 November). It said "Two things you said you would do are still open"
 * about "Kisumu report next week, I am waiting for the count file from Lerato" (11 November) and "Run it after each depot count, Nakuru
 * first" (4 November). She had reported the Nakuru run at 0.8 percent on 11 November and sent the Kisumu report on 18 November. The line
 * that says where each promise stands is kept on the promise (`saidSinceEntryId`), and the lead's board says it (3953070a4). Her week now
 * reads the same line, through the real sweep.
 */
const NOW = new Date('2026-11-20T11:00:00Z');
const STOCK = 'Ledgerline stock system move';
const board = {
  saidYoudDo: [
    { id: 'c-run', text: 'Run it after each depot count, Nakuru first', checkIn: STOCK, state: 'open', saidAt: '2026-11-04T08:00:00Z' },
    { id: 'c-kisumu', text: 'Kisumu report next week, I am waiting for the count file from Lerato', checkIn: STOCK, state: 'open', saidAt: '2026-11-11T08:00:00Z' },
  ],
  askedOfYou: { items: [] },
};
const LINES = [
  { id: 'e-nakuru', participantId: 'p-imani', text: 'Nakuru first-week variance came in at 0.8 percent, I ran it after the count.', createdAt: new Date('2026-11-11T08:30:00Z'), standing: null, participant: { nameGiven: null, user: { firstName: 'Imani', lastName: 'Hassan' } } },
  { id: 'e-kisumu', participantId: 'p-imani', text: 'Kisumu variance sheet attached; only 212 of 486 dry goods lines have a count.', createdAt: new Date('2026-11-18T09:00:00Z'), standing: null, participant: { nameGiven: null, user: { firstName: 'Imani', lastName: 'Hassan' } } },
];

function world(saidSince: Record<string, string | null>) {
  const sent: any[] = [];
  const prisma: any = {
    platformSetting: { findUnique: async ({ where }: any) => (where.key === ENGAGEMENT_MOMENT_KEY ? { value: { at: '2026-10-01T00:00:00Z' } } : null) },
    groundParticipant: { findMany: async () => [{ id: 'p-imani', userId: 'u-imani', groundId: 'g-stock', ground: { label: STOCK, runsUntilEnded: true }, checkIns: [] }] },
    user: { findUnique: async () => ({ email: 'imani@msingi.test', firstName: 'Imani', role: 'MEMBER', organizationId: 'org-msingi', isActive: true, deletedAt: null, awaitingOrgApproval: false }) },
    organization: { findUnique: async () => ({ timezone: 'Africa/Nairobi' }) },
    groundDependency: { findMany: async () => [] },
    groundCommitment: {
      findMany: jest.fn(async ({ where }: any) => (where?.id?.in
        ? where.id.in.filter((id: string) => saidSince[id]).map((id: string) => ({ id, saidSinceEntryId: saidSince[id], ground: { peersVisibleToEachOther: true } }))
        : [])),
    },
    recordEntry: { findMany: async ({ where }: any) => (where?.id?.in ? LINES.filter((l) => where.id.in.includes(l.id)) : []) },
  };
  const email = { sendYourWeek: jest.fn(async (to: string, subject: string, lines: string[]) => { sent.push({ to, subject, lines }); }) };
  return { run: () => sendTheParticipantsWeeks({ prisma, board: { forReader: async () => board }, email, frontendUrl: 'https://app.test/' }, NOW), sent };
}

describe("Imani's week reads what was said since of each promise (U-D)", () => {
  it('both promises have her later line: neither is "still open" with nothing said, and she reads her own words with the day', async () => {
    const w = world({ 'c-run': 'e-nakuru', 'c-kisumu': 'e-kisumu' });
    await w.run();
    const [mail] = w.sent;
    console.log(`WHAT IMANI READS\n${mail.subject}\n${mail.lines.join('\n')}`);
    expect(mail.subject).toBe('Here is what was said since about two things you said you would do');
    expect(mail.lines).toEqual([
      'Hello Imani. Here is your week.',
      'Here is what was said since about two things you said you would do.',
      `On Wednesday 11 November, in "${STOCK}", you said "Kisumu report next week, I am waiting for the count file from Lerato". On Wednesday 18 November, you said "Kisumu variance sheet attached; only 212 of 486 dry goods lines have a count".`,
      `On Wednesday 4 November, in "${STOCK}", you said "Run it after each depot count, Nakuru first". On Wednesday 11 November, you said "Nakuru first-week variance came in at 0.8 percent, I ran it after the count".`,
    ]);
    expect(mail.lines.join(' ')).not.toContain('still open');
  });

  it('a promise nobody spoke of since is still said to be open, beside the one that was', async () => {
    const w = world({ 'c-run': 'e-nakuru', 'c-kisumu': null });
    await w.run();
    const [mail] = w.sent;
    expect(mail.subject).toBe('One thing you said you would do is still open');
    expect(mail.lines.slice(1, 3)).toEqual(['One thing you said you would do is still open.', `On Wednesday 11 November, in "${STOCK}", you said "Kisumu report next week, I am waiting for the count file from Lerato".`]);
    expect(mail.lines[3]).toBe('Here is what was said since about one thing you said you would do.');
  });
});
