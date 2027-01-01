import { askGroundwork, textOf } from './request-92-harness';

/**
 * LEAVING BY ASKING, WITH "ARE YOU SURE" (Hafsah, 11 December 2026). "Please close my account" and "I want to stop using Groundwork" were
 * answered "I cannot do that for you from here ... press Leave". Chat is king: asking does what the Leave button in Your settings does, with
 * that button's own action (users/leaving-groundwork.ts). Groundwork says what will happen and asks if they are sure; only a clear yes leaves,
 * and the record stays. Read here as the person who asked reads it.
 */

const CLOSE = 'Please close my account.';
const BOTH = 'Please close my account, or at least stop sending me the emails.';

function asSomebody(opts: { role?: 'ADMIN' | 'MEMBER'; otherAdmins?: number; othersHere?: number; alsoIn?: string; reads?: Record<string, any>; otherwise?: (prompt: string, content: string) => any } = {}) {
  const reads = opts.reads ?? { [CLOSE]: { kind: 'wants', guide: 'stop_using_groundwork' } };
  const engine = {
    respond: jest.fn(async () => { throw new Error('no composing here'); }),
    extract: jest.fn(async (prompt: string, h: any[]) => {
      if (!/You read one message/.test(prompt)) return opts.otherwise?.(prompt, String(h[0].content)) ?? null;
      return reads[String(h[0].content).split('\n')[0]] ?? { kind: 'other' };
    }),
  };
  const h = askGroundwork({ userId: 'u-1', role: opts.role ?? 'MEMBER', displayName: 'Amina Yusuf', engine });
  const user = { id: 'u-1', email: 'amina@baridi.test', role: opts.role ?? 'MEMBER', organizationId: 'org-a', isActive: true, emailNotifications: true };
  h.prisma.user.findUnique = jest.fn(async ({ where }: any) => (where.id === 'u-1' || where.email === user.email ? user : null));
  h.prisma.user.update = jest.fn(async ({ where, data }: any) => { if (where.id === 'u-1') Object.assign(user, data); return user; });
  /* The places people hold, as the database counts them: the other admins, everybody else here, and this person's other organisation. */
  const places = { here: true };
  h.prisma.organizationMembership.count = jest.fn(async ({ where }: any) => (where.role === 'ADMIN' ? opts.otherAdmins ?? 0 : opts.othersHere ?? 4));
  h.prisma.organizationMembership.findMany = jest.fn(async () => (opts.alsoIn ? [{ organizationId: 'org-b', role: 'MEMBER', heldForASeat: false, organization: { name: opts.alsoIn } }] : []));
  h.prisma.organizationMembership.deleteMany = jest.fn(async ({ where }: any) => { if (where.userId === 'u-1' && where.organizationId === 'org-a') places.here = false; return { count: 1 }; });
  h.prisma.groundParticipant.updateMany = jest.fn(async () => ({ count: 1 }));
  h.prisma.$transaction = jest.fn(async (work: any) => work(h.prisma));
  h.prisma.user.updateMany = jest.fn(async () => ({ count: 1 }));
  h.prisma.person.findMany = jest.fn(async () => [{ organizationId: 'org-a', externalId: 'u-1' }]);
  h.prisma.emailPreference = { updateMany: jest.fn(async () => ({ count: 1 })), findMany: jest.fn(async () => []) };
  const byAddress = new Map<string, any>();
  h.prisma.emailAddressPreference = {
    findUnique: jest.fn(async ({ where }: any) => byAddress.get(where.email) ?? null),
    upsert: jest.fn(async ({ where, create }: any) => { byAddress.set(where.email, { ...create }); return create; }),
    updateMany: jest.fn(async () => ({ count: 0 })),
  };
  /* What waits for an answer is kept, so the next message finds it, as the real table does. */
  const rows: any[] = h.created;
  const matches = (r: any, where: any) => Object.entries(where ?? {}).every(([k, v]) => (v === null || typeof v !== 'object' ? r[k] === v : Array.isArray((v as any).in) ? (v as any).in.includes(r[k]) : true));
  h.prisma.assistantProposal.findFirst = jest.fn(async ({ where }: any) => [...rows].reverse().find((r) => matches(r, where)) ?? null);
  h.prisma.assistantProposal.findMany = jest.fn(async ({ where }: any) => rows.filter((r) => matches(r, where)));
  h.prisma.assistantProposal.update = jest.fn(async ({ where, data }: any) => Object.assign(rows.find((r) => r.id === where.id) ?? {}, data));
  h.prisma.assistantProposal.updateMany = jest.fn(async ({ where, data }: any) => { const hit = rows.filter((r) => matches(r, where)); hit.forEach((r) => Object.assign(r, data)); return { count: hit.length }; });
  const says = async (m: string) => textOf(await h.service.respond('org-a', 'p1', m));
  return { ...h, says, user, rows, places };
}

