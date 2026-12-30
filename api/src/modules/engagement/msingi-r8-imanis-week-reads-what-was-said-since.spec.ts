import { anEmailAsRead } from './an-email-as-it-is-read-for-specs';
import { sendTheParticipantsWeeks } from './the-participants-week';
import { ENGAGEMENT_MOMENT_KEY } from './the-engagement-release-moment';
import { matches } from '../board/the-persons-record-bed';
import { aCommitmentSaid } from '../reports/what-the-record-shows-over-time';

/**
 * MSINGI ROUND 8, U-D, IN THE EMAIL IMANI READS (mail 53, Friday 20 November). It said "Two things you said you would do are still open"
 * about "Kisumu report next week, I am waiting for the count file from Lerato" (11 November) and "Run it after each depot count, Nakuru
 * first" (4 November). She had reported the Nakuru run at 0.8 percent on 11 November and sent the Kisumu report on 18 November. The line
 * that says where each promise stands is kept on the promise (`saidSinceEntryId`), and the lead's board says it (3953070a4). Her week now
 * reads the same line, through the real sweep.
 */
const NOW = new Date('2026-11-20T11:00:00Z');
const STOCK = 'Ledgerline stock system move';
/* Changed 26 December (D-02-R26-04): her promises are the words she typed, so they carry theirWords; only those are quoted as "you said". */
const board = {
  saidYoudDo: [
    { id: 'c-run', text: 'Run it after each depot count, Nakuru first', checkIn: STOCK, state: 'open', theirWords: 'Run it after each depot count, Nakuru first', saidAt: '2026-11-04T08:00:00Z' },
    { id: 'c-kisumu', text: 'Kisumu report next week, I am waiting for the count file from Lerato', checkIn: STOCK, state: 'open', theirWords: 'Kisumu report next week, I am waiting for the count file from Lerato', saidAt: '2026-11-11T08:00:00Z' },
  ],
  askedOfYou: { items: [] },
};
/* Changed 26 December (D-02-R26-04): her lines are the words she typed, so they are stamped so; a line said since is quoted only then.
   e-news is a line in the record's voice, written from what she told Ask, so it is not. */
const LINES = [
  { id: 'e-news', participantId: 'p-imani', text: 'Imani says she sent the Kisumu report to Baraka on Wednesday 18 November.', createdAt: new Date('2026-11-18T09:00:00Z'), standing: null, saidWordForWord: false, participant: { nameGiven: null, user: { firstName: 'Imani', lastName: 'Achieng' } } },
  { id: 'e-nakuru', participantId: 'p-imani', text: 'Nakuru first-week variance came in at 0.8 percent, I ran it after the count.', createdAt: new Date('2026-11-11T08:30:00Z'), standing: null, saidWordForWord: true, participant: { nameGiven: null, user: { firstName: 'Imani', lastName: 'Hassan' } } },
  { id: 'e-kisumu', participantId: 'p-imani', text: 'Kisumu variance sheet attached; only 212 of 486 dry goods lines have a count.', createdAt: new Date('2026-11-18T09:00:00Z'), standing: null, saidWordForWord: true, participant: { nameGiven: null, user: { firstName: 'Imani', lastName: 'Hassan' } } },
  /* The lead's line about Lerato, which the model kept on Imani's Kisumu promise because it names the count file: Lerato's and the lead's alone. */
  { id: 'e-lerato', participantId: 'p-lead', aboutParticipantId: 'p-lerato', type: 'PROGRESS', text: 'Lerato still has not sent the Kisumu count file, and I am giving her a written warning.', createdAt: new Date('2026-11-19T09:00:00Z'), standing: null, participant: { nameGiven: null, user: { firstName: 'Neema', lastName: 'Mwangi' } } },
];

function world(saidSince: Record<string, string | null>) {
  const sent: any[] = [];
  const prisma: any = {
    platformSetting: { findUnique: async ({ where }: any) => (where.key === ENGAGEMENT_MOMENT_KEY ? { value: { at: '2026-10-01T00:00:00Z' } } : null) },
    groundParticipant: { findMany: async () => [{ id: 'p-imani', userId: 'u-imani', groundId: 'g-stock', ground: { label: STOCK, runsUntilEnded: true }, checkIns: [] }] },
    user: { findUnique: async () => ({ email: 'imani@msingi.test', firstName: 'Imani', role: 'MEMBER', organizationId: 'org-msingi', isActive: true, deletedAt: null }) },
    organization: { findUnique: async () => ({ timezone: 'Africa/Nairobi' }) },
    groundDependency: { findMany: async () => [] },
    groundCommitment: {
      findMany: jest.fn(async ({ where }: any) => (where?.id?.in
        ? where.id.in.filter((id: string) => saidSince[id]).map((id: string) => ({ id, participantId: 'p-imani', saidSinceEntryId: saidSince[id], ground: { peersVisibleToEachOther: true, whoSeesTargets: null } }))
        : [])),
    },
    recordEntry: { findMany: async ({ where }: any) => (where?.OR ? LINES.filter((l) => matches(l, where)) : []) },
  };
  const email = { sendYourWeek: jest.fn(async (to: string, mail: { subject: string; html: string }) => { sent.push({ to, ...anEmailAsRead(mail) }); }) };
  return { run: () => sendTheParticipantsWeeks({ prisma, board: { forReader: async () => board }, email, frontendUrl: 'https://app.test/' }, NOW), sent };
}

