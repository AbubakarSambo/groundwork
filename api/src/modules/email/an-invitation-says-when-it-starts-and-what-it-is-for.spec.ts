import { EmailService } from './email.service';
import { theLinesOf } from './a-mail-as-it-is-read-for-specs';
import { whenItAsks } from '../participants/when-it-asks';

/**
 * AN INVITATION CARRIES THE START AND THE WORDS THE LEAD WAS SHOWN (20-day run day 02, D-187, D-213, D-207). Patrick was told his people
 * would read "Each Tuesday you share progress on the Q1 field plan ..." starting on Tuesday 19 January; Grace read "About ten minutes every
 * Tuesday, from 8am, until 31 March" and none of those words.
 */
describe('Grace’s invitation to D2R Field plan, as she reads it', () => {
  const schedule = whenItAsks({ cadence: 'WEEKLY', cadenceAnchorDay: 2, label: null, starts: new Date('2027-01-19T05:00:00Z'), until: new Date('2027-03-31T12:00:00Z'), timeZone: 'Africa/Nairobi' });
  const forWhat = 'Each Tuesday you share progress on the Q1 field plan. Nobody travels without a signed advance form.';
  /* Changed 30 December 2026: read from the invitation that is really sent, by its real sender. */
  const theInvitation = async (ground: Record<string, unknown> | null) => {
    const prisma: any = new Proxy({ ground: { findUnique: async () => ground } } as any, { get: (t, k: string) => t[k] ?? new Proxy({}, { get: (_x, m: string) => async () => (m === 'findMany' ? [] : null) }) });
    const email: any = new EmailService({ get: () => undefined } as any, {} as any, prisma);
    const sent: any[] = [];
    email.sendEmail = async (m: any) => { sent.push(m); };
    await email.sendParticipantInvite('grace@x.test', 'Patrick', 'D2R Field plan', 'tok', undefined, ground ? { kind: 'PARTICIPANT_INVITE', groundId: 'g' } : undefined);
    return theLinesOf(sent[0]).join('\n');
  };

  it('says when it starts, and its end', () => {
    expect(schedule).toMatch(/^It asks every Tuesday, from 8am, starting on Tuesday 19 January( 2027)?, until 31 March( 2027)?, and takes about ten minutes\.$/);
  });

  it('carries the words Patrick was told she would read, and when it asks', async () => {
    const text = await theInvitation({ organizationId: 'o', label: 'D2R Field plan', scenario: 'ACCOUNTABILITY_LOOP', toldToParticipants: forWhat, brief: 'b', cadence: 'WEEKLY', cadenceAnchorDay: 2, endsAt: new Date('2027-03-31T12:00:00Z'), createdAt: new Date('2026-12-28T05:00:00Z'), organization: { name: 'Kito Foods' }, participants: [] });
    console.log(`WHAT GRACE READS\n${text}`);
    expect(text).toContain(forWhat);
    expect(text).toMatch(/It asks about D2R Field plan every Tuesday, from 8am/);
    expect(text).toContain('Photos and documents are fine.');
  });

  it('with nothing known of the check-in, it says how long it takes', async () => {
    const text = await theInvitation(null);
    expect(text).not.toContain('starting on');
    expect(text).toContain('It’s a short check-in, about ten minutes.');
  });
});