const WHAT_LEAVING_MEANS = 'If you leave, you will lose access to Baridi straight away, and your sign-in will be turned off, because it is the only organisation you belong to. What you said in your check-ins stays on the record. Are you sure you want to leave Baridi?';

const THE_ONLY_ADMIN = [
  'You are the only admin of Baridi, so you cannot leave it yet.',
  "Once you leave, nobody there would be able to add people, change the organisation's settings or make somebody else an admin.",
  'Make somebody else an admin first, and then you can leave.',
  'If somebody should take over, tell me who, and I will make them an admin.',
].join(' ');

describe('leaving Groundwork by asking, as the person who asks reads it', () => {
  it('asking to close it says plainly what will happen and asks if they are sure, and nothing changes yet', async () => {
    const a = asSomebody();
    const said = await a.says(CLOSE);
    expect(said).toBe(WHAT_LEAVING_MEANS);
    expect(said).not.toMatch(/\baccount\b|cannot do that for you|Your settings/i);
    expect(a.user.isActive).toBe(true);
    expect(a.rows.find((r) => r.kind === 'leave_groundwork')?.state).toBe('PARKED');
  });

  it('a clear yes leaves, through the Leave button\'s own action, and says what happened', async () => {
    const a = asSomebody();
    await a.says(CLOSE);
    expect(await a.says('Yes')).toBe('You have left Baridi, so you can no longer sign in to it. What you said in your check-ins stays on the record.');
    expect(a.user.isActive).toBe(false);
    /* The way in goes, the record stays: the only write is the sign-in turned off, as the Leave button does. */
    expect(a.prisma.user.update).toHaveBeenCalledTimes(1);
    expect(a.prisma.user.update).toHaveBeenCalledWith({ where: { id: 'u-1' }, data: { isActive: false } });
  });

  it('a no keeps them, and says so', async () => {
    const a = asSomebody();
    await a.says(CLOSE);
    expect(await a.says('No')).toBe('All right. You are still in Baridi, and nothing has changed.');
    expect(a.user.isActive).toBe(true);
    expect(a.prisma.user.update).not.toHaveBeenCalled();
  });

  it('the yes button on the question leaves, as a typed yes does', async () => {
    const a = asSomebody();
    await a.says(CLOSE);
    const asked = a.rows.find((r) => r.kind === 'leave_groundwork');
    const reply = await a.service.answerAProposal('org-a', 'p1', asked.id, 'yes');
    expect(textOf(reply)).toBe('You have left Baridi, so you can no longer sign in to it. What you said in your check-ins stays on the record.');
    expect(a.user.isActive).toBe(false);
  });

  /* Changed 27 December 2026 (Hafsah): the only admin of an organisation others belong to cannot leave it, so she is not asked if she is sure. */
  it('the only admin is told why they cannot leave yet and what to do, and nothing waits for a yes', async () => {
    const a = asSomebody({ role: 'ADMIN', otherAdmins: 0 });
    expect(await a.says(CLOSE)).toBe(THE_ONLY_ADMIN);
    expect(a.user.isActive).toBe(true);
    expect(a.rows.find((r) => r.kind === 'leave_groundwork')).toBeUndefined();
  });

  it('somebody who belongs to two organisations leaves this one only, and keeps their sign-in and the other', async () => {
    const a = asSomebody({ alsoIn: 'Msingi Foods' });
    expect(await a.says(CLOSE)).toBe('If you leave, you will no longer be part of Baridi, and nothing more will be sent to you from it. You keep your sign-in and your place in Msingi Foods. What you said in your check-ins stays on the record. Are you sure you want to leave Baridi?');
    expect(a.places.here).toBe(true);
    expect(await a.says('Yes')).toBe('You have left Baridi. You still have your sign-in and your place in Msingi Foods. What you said in your check-ins stays on the record.');
    expect(a.places.here).toBe(false);
    expect(a.user.isActive).toBe(true);
    expect(a.user.organizationId).toBe('org-b');
    expect(a.prisma.groundParticipant.updateMany).toHaveBeenCalledWith(expect.objectContaining({ where: { userId: 'u-1', leftAt: null, ground: { organizationId: 'org-a' } } }));
  });

  it('an admin with another admin beside them is asked as anybody is', async () => {
    const a = asSomebody({ role: 'ADMIN', otherAdmins: 1 });
    expect(await a.says(CLOSE)).toBe(WHAT_LEAVING_MEANS);
  });

  /* Changed 11 December 2026 (channels month, run 6, R6-29): each ask in a message is answered on its own, so the stop comes first and the
     question whether they are sure follows it, with no bridging line from the one-off `also` it replaces. */
  it('asking to close it and to stop the emails stops the emails, then asks about leaving', async () => {
    const a = asSomebody({ reads: {
      [BOTH]: { kind: 'wants', guide: 'stop_using_groundwork', asks: ['Please close my account.', 'Or at least stop sending me the emails.'] },
      [CLOSE]: { kind: 'wants', guide: 'stop_using_groundwork' },
      'Or at least stop sending me the emails.': { kind: 'wants', guide: 'stop_my_emails' },
    } });
    const said = await a.says(BOTH);
    expect(said).toBe([
      'I have stopped the reminders and summaries sent to you by email, and the ones that say a check-in is open.',
      'You will still get sign-in links, approvals waiting for you, and anything you ask me for.',
      'If you want them back, ask me to turn them back on.',
    ].join(' ') + '\n' + WHAT_LEAVING_MEANS);
    expect(a.prisma.emailAddressPreference.upsert).toHaveBeenCalled();
    expect(a.user.isActive).toBe(true);
  });
});