describe("Imani's week reads what was said since of each promise (U-D)", () => {
  it('both promises have her later line: neither is "still open" with nothing said, and she reads her own words with the day', async () => {
    const w = world({ 'c-run': 'e-nakuru', 'c-kisumu': 'e-kisumu' });
    await w.run();
    const [mail] = w.sent;
    console.log(`WHAT IMANI READS\n${mail.subject}\n${mail.lines.join('\n')}`);
    const kisumu = mail.lines.indexOf('“Kisumu report next week, I am waiting for the count file from Lerato.”');
    expect(mail.lines.slice(kisumu, kisumu + 4)).toEqual([
      '“Kisumu report next week, I am waiting for the count file from Lerato.”',
      `You said this on Wednesday 11 November, in ${STOCK}. On Wednesday 18 November, you said “Kisumu variance sheet attached; only 212 of 486 dry goods lines have a count”.`,
      '“Run it after each depot count, Nakuru first.”',
      `You said this on Wednesday 4 November, in ${STOCK}. On Wednesday 11 November, you said “Nakuru first-week variance came in at 0.8 percent, I ran it after the count”.`,
    ]);
    expect(`${mail.subject} ${mail.words}`).not.toMatch(/still open/i);
  });

  it('a line about a colleague kept on her promise is never in her email: the promise is still open (one-source audit, R1)', async () => {
    const w = world({ 'c-run': 'e-nakuru', 'c-kisumu': 'e-lerato' });
    await w.run();
    const [mail] = w.sent;
    console.log(`WHAT IMANI READS, WITH THE LEAD'S LINE ABOUT LERATO ON HER PROMISE\n${mail.subject}\n${mail.lines.join('\n')}`);
    expect(mail.lines.join(' ')).not.toMatch(/Lerato still has not|written warning|Neema/);
    expect(mail.lines.slice(1, 4)).toEqual(['Still open', '“Kisumu report next week, I am waiting for the count file from Lerato.”', `You said this on Wednesday 11 November, in ${STOCK}`]);
  });

  it('a promise nobody spoke of since is still said to be open, beside the one that was', async () => {
    const w = world({ 'c-run': 'e-nakuru', 'c-kisumu': null });
    await w.run();
    const [mail] = w.sent;
    expect(mail.lines.slice(1, 4)).toEqual(['Still open', '“Kisumu report next week, I am waiting for the count file from Lerato.”', `You said this on Wednesday 11 November, in ${STOCK}`]);
    expect(mail.lines).toContain(`You said this on Wednesday 4 November, in ${STOCK}. On Wednesday 11 November, you said “Nakuru first-week variance came in at 0.8 percent, I ran it after the count”.`);
    /* Only the one nobody has spoken of since is counted as still open. */
    expect(mail.subject).toBe('1 thing you said you would do is still open');
  });

  it('a line in the record\'s voice, not her words, is said plainly after who spoke, never inside quotation marks as hers (D-02-R26-04)', async () => {
    const w = world({ 'c-run': 'e-nakuru', 'c-kisumu': 'e-news' });
    await w.run();
    const [mail] = w.sent;
    console.log(`WHAT IMANI READS, WITH A LINE FROM ASK ON HER PROMISE\n${mail.lines.join('\n')}`);
    expect(mail.lines).toContain(`You said this on Wednesday 11 November, in ${STOCK}. On Wednesday 18 November, you said where it stands. Imani says she sent the Kisumu report to Baraka on Wednesday 18 November.`);
    expect(mail.words).not.toMatch(/[“"]Imani says/);
  });
});

describe('the board\'s Over time and work plan say a line said since the same way (D-02-R26-04)', () => {
  const promise = { who: 'Imani Achieng', what: 'Kisumu report next week', when: null, statedInSession: 1, restatedIn: [], status: 'UNKNOWN', theySaidIt: true, saidWordForWord: true };
  it('the record\'s sentence is said plainly, after who spoke', () => {
    const says = aCommitmentSaid({ ...promise, saidHappened: { who: 'Imani Achieng', day: '18 November', words: 'Imani says she sent the Kisumu report to Baraka on Wednesday 18 November.', saidWordForWord: false } }, 2);
    console.log(`WHAT BARAKA READS\n${says}`);
    expect(says).toContain('Imani Achieng said on 18 November where it stands. Imani says she sent the Kisumu report to Baraka on Wednesday 18 November.');
    expect(says).not.toMatch(/said on 18 November, "/);
  });
  it('words she typed are still quoted as hers', () => {
    const says = aCommitmentSaid({ ...promise, saidHappened: { who: 'Imani Achieng', day: '18 November', words: 'Kisumu variance sheet attached', saidWordForWord: true } }, 2);
    expect(says).toContain('Imani Achieng said on 18 November, "Kisumu variance sheet attached."');
  });
});
