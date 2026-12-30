import { anEmailAsRead } from './an-email-as-it-is-read-for-specs';
import { sendTheParticipantsWeeks, theirWeekInWords } from './the-participants-week';
import { ENGAGEMENT_MOMENT_KEY } from './the-engagement-release-moment';

/**
 * "YOUR WEEK" QUOTED LOOSE FRAGMENTS, ONE WAIT TWICE, AND "YOU KEPT THE ONE THING" WITHOUT WHICH (messages test, 19 October, finding 14
 * in Hafsah's list, 15 in the findings file).
 *
 * Thursday 15 October. Joseph read "Eight things you said you would do are still open, "I am working on a few leads", "Call her next week,
 * as she asked" and "I need to ask Grace if that price is okay", and five more." with no check-in or day for any of them. David read "You
 * are waiting for "the next steps for the Jamii Clinics employment claim" from the lawyers." and then the same line again without "from the
 * lawyers". Mercy read "You kept the one thing you said you would do in the last four weeks." and not which.
 */
describe('your week says each thing with where and when it was said', () => {
  it('Joseph reads the latest three, each with its check-in and day, and where the other five are', () => {
    const open = [
      ['I need to follow up with Wanjiru about the KES 12,000 discount she wants', 'Monday 12 October'],
      ['Chase Grace for the Juja Hardware pricing', 'Wednesday 14 October'],
      ['Call Wanjiru next week', 'Wednesday 14 October'],
      ['Take them to her on Thursday', 'Wednesday 14 October'],
      ['Deliver samples to Mercy', 'Wednesday 14 October'],
      ['I need to ask Grace if that price is okay', 'Wednesday 14 October'],
      ['Call her next week, as she asked', 'Wednesday 14 October'],
      ['I am working on a few leads', 'Wednesday 14 October'],
    ].map(([text, day]) => ({ text, checkIn: 'Sales team, Q4', day, ...(/^I\b/.test(text) ? { theirWords: text } : {}) }));
    /* Changed 26 December (D-02-R26-04): a promise's text is the promise as an action, not their words. It is quoted as "you said" only where their own words were typed word for word (theirWords); otherwise it is said plainly. */
    const m = anEmailAsRead(theirWeekInWords('Joseph', { kept: null, open: open.map((o) => o.text), openSaid: open, waitingOn: [], waitingOnYou: [] }, 'https://app.test/you')!);
    expect(m.subject).toBe('8 things you said you would do are still open');
    const where = 'You said this on Wednesday 14 October, in Sales team, Q4';
    expect(m.lines.slice(1, -2)).toEqual([
      'Still open',
      '“I am working on a few leads.”', where,
      'Call her next week, as she asked.', where,
      '“I need to ask Grace if that price is okay.”', where,
      '5 more are on your page.',
    ]);
  });

  it('David reads the thing he waits for once, with who from', () => {
    const m = anEmailAsRead(theirWeekInWords('David', {
      kept: null, open: [], waitingOnYou: [],
      waitingOn: [
        { what: 'the next steps for the Jamii Clinics employment claim', from: 'the lawyers' },
        { what: 'the next steps for the Jamii Clinics employment claim', from: null },
      ],
    }, 'https://app.test/you')!);
    expect(m.lines.filter((l) => l.startsWith('You’re waiting for'))).toEqual(['You’re waiting for the next steps for the Jamii Clinics employment claim from the lawyers.']);
  });

  it('Mercy reads which thing she kept', async () => {
    const now = new Date('2026-10-15T11:15:00Z');
    const sent: any[] = [];
    const prisma: any = {
      platformSetting: { findUnique: async ({ where }: any) => (where.key === ENGAGEMENT_MOMENT_KEY ? { value: { at: '2026-10-01T00:00:00Z' } } : null) },
      groundParticipant: { findMany: async () => [{ id: 'b6906770-b285-4677-9fe5-c4390c1db17d', userId: 'u-mercy', groundId: 'g', partyType: 'PARTICIPANT', ground: { label: 'Sales team, Q4', runsUntilEnded: true }, checkIns: [] }] },
      user: { findUnique: async () => ({ email: 'mercy@dropaccess.test', firstName: 'Mercy', role: 'MEMBER', organizationId: 'drop', isActive: true, deletedAt: null }) },
      groundDependency: { findMany: async () => [] },
      groundCommitment: { findMany: async () => [{ status: 'DONE', text: "I'll call Mrs. Njeri tomorrow, Tuesday, October 13th.", createdAt: new Date('2026-10-12T11:06:00Z'), settledAt: new Date('2026-10-14T06:33:00Z') }] },
      organization: { findUnique: async () => ({ timeZone: 'Africa/Nairobi' }) },
    };
    const board = { forReader: async () => ({
      keptLately: { kept: 1, of: 1 },
      saidYoudDo: [{ text: 'Call Rose tomorrow to follow up on the two units', checkIn: 'Sales team, Q4', state: 'open', saidAt: '2026-10-14T11:04:00.000Z' }],
      askedOfYou: { items: [] },
    }) };
    await sendTheParticipantsWeeks({ prisma, board, email: { sendYourWeek: async (to: string, mail: { subject: string; html: string }) => { sent.push({ to, ...anEmailAsRead(mail) }); } }, frontendUrl: 'http://localhost:5196' }, now);
    /* Said on Monday 12 October, read that week: "since Monday 12 October", not "in the last four weeks" (engine test, Mercy's week). */
    expect(sent[0].lines).toContain('Since Monday 12 October.');
    expect(sent[0].words).toContain('Call Mrs. Njeri tomorrow, Tuesday, October 13th');
    /* Changed 26 December (D-02-R26-04): a promise's text is the promise as an action, not their words. It is quoted as "you said" only where their own words were typed word for word (theirWords); otherwise it is said plainly. */
    const said = sent[0].lines.indexOf('Call Rose tomorrow to follow up on the two units.');
    expect(sent[0].lines[said + 1]).toBe('You said this on Wednesday 14 October, in Sales team, Q4');
  });
});
