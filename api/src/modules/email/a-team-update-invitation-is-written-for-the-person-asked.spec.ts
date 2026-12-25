import { EmailService } from './email.service';
import { whatSomeoneWhoDoesNotRunItReads } from '../grounds/what-someone-who-does-not-run-it-reads';

/**
 * A TEAM UPDATE'S INVITATION IS WRITTEN FOR THE PERSON ASKED (R7-e).
 *
 * Round 7, mail 6, as Fatuma read it: "Baraka asked you for a quick update. Fatuma Bello sending the depots' weekly spend every
 * Friday." The second line was the first line of the lead's brief: the card line setup writes for the lead to scan, about
 * Fatuma, not to her. The invitation now reads the one source for what somebody who does not run the check-in reads about it:
 * the sentences written for the people in it, as "you", when it was set up. Where the row handed in does not carry them, they are
 * read from the check-in itself. Never the lead's setup answers.
 */
const BRIEF = 'Fatuma Bello sending the depots\' weekly spend every Friday. When asked who is part of this, the answer was taken to mean this. Fatuma Bello, finance officer. When asked what this is aiming at, the answer was taken to mean this. Keep the month\'s spend and what is left of the budget in one place.';
const TOLD = 'Each Friday you send the weekly spend for the branches. This check-in is for keeping the month\'s spend and what is left of the budget in one place.';

const decoded = (html: string) => html.replace(/<[^>]+>/g, ' ').replace(/&#39;|&#x27;|&rsquo;/g, '\'').replace(/&amp;/g, '&').replace(/&quot;/g, '"').replace(/\s+/g, ' ');

function anEmailService(row: { toldToParticipants: string | null }) {
  const sent: string[] = [];
  const prisma = { ground: { findUnique: jest.fn(async () => ({ ...row, startedFrom: null })) } } as any;
  const email = new EmailService({ get: () => undefined } as any, {} as any, prisma);
  jest.spyOn(email as any, 'sendEmail').mockImplementation(async (msg: any) => { sent.push(decoded(msg.html)); return undefined; });
  return { email, sent };
}

const context = { kind: 'PARTICIPANT_INVITE' as any, participantId: 'p-fatuma', groundId: 'g1' };

describe('a team update\'s invitation, as the person asked reads it', () => {
  it('says what the check-in is to her, in the sentences written for her, never the lead\'s card line', async () => {
    const { email, sent } = anEmailService({ toldToParticipants: TOLD });
    await email.sendTheInviteThisGroundSends({ scenario: 'TEAM_UPDATES', brief: BRIEF, label: 'Weekly spend', toldToParticipants: TOLD }, 'fatuma@x.test', 'Baraka', 'tok', undefined, context);
    console.log(`WHAT FATUMA READS: ${sent[0]}`);
    expect(sent[0]).toContain('Baraka asked you for a quick update.');
    expect(sent[0]).toContain(TOLD);
    expect(sent[0]).not.toContain('Fatuma Bello sending');
    expect(sent[0]).not.toMatch(/When asked/);
  });

  it('reads those sentences from the check-in when the caller hands a row without them', async () => {
    const { email, sent } = anEmailService({ toldToParticipants: TOLD });
    await email.sendTheInviteThisGroundSends({ scenario: 'TEAM_UPDATES', brief: BRIEF, label: 'Weekly spend', toldToParticipants: null }, 'fatuma@x.test', 'Baraka', 'tok', undefined, context);
    expect(sent[0]).toContain(TOLD);
    expect(sent[0]).not.toContain('Fatuma Bello sending');
  });

  it('with nothing written for the team yet, never the lead\'s setup answers', async () => {
    const { email, sent } = anEmailService({ toldToParticipants: null });
    await email.sendTheInviteThisGroundSends({ scenario: 'TEAM_UPDATES', brief: BRIEF, label: 'Weekly spend' }, 'fatuma@x.test', 'Baraka', 'tok', undefined, context);
    expect(sent[0]).not.toMatch(/When asked|finance officer|taken to mean/);
  });

  it('and the check-in\'s own page reads the same words as the invitation', () => {
    expect(whatSomeoneWhoDoesNotRunItReads({ scenario: 'TEAM_UPDATES', brief: BRIEF, toldToParticipants: TOLD })).toBe(TOLD);
    expect(whatSomeoneWhoDoesNotRunItReads({ scenario: 'TEAM_UPDATES', brief: BRIEF, toldToParticipants: null })).not.toMatch(/When asked/);
  });
});
