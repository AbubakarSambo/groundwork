import { aWorldForMail } from './a-world-for-mail-to-the-assistant';
import { AForwardFromATeamMemberService } from './a-forward-from-a-team-member.service';
import { OPEN_THIS_LINK } from './somebody-new-writes.service';
import { whoAnUpdateGoesTo } from '../assistant/what-somebody-in-no-check-in-sends';
import { whoThisIs, isSomebodyHere } from '../people/who-this-is';

/**
 * ONE ROAD FOR THE EMAIL THAT STARTED HER (channels month, run 12, R12-8).
 *
 * Neha Varma (test), a consultant nobody knew, had been offered on Monday 11 January 2027 to start by email. On Tuesday 26 January she replied
 * "Yes please. Client 3, the hotel group, moved their deadline to 5 March, and I promised client 1 a revised budget by Friday." Her
 * workspace was made, and the same email then went on through the mail door, which did not know her unconfirmed sign-in, so it took her for
 * somebody nobody added. She read three emails: the admins' notice about an outside email (about herself), "You are not in a check-in that is
 * running, so I have passed this to Neha.", and the link. Now she reads one email from her own assistant, its answer to what she said, with
 * the link in it.
 */
const ORG = { id: 'org-varma', name: "Neha's workspace", slug: 'neha-s-workspace' };
const NEHAS_YES = 'Hi,\n\nI never answered you. Yes please. Client 3, the hotel group, moved their deadline to 5 March, and I promised client 1 a revised budget by Friday.\n\nNeha';
const EVERYTHING = `[Monday 11 January] Subject: Getting started\n\nI juggle four client projects and I lose track of what I promised each of them.\n\n${NEHAS_YES}`;
const HER_ASSISTANT = 'I have kept both for your first check-in: the hotel group\'s deadline is now 5 March, and you promised client 1 a revised budget by Friday. Which days should I check in with you?';
const THE_LINK = 'http://localhost:5350/verify-email?token=abc123';

function nehasWorld() {
  const w = aWorldForMail({ org: ORG, users: [], checkIns: [], model: () => ({ forTheLead: 'Neha wants to get started tracking four client projects.', somethingAtStake: false, writersFirstName: 'Neha', aColleague: true, forTheWriter: '' }) });
  w.prisma.organization.findUnique = async ({ where }: any) => (where.slug === ORG.slug || where.id === ORG.id ? ORG : null);
  const sent: { to: string; subject: string; text: string }[] = [];
  const email: any = { sendTheAssistantsReply: async (to: string, subject: string, text: string) => { sent.push({ to, subject, text }); return 'sent'; } };
  const asked: { userId: string; message: string }[] = [];
  const ask: any = { ask: async (asker: any, input: any) => { asked.push({ userId: asker.userId, message: input.message }); return { lane: 'ask', blocks: [{ type: 'text', body: HER_ASSISTANT }] }; } };
  /* The first conversation said yes: her workspace is made, with her as its only admin and her address not yet confirmed. */
  const somebodyNew: any = {
    onEmail: async () => {
      w.users.push({ id: 'u-neha', organizationId: ORG.id, email: 'neha@varma-consulting.test', firstName: 'Neha', lastName: '', role: 'ADMIN', deletedAt: null, isEmailVerified: false });
      return { organizationId: ORG.id, userId: 'u-neha', everythingTheySaid: EVERYTHING, theLink: THE_LINK };
    },
  };
  const client: any = { attachment: async () => null, body: async () => null };
  const anthropic: any = { extract: async () => null };
  const service = new AForwardFromATeamMemberService(w.prisma, email, {} as any, {} as any, w.whatsapp, client, {} as any, anthropic, undefined, undefined, undefined, undefined, ask, somebodyNew);
  const mail = async () => {
    await service.handle({ type: 'email.received', data: { email_id: 'em-neha-1', from: 'Neha <neha@varma-consulting.test>', to: ['assistant@myground.work'], subject: 'Re: Getting started', text: NEHAS_YES, created_at: '2027-01-26T07:00:00Z' } });
    for (let i = 0; i < 20; i++) await new Promise((r) => setImmediate(r));
  };
  return { w, sent, asked, mail };
}

