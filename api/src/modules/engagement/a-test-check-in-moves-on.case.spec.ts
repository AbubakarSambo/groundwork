import { anEmailAsRead } from './an-email-as-it-is-read-for-specs';
import { sendTheTestCheckInMessages, theTestWords, isATestCheckIn } from './a-test-check-in-moves-on';
import { ENGAGEMENT_MOMENT_KEY as RELEASE_MOMENT_KEY } from './the-engagement-release-moment';
import { whatThisMailIs } from '../email/nothing-goes-out-that-was-turned-off';

/**
 * A TEST CHECK-IN MOVES TOWARD ONE SMALL REAL ONE (decision 109 item 8), AS WAIRIMU READS IT.
 *
 * Wairimu made "Sales team, Q4" and took part alone; a week later she is sent one email that starts from what she tried. Nobody is written to
 * about a check-in somebody else has answered, one made before the release, one that is not yet a week old, or one she has already been sent for.
 */
const NOW = new Date('2026-10-20T09:00:00Z');
const day = (n: number) => new Date(NOW.getTime() - n * 86_400_000);
const RELEASE = new Date('2026-10-01T00:00:00Z');

function world(grounds: any[], tookPart: Record<string, { userId: string }[]>, alreadySent = false, addedOthers = 0) {
  const sent: any[] = [];
  const prisma: any = {
    platformSetting: { findUnique: async () => ({ value: { at: RELEASE.toISOString() } }), create: async () => ({}) },
    ground: { findMany: async () => grounds },
    checkIn: { findMany: async ({ where }: any) => (tookPart[where.groundId] ?? []).map((p, i) => ({ participantId: `p${i}`, participant: { userId: p.userId, managingOnly: false, user: {} } })) },
    groundParticipant: { count: jest.fn(async () => addedOthers) },
    user: { findUnique: async () => ({ email: 'wairimu@baridi.test', deletedAt: null }) },
    notification: { findFirst: async () => (alreadySent ? { id: 'n1' } : null) },
  };
  const email = { sendTestCheckInMovesOn: jest.fn(async (to: string, mail: { subject: string; html: string }) => { const { subject, lines, links } = anEmailAsRead(mail); sent.push({ to, subject, lines, links }); }) };
  return { run: () => sendTheTestCheckInMessages({ prisma, email, frontendUrl: 'https://app.test/' }, NOW), sent };
}
const g = (over: any = {}) => ({ id: 'g1', label: 'Sales team, Q4', scenario: 'REALIGN_TEAM', startedFrom: null, createdAt: day(8), initiatorId: 'u-w', ...over });
const alone = { g1: [{ userId: 'u-w' }] };

describe('what Wairimu reads a week after trying it alone', () => {
  it('for a sales check-in: her own words and one small real step', async () => {
    const w = world([g()], alone);
    expect(await w.run()).toEqual({ tried: 1 });
    expect(w.sent).toEqual([{
      to: 'wairimu@baridi.test',
      subject: 'Try it with your real sales team',
      lines: [
        'Now try it with your sales team',
        'You tried Sales team, Q4 on your own. Pick one live sales target and add 3 to 5 people working on it. I’ll ask each of them privately, and show you where they agree and where they don’t.',
        'Start',
      ],
      links: [{ words: 'Start', url: 'https://app.test/start' }],
    }]);
    expect(JSON.stringify(w.sent)).not.toMatch(/organisation|roll|rollout|feature/i);
  });

  it('for a project, a new hire, and anything else, the same shape in its own kind', () => {
    const read = (g: { label: string; scenario: string }) => anEmailAsRead(theTestWords(g, 'https://app.test/start')).lines.slice(0, 2);
    expect(read({ label: 'Kenya launch', scenario: 'NEW_PROJECT' })).toEqual(['Now try it with a live project', expect.stringContaining('Pick one live project and add 3 to 5 people working on it.')]);
    expect(read({ label: 'Femi, first 30 days', scenario: 'NEW_HIRE' })).toEqual(['Now try it with a new hire', expect.stringContaining('Pick one person who has just joined, and add the few people who work with them.')]);
    expect(read({ label: 'Our priorities', scenario: 'REALIGN_TEAM' })).toEqual(['Now try it with your team', expect.stringContaining('Pick one real situation and add 3 to 5 people.')]);
  });

  it('the anchor trial is a test after three days, not a week', async () => {
    expect(await world([g({ startedFrom: 'anchor', createdAt: day(4) })], alone).run()).toEqual({ tried: 1 });
    expect(await world([g({ createdAt: day(4) })], alone).run()).toEqual({ tried: 0 });
  });
});

describe('who is not written to', () => {
  it('a check-in somebody was added to, who never answered, is a real one waiting and not a test', async () => {
    expect(await world([g()], alone, false, 1).run()).toEqual({ tried: 0 });
  });
  it('a check-in somebody else took part in is real, not a test', async () => {
    expect(await world([g()], { g1: [{ userId: 'u-w' }, { userId: 'u-omar' }] }).run()).toEqual({ tried: 0 });
  });
  it('a check-in nobody has taken part in is not a test either (that is a lead who has not started)', async () => {
    expect(await world([g()], { g1: [] }).run()).toEqual({ tried: 0 });
  });
  it('a lead who has already been sent it is not sent it again', async () => {
    expect(await world([g()], alone, true).run()).toEqual({ tried: 0 });
  });
  it('one email for a lead who has two test check-ins', async () => {
    const w = world([g(), g({ id: 'g2', label: 'Other' })], { g1: [{ userId: 'u-w' }], g2: [{ userId: 'u-w' }] });
    expect(await w.run()).toEqual({ tried: 1 });
  });
  it('the query leaves out check-ins made before the release', async () => {
    const find = jest.fn(async () => []);
    const prisma: any = { platformSetting: { findUnique: async () => ({ value: { at: RELEASE.toISOString() } }) }, ground: { findMany: find } };
    await sendTheTestCheckInMessages({ prisma, email: { sendTestCheckInMovesOn: jest.fn() }, frontendUrl: '' }, NOW);
    expect((find.mock.calls[0] as any)[0].where.createdAt.gte).toEqual(RELEASE);
  });
  it('and the pure rule agrees: too young is not a test', () => {
    expect(isATestCheckIn({ createdAt: day(6) }, [{ participantId: 'p', userId: 'u-w' }], 'u-w', NOW)).toBe(false);
  });
});

describe('it is a mail we decided to send', () => {
  it('so the stop link stops it', () => {
    expect(whatThisMailIs('sendTestCheckInMovesOn')).toBe('we decided to send it');
  });
});