/*
 * GRACE, THE ONLY ADMIN, BY EMAIL (channels month, run 6, R6-5). "Please close my account. I don't need it." got the only-admin warning, and her
 * "Yes, I confirm. Close it." got the same warning again, so she could never leave. Her yes was read against the question by the one yes-or-no
 * reading, which took "Close it" for a new request, so the question was let go and her message, read again as asking to leave, asked again.
 * The stand-in answers as Gemini did on the bed (probed 11 December 2026): "other" while the reading took a yes said again in her own words for
 * something else, and "yes" once it counts it.
 */
describe('Grace, the only admin, asks by email to close it and says yes', () => {
  const { ANSWER_PROMPT } = require('../executive-onboarding/her-answer');
  const { A_STEP_WAITING_PROMPT } = require('./who-a-message-is-for');
  const HERS = "Please close my account. I don't need it.\n\nGrace";
  const YES_SHE_CONFIRMS = 'Yes, I confirm. Close it.';
  const grace = (othersHere: number) => asSomebody({
    role: 'ADMIN', otherAdmins: 0, othersHere,
    reads: { [HERS.split('\n')[0]]: { kind: 'wants', guide: 'stop_using_groundwork' }, [YES_SHE_CONFIRMS]: { kind: 'wants', guide: 'stop_using_groundwork' } },
    otherwise: (prompt, content) => {
      if (prompt === A_STEP_WAITING_PROMPT) return { for: 'the_check_in' };
      if (prompt === ANSWER_PROMPT) return { answer: /says the same thing again in her own words/.test(prompt) && content.includes(YES_SHE_CONFIRMS) ? 'yes' : 'other' };
      return null;
    },
  });
  const byEmail = async (a: ReturnType<typeof asSomebody>, m: string) => textOf(await a.service.respondByEmail('org-a', 'p1', m));

  /* Changed 27 December 2026 (Hafsah): with others there she is refused, and her yes changes nothing; on her own there, she leaves as before. */
  it('while others are there, she is told to make somebody else an admin first, and her yes does not leave', async () => {
    const a = grace(4);
    expect(await byEmail(a, HERS)).toBe(THE_ONLY_ADMIN);
    await byEmail(a, YES_SHE_CONFIRMS);
    expect(a.user.isActive).toBe(true);
  });

  it('with nobody else there, she is asked once if she is sure, and her yes in her own words leaves', async () => {
    const a = grace(0);
    expect(await byEmail(a, HERS)).toBe(WHAT_LEAVING_MEANS);
    expect(a.user.isActive).toBe(true);
    const after = await byEmail(a, YES_SHE_CONFIRMS);
    expect(after).toBe('You have left Baridi, so you can no longer sign in to it. What you said in your check-ins stays on the record.');
    expect(after).not.toMatch(/only admin|Are you sure/);
    expect(a.user.isActive).toBe(false);
    expect(a.rows.filter((r) => r.kind === 'leave_groundwork').map((r) => r.state)).toEqual(['ACCEPTED']);
  });
});

/* The one reading hears every ask in one message, by meaning (R6-29, replacing the one-off `also`): each is kept in its words when there are two or more. */
describe('the reading keeps each ask in the same message', () => {
  const { whatTheModelSaid } = require('./ask-understands-with-the-model');
  const keys = new Set(['stop_my_emails', 'stop_using_groundwork']);
  it('keeps two or more asks, in order, for any kind', () => {
    expect(whatTheModelSaid({ kind: 'wants', guide: 'stop_my_emails', asks: ['Close it.', ' Stop the emails. '] }, keys).asks).toEqual(['Close it.', 'Stop the emails.']);
    expect(whatTheModelSaid({ kind: 'correction', asks: ['It is settled.', 'Who has not answered?'] }, keys).asks).toEqual(['It is settled.', 'Who has not answered?']);
  });
  it('drops them when there is only one, or none in words', () => {
    expect(whatTheModelSaid({ kind: 'wants', guide: 'stop_my_emails', asks: ['Stop the emails.'] }, keys).asks).toBeUndefined();
    expect(whatTheModelSaid({ kind: 'wants', guide: 'stop_my_emails', asks: ['Stop the emails.', '  ', 7] }, keys).asks).toBeUndefined();
  });
});