describe('Neha says yes by email', () => {
  it('reads one email: her own assistant\'s answer to all she said, with the link to confirm her address', async () => {
    const { sent, asked, mail } = nehasWorld();
    await mail();
    console.log(`WHAT NEHA READS\n${sent.map((s) => `Subject: ${s.subject}\n${s.text}`).join('\n----\n')}`);
    expect(sent).toHaveLength(1);
    expect(sent[0]).toEqual({
      to: 'neha@varma-consulting.test',
      subject: 'Re: Getting started',
      text: `Hello Neha,\n\n${HER_ASSISTANT}\n\n${OPEN_THIS_LINK(THE_LINK)}`,
    });
    expect(sent[0].text).toBe(`Hello Neha,\n\n${HER_ASSISTANT}\n\nPlease open this link to confirm that this address is yours. Until then I can set everything up here, but I will not send invitations to anybody.\n${THE_LINK}`);
    /* Her assistant read everything she said, her first email with its day included, as her (the sign-up says who she is). */
    expect(asked).toEqual([{ userId: 'u-neha', message: EVERYTHING }]);
  });

  it('is never sent the notice about an outside email, nor told it was passed to herself', async () => {
    const { sent, mail } = nehasWorld();
    await mail();
    const all = sent.map((s) => s.text).join('\n');
    expect(all).not.toContain('Nobody has added that address');
    expect(all).not.toContain('passed this to');
    expect(all).not.toContain('You are not in a check-in that is running');
  });
});

describe('nobody is passed their own message, whichever way they are known', () => {
  const ADMIN = { id: 'u-neha', organizationId: ORG.id, email: 'neha@varma-consulting.test', firstName: 'Neha', lastName: 'Varma', role: 'ADMIN', deletedAt: null };
  const prisma: any = {
    person: { findFirst: async () => null },
    user: { findMany: async () => [ADMIN] },
  };
  it('an email from the only admin\'s own address, not on the list, goes to nobody', async () => {
    expect(await whoAnUpdateGoesTo(prisma, ORG.id, null, 'Neha@Varma-Consulting.test')).toEqual([]);
  });
  it('an email from somebody else still goes to the admin', async () => {
    expect(await whoAnUpdateGoesTo(prisma, ORG.id, null, 'someone@supplier.test')).toEqual([{ first: 'Neha', name: 'Neha Varma', email: ADMIN.email }]);
  });
});

describe('the organisation she started knows her before she opens her link', () => {
  const user = { id: 'u-neha', organizationId: ORG.id, email: 'neha@varma-consulting.test', firstName: 'Neha', lastName: '', isEmailVerified: false, deletedAt: null };
  const prismaWith = (started: boolean): any => ({
    person: { findMany: async () => [], findFirst: async () => null },
    user: { findMany: async () => [user], findFirst: async () => null },
    groundParticipant: { findFirst: async () => null, findMany: async () => [] },
    firstConversation: { findFirst: async ({ where }: any) => (started && where.channel === 'email' && where.address === user.email && where.startedOrganizationId === ORG.id ? { id: 'fc-1' } : null) },
  });
  it('her own sign-in counts where she started it by writing from that address', async () => {
    const who = await whoThisIs(prismaWith(true), ORG.id, { email: 'Neha@varma-consulting.test' });
    expect(isSomebodyHere(who)).toBe(true);
    expect(who.userId).toBe('u-neha');
  });
  it('an unconfirmed sign-in nobody started from that address still does not', async () => {
    expect(isSomebodyHere(await whoThisIs(prismaWith(false), ORG.id, { email: user.email }))).toBe(false);
  });
});
